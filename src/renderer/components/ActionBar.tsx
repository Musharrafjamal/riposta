import type { HotkeyId } from '../../shared/hotkeys';
import Keycap from './Keycap';

export default function ActionBar({
  listening,
  accel,
  canSend,
  onToggleListening,
  onSend,
  onNewSession,
  onEndSession,
}: {
  listening: boolean;
  accel: Record<HotkeyId, string>;
  canSend: boolean;
  onToggleListening: () => void;
  onSend: () => void;
  onNewSession: () => void;
  onEndSession?: () => void;
}) {
  return (
    <footer className="no-drag flex items-center gap-2 border-t border-[var(--line)] px-2.5 py-2">
      {/* Listen / Stop */}
      <button
        onClick={onToggleListening}
        className={`flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition active:scale-[.97] ${
          listening
            ? 'bg-[var(--accent-weak)] text-[var(--accent-ink)]'
            : 'bg-[var(--surface)] text-[var(--ink-2)] ring-1 ring-[var(--line)] hover:text-[var(--ink)]'
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${listening ? 'animate-live bg-[var(--accent)]' : 'bg-[var(--ink-3)]'}`}
        />
        {listening ? 'Stop' : 'Listen'}
        <Keycap accel={accel.toggleListening} />
      </button>

      {/* Send — the only submit action (besides its shortcut). Disabled when empty. */}
      <button
        onClick={onSend}
        disabled={!canSend}
        title={canSend ? 'Send question' : 'Type or speak a question first'}
        className={`ml-auto flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-semibold transition active:scale-[.97] ${
          canSend
            ? 'bg-[var(--accent)] text-white hover:brightness-110'
            : 'cursor-not-allowed bg-[var(--surface)] text-[var(--ink-3)] ring-1 ring-[var(--line)]'
        }`}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
          <path
            d="M9 10l-4 4 4 4M5 14h11a4 4 0 004-4V6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Send
        <Keycap accel={accel.answerNow} tone={canSend ? 'onAccent' : 'default'} />
      </button>

      {/* New session (clear) */}
      <button
        onClick={onNewSession}
        title="New session (clear)"
        className="rounded-[8px] bg-[var(--surface)] px-2 py-1.5 text-[var(--ink-3)] ring-1 ring-[var(--line)] transition hover:text-[var(--ink-2)] active:scale-[.97]"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path
            d="M20 11a8 8 0 10-2.3 5.7M20 5v5h-5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {onEndSession && (
        <button
          onClick={onEndSession}
          title="End session"
          className="rounded-[8px] bg-[var(--surface)] px-2 py-1.5 text-[var(--ink-3)] ring-1 ring-[var(--line)] transition hover:text-[var(--danger)] active:scale-[.97]"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path
              d="M16 17l5-5-5-5M21 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </footer>
  );
}
