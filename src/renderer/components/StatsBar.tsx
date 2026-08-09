import type { StatsEvent } from '../../shared/ipc';

const fmtMs = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`);
const fmtTok = (n?: number) => (n == null ? '' : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

// Latency + token/cache HUD shown after each answer.
export default function StatsBar({ s }: { s: StatsEvent }) {
  return (
    <div className="flex items-center gap-2 font-mono text-[9px] text-[var(--ink-3)]" title="question end → first token · total">
      <span className="text-[var(--ok)]">⚡ {fmtMs(s.ttftMs)}</span>
      <span>· {fmtMs(s.totalMs)}</span>
      {s.inputTokens != null && (
        <span>
          · {fmtTok(s.inputTokens)}→{fmtTok(s.outputTokens)} tok
        </span>
      )}
      {s.cacheReadTokens ? (
        <span className="text-[var(--ok)]">· cache {fmtTok(s.cacheReadTokens)} hit</span>
      ) : s.cacheWriteTokens ? (
        <span className="text-[var(--warn)]">· cache {fmtTok(s.cacheWriteTokens)} new</span>
      ) : null}
    </div>
  );
}
