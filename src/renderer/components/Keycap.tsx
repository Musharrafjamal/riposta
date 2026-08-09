import { accelParts } from '../../shared/hotkeys';
import { isMac } from '../lib/bridge';

// Renders an Electron accelerator as small mono keycap chips (e.g. Ctrl · ⏎).
export default function Keycap({ accel, tone = 'default' }: { accel: string; tone?: 'default' | 'onAccent' }) {
  const cls =
    tone === 'onAccent'
      ? 'bg-white/20 text-white ring-white/25'
      : 'bg-[var(--surface-2)] text-[var(--ink-2)] ring-[var(--line)]';
  return (
    <span className="inline-flex items-center gap-0.5">
      {accelParts(accel, isMac).map((p, i) => (
        <kbd key={i} className={`mono rounded-[5px] px-1.5 py-0.5 text-[10px] leading-none ring-1 ${cls}`}>
          {p}
        </kbd>
      ))}
    </span>
  );
}
