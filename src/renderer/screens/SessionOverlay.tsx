import type { RefObject } from 'react';
import { bridge } from '../lib/bridge';
import type { OverlayState, Settings as AppSettings, StatsEvent } from '../../shared/ipc';
import type { HotkeyId } from '../../shared/hotkeys';
import ActionBar from '../components/ActionBar';
import StatsBar from '../components/StatsBar';

export default function SessionOverlay({
  settings,
  overlay,
  draft,
  interim,
  typing,
  answer,
  error,
  stats,
  answerRef,
  accel,
  onDraftChange,
  onFocusChange,
  onToggleListening,
  onSubmit,
  onNewSession,
  onEndSession,
  onOpenSettings,
}: {
  settings: AppSettings | null;
  overlay: OverlayState;
  draft: string;
  interim: string;
  typing: boolean;
  answer: string;
  error: string;
  stats: StatsEvent | null;
  answerRef: RefObject<HTMLDivElement | null>;
  accel: Record<HotkeyId, string>;
  onDraftChange: (v: string) => void;
  onFocusChange: (focused: boolean) => void;
  onToggleListening: () => void;
  onSubmit: () => void;
  onNewSession: () => void;
  onEndSession: () => void;
  onOpenSettings: () => void;
}) {
  const iconBtn = 'text-[var(--ink-3)] transition hover:text-[var(--ink)]';

  // Header status: editing pauses transcription (amber, not pulsing).
  const status = typing
    ? { label: 'Paused · editing', dot: 'bg-[var(--warn)]', pulse: false }
    : overlay.listening
      ? { label: 'Listening', dot: 'bg-[var(--accent)]', pulse: true }
      : { label: 'Idle', dot: 'bg-[var(--ink-3)]', pulse: false };

  return (
    <>
      <header className="drag flex items-center gap-2 border-b border-[var(--line)] px-3 py-2">
        <button onClick={onToggleListening} title="Listen on/off" className="no-drag flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${status.dot} ${status.pulse ? 'animate-live' : ''}`} />
          <span className="text-xs font-medium tracking-wide text-[var(--ink-2)]">{status.label}</span>
        </button>
        {overlay.clickThrough && (
          <span className="rounded bg-[var(--warn)]/20 px-1.5 py-0.5 text-[9px] font-medium text-[var(--warn)]">
            click-through
          </span>
        )}
        <div className="no-drag ml-auto flex items-center gap-2.5">
          <span className="text-[10px] tabular-nums text-[var(--ink-3)]">{Math.round(overlay.opacity * 100)}%</span>
          <button onClick={onOpenSettings} title="Settings" className={iconBtn}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.2.61.76 1.03 1.4 1.05H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </svg>
          </button>
          <button onClick={onEndSession} title="End session (back to setup)" className={iconBtn}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M11 5l-7 7 7 7M4 12h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button onClick={() => bridge.hide()} title="Hide (Ctrl+\\)" className={iconBtn}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <button onClick={() => bridge.quit()} title="Quit" className="text-[var(--ink-3)] transition hover:text-[var(--danger)]">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      {error && (
        <div className="border-b border-[var(--danger)]/25 bg-[var(--danger)]/10 px-3 py-1.5 text-[11px] text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Editable question box — filled by transcription, submitted manually */}
      <section className="shrink-0 border-b border-[var(--line)] px-3 py-2">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">Question</span>
          {typing ? (
            overlay.listening && <span className="text-[9px] text-[var(--warn)]">paused — click out to resume</span>
          ) : interim ? (
            <span className="truncate text-[9px] text-[var(--ink-3)]">hearing: {interim}</span>
          ) : null}
        </div>
        <textarea
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              onSubmit();
            }
          }}
          rows={2}
          placeholder="Transcription appears here — edit or type, then Send"
          className="no-drag max-h-24 w-full resize-none rounded-[8px] bg-[var(--surface)] px-2.5 py-1.5 text-sm leading-relaxed text-[var(--ink)] outline-none ring-1 ring-[var(--line)] transition focus:ring-[var(--accent)] placeholder:text-[var(--ink-3)]"
        />
      </section>

      <section ref={answerRef} className="flex-1 overflow-auto px-3 py-3">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">Answer</span>
          {settings?.showStats && stats && <StatsBar s={stats} />}
        </div>
        {answer ? (
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">{answer}</div>
        ) : (
          <p className="text-xs text-[var(--ink-3)]">Edit the question above, then Send to get an answer.</p>
        )}
      </section>

      <ActionBar
        listening={overlay.listening}
        accel={accel}
        canSend={draft.trim().length > 0}
        onToggleListening={onToggleListening}
        onSend={onSubmit}
        onNewSession={onNewSession}
      />
    </>
  );
}
