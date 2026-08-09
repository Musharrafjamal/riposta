import { useCallback, useEffect, useRef, useState } from 'react';
import { bridge } from './lib/bridge';
import type { OverlayState, Settings as AppSettings, StatsEvent } from '../shared/ipc';
import { effectiveHotkeys } from '../shared/hotkeys';
import { AudioCapture } from './audio/capture';
import SetupScreen from './screens/SetupScreen';
import SessionOverlay from './screens/SessionOverlay';
import Settings from './components/Settings';

type Phase = 'setup' | 'session';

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
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [stats, setStats] = useState<StatsEvent | null>(null);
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
  const typingRef = useRef(false);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev));
    bridge.saveSettings(patch);
  }, []);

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
      await cap.start({ mic: settingsRef.current?.micEnabled ?? false, vad: true });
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
    setAnswer('');
    setError('');
    setStats(null);
  }, []);

  // Submit the current box text — the ONLY path that triggers an answer.
  const submitQuestion = useCallback(() => {
    const q = draftRef.current.trim();
    if (!q) return;
    bridge.answerNow(q);
    setDraft('');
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
        if (t.text.trim()) setDraft((d) => (d.trim() ? `${d.replace(/\s+$/, '')} ${t.text}` : t.text));
        setInterim('');
      } else {
        setInterim(t.text);
      }
    });
    const offReset = bridge.onAnswerReset(() => {
      setAnswer('');
      setError('');
      setStats(null);
    });
    const offDelta = bridge.onAnswerDelta((chunk) => setAnswer((a) => a + chunk));
    const offDone = bridge.onAnswerDone(() => {});
    const offErr = bridge.onAnswerError((msg) => setError(msg));
    const offStats = bridge.onStats(setStats);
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
  }, [toggleListening, stopListening, clearSession, submitQuestion]);

  // Auto-scroll the answer pane as tokens stream in.
  useEffect(() => {
    const el = answerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [answer]);

  const accel = effectiveHotkeys(settings?.hotkeys);

  return (
    <div className="h-full w-full p-2">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[14px] bg-[var(--bg)] text-[var(--ink)] shadow-2xl ring-1 ring-[var(--line)]">
        {phase === 'setup' ? (
          settings && <SetupScreen settings={settings} onChange={updateSettings} onStart={startSession} />
        ) : (
          <SessionOverlay
            settings={settings}
            overlay={overlay}
            draft={draft}
            interim={interim}
            typing={typing}
            answer={answer}
            error={error}
            stats={stats}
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
          <Settings settings={settings} onChange={updateSettings} onClose={() => setShowSettings(false)} />
        )}
      </div>
    </div>
  );
}
