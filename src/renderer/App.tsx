import { useCallback, useEffect, useRef, useState } from 'react';
import { bridge } from './lib/bridge';
import type { OverlayState, Settings as AppSettings, Turn } from '../shared/ipc';
import { effectiveHotkeys } from '../shared/hotkeys';
import { AudioCapture } from './audio/capture';
import SetupScreen from './screens/SetupScreen';
import SessionOverlay from './screens/SessionOverlay';
import Settings from './components/Settings';

type Phase = 'setup' | 'session';

// Speech separated by less than this keeps appending to the question box (multi-part questions);
// a longer gap starts a fresh box.
const SILENCE_RESET_MS = 45_000;

export default function App() {
  const [phase, setPhase] = useState<Phase>('setup');
  const [overlay, setOverlay] = useState<OverlayState>({
    opacity: 1,
    clickThrough: false,
    visible: true,
    listening: false,
  });
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [draft, setDraft] = useState('');
  const [interim, setInterim] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState(''); // session-level banner (audio failures), not per-answer
  const [typing, setTyping] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const answerRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<AudioCapture | null>(null);
  const settingsRef = useRef<AppSettings | null>(null);
  settingsRef.current = settings;
  const phaseRef = useRef<Phase>('setup');
  phaseRef.current = phase;
  const draftRef = useRef('');
  draftRef.current = draft;
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;
  const typingRef = useRef(false);
  // Wall-clock of the last final transcript, for the long-silence boundary on the question box.
  const lastSpeechRef = useRef(0);

  // Every main->renderer answer event patches the LAST turn through this functional updater.
  // Stable ([] deps) on purpose: putting `turns` in the IPC effect's dep array would tear down
  // and re-register all eight listeners on every streamed delta and drop chunks mid-answer.
  const patchLast = useCallback((fn: (t: Turn) => Turn) => {
    setTurns((ts) => (ts.length ? [...ts.slice(0, -1), fn(ts[ts.length - 1])] : ts));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev));
    bridge.saveSettings(patch).catch((err) => console.error('[settings] save failed', err));
  }, []);

  // Custom model ids are the one thing the user is promised is saved permanently, so this
  // path AWAITS the disk write and lets the caller surface a failure. The whole
  // customModels record is patched because the settings store merges shallowly.
  const addCustomModel = useCallback(async (id: string) => {
    const s = settingsRef.current;
    if (!s) throw new Error('Settings not loaded yet');
    const existing = s.customModels?.[s.provider] ?? [];
    if (existing.includes(id)) return;
    const next: AppSettings['customModels'] = {
      gateway: s.customModels?.gateway ?? [],
      openrouter: s.customModels?.openrouter ?? [],
    };
    next[s.provider] = [...existing, id];
    await bridge.saveSettings({ customModels: next });
    setSettings((prev) => (prev ? { ...prev, customModels: next } : prev));
  }, []);

  const removeCustomModel = useCallback((id: string) => {
    const s = settingsRef.current;
    if (!s) return;
    const next: AppSettings['customModels'] = {
      gateway: s.customModels?.gateway ?? [],
      openrouter: s.customModels?.openrouter ?? [],
    };
    next[s.provider] = next[s.provider].filter((m) => m !== id);
    updateSettings({ customModels: next });
  }, [updateSettings]);

  const stopListening = useCallback(async () => {
    const cap = captureRef.current;
    captureRef.current = null;
    await cap?.stop();
    bridge.stopAudio();
  }, []);

  const startListening = useCallback(async () => {
    if (captureRef.current) return;
    setError('');
    bridge.startAudio();
    const cap = new AudioCapture();
    captureRef.current = cap;
    try {
      // No VAD gate: Deepgram treats silence as context and gating clipped word onsets.
      await cap.start({ mic: settingsRef.current?.micEnabled ?? false });
    } catch (err) {
      setError(`Audio start failed: ${String(err)}`);
      await stopListening();
    }
  }, [stopListening]);

  const toggleListening = useCallback(() => {
    if (captureRef.current) void stopListening();
    else void startListening();
  }, [startListening, stopListening]);

  const clearSession = useCallback(() => {
    setDraft('');
    setInterim('');
    setTurns([]);
    setError('');
  }, []);

  // Submit the current box text — the ONLY path that triggers an answer.
  const submitQuestion = useCallback(() => {
    const q = draftRef.current.trim();
    if (!q) return;
    // Capture history BEFORE appending, so the new turn isn't in its own history. `done` matters:
    // a superseded, half-streamed answer would otherwise poison the context.
    const history = turnsRef.current
      .filter((t) => t.done && !t.error && t.answer.trim())
      .map((t) => ({ q: t.question, a: t.answer }));
    bridge.answerNow(q, history);
    setTurns((ts) => [
      ...ts,
      { id: crypto.randomUUID(), question: q, answer: '', stats: null, error: '', done: false },
    ]);
    setDraft(''); // empty the box so the next transcript lands cleanly
    setInterim('');
  }, []);

  // While the box is focused, transcription pauses so it never fights the cursor.
  const onFocusChange = useCallback((focused: boolean) => {
    typingRef.current = focused;
    setTyping(focused);
    if (focused) setInterim('');
  }, []);

  const startSession = useCallback(() => {
    clearSession();
    void startListening(); // begin capture inside the click (best-effort user gesture)
    bridge.setPhase('session');
    setPhase('session');
  }, [clearSession, startListening]);

  const endSession = useCallback(() => {
    void stopListening();
    clearSession();
    setShowSettings(false);
    bridge.setPhase('setup');
    setPhase('setup');
  }, [stopListening, clearSession]);

  useEffect(() => {
    bridge.getSettings().then(setSettings);

    const offState = bridge.onOverlayState(setOverlay);
    const offTx = bridge.onTranscript((t) => {
      if (typingRef.current) return; // paused while the box is focused
      if (t.isFinal) {
        if (t.text.trim()) {
          const now = Date.now();
          // Keep appending across pauses so a multi-part question survives intact
          // ("tell me what state is …[pause]… and the difference from hooks"). But a long gap
          // means the earlier text wasn't part of this question — start fresh so the box can't
          // accumulate minutes of unrelated audio now that we stream continuously.
          const stale = now - lastSpeechRef.current > SILENCE_RESET_MS;
          lastSpeechRef.current = now;
          setDraft((d) => (d.trim() && !stale ? `${d.replace(/\s+$/, '')} ${t.text}` : t.text));
        }
        setInterim('');
      } else {
        setInterim(t.text);
      }
    });
    const offReset = bridge.onAnswerReset(() => {
      patchLast((t) => ({ ...t, answer: '', error: '', stats: null, done: false }));
    });
    const offDelta = bridge.onAnswerDelta((chunk) =>
      patchLast((t) => ({ ...t, answer: t.answer + chunk })),
    );
    const offDone = bridge.onAnswerDone(() => patchLast((t) => ({ ...t, done: true })));
    const offErr = bridge.onAnswerError((msg) =>
      patchLast((t) => ({ ...t, error: msg, done: true })),
    );
    const offStats = bridge.onStats((s) => patchLast((t) => ({ ...t, stats: s })));
    const offAction = bridge.onAction((a) => {
      switch (a) {
        case 'toggle-listening':
          if (phaseRef.current === 'session') toggleListening();
          break;
        case 'answer-now':
          if (phaseRef.current === 'session') submitQuestion();
          break;
        case 'scroll-up':
          answerRef.current?.scrollBy({ top: -160, behavior: 'smooth' });
          break;
        case 'scroll-down':
          answerRef.current?.scrollBy({ top: 160, behavior: 'smooth' });
          break;
        case 'new-session':
          clearSession();
          break;
        case 'panic':
          void stopListening();
          break;
      }
    });

    return () => {
      offState();
      offTx();
      offReset();
      offDelta();
      offDone();
      offErr();
      offStats();
      offAction();
    };
    // `patchLast` is stable, so `turns` never needs to be a dependency here.
  }, [toggleListening, stopListening, clearSession, submitQuestion, patchLast]);

  const accel = effectiveHotkeys(settings?.hotkeys);

  return (
    <div className="h-full w-full p-2">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[14px] bg-[var(--bg)] text-[var(--ink)] shadow-2xl ring-1 ring-[var(--line)]">
        {phase === 'setup' ? (
          settings && (
            <SetupScreen
              settings={settings}
              onChange={updateSettings}
              onStart={startSession}
              onOpenSettings={() => setShowSettings(true)}
              onAddCustomModel={addCustomModel}
              onRemoveCustomModel={removeCustomModel}
            />
          )
        ) : (
          <SessionOverlay
            settings={settings}
            overlay={overlay}
            draft={draft}
            interim={interim}
            typing={typing}
            turns={turns}
            error={error}
            answerRef={answerRef}
            accel={accel}
            onDraftChange={setDraft}
            onFocusChange={onFocusChange}
            onToggleListening={toggleListening}
            onSubmit={submitQuestion}
            onNewSession={clearSession}
            onEndSession={endSession}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}

        {showSettings && settings && (
          <Settings
            settings={settings}
            onChange={updateSettings}
            onClose={() => setShowSettings(false)}
            onAddCustomModel={addCustomModel}
            onRemoveCustomModel={removeCustomModel}
          />
        )}
      </div>
    </div>
  );
}
