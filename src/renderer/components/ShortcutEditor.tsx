import { useEffect, useRef, useState } from 'react';
import { bridge } from '../lib/bridge';
import type { Settings as SettingsType } from '../../shared/ipc';
import { HOTKEYS, HOTKEY_LABEL, effectiveHotkeys, type HotkeyId } from '../../shared/hotkeys';
import { accelFromEvent } from '../lib/accel';
import Keycap from './Keycap';

export default function ShortcutEditor({
  settings,
  onChange,
}: {
  settings: SettingsType;
  onChange: (patch: Partial<SettingsType>) => void;
}) {
  const [capturing, setCapturing] = useState<HotkeyId | null>(null);
  const [msg, setMsg] = useState<{ id: HotkeyId; text: string } | null>(null);
  const eff = effectiveHotkeys(settings.hotkeys);
  const captureRef = useRef<HotkeyId | null>(null);
  captureRef.current = capturing;

  useEffect(() => {
    if (!capturing) return;
    let cancelled = false;
    void bridge.pauseHotkeys(); // so the combo reaches the renderer instead of firing globally

    const onKey = async (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const id = captureRef.current;
      if (!id) return;
      if (e.key === 'Escape') {
        setCapturing(null);
        return;
      }
      const accel = accelFromEvent(e);
      if (!accel) return; // still holding modifiers only

      const conflict = (Object.keys(eff) as HotkeyId[]).find((k) => k !== id && eff[k] === accel);
      if (conflict) {
        setMsg({ id, text: `In use by "${HOTKEY_LABEL[conflict]}"` });
        return;
      }

      const next = { ...settings.hotkeys, [id]: accel };
      setCapturing(null);
      setMsg(null);
      onChange({ hotkeys: next });
      await bridge.saveSettings({ hotkeys: next });
      const { failed } = await bridge.reregisterHotkeys();
      if (!cancelled && failed.includes(id)) setMsg({ id, text: 'Could not bind (reserved by OS)' });
    };

    window.addEventListener('keydown', onKey, true);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey, true);
      void bridge.reregisterHotkeys(); // restore global hotkeys on cancel/done
    };
  }, [capturing, settings.hotkeys, eff, onChange]);

  async function reset() {
    onChange({ hotkeys: {} });
    await bridge.saveSettings({ hotkeys: {} });
    await bridge.reregisterHotkeys();
    setMsg(null);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center">
        <span className="font-medium text-[var(--ink-3)]">Shortcuts</span>
        <button onClick={reset} className="ml-auto text-[10px] text-[var(--ink-3)] hover:text-[var(--ink)]">
          Reset to defaults
        </button>
      </div>
      <ul className="space-y-0.5">
        {HOTKEYS.map((h) => (
          <li key={h.id} className="flex items-center gap-2 rounded-[6px] px-1 py-1">
            <span className="flex-1 truncate text-[var(--ink-2)]">{h.label}</span>
            {msg?.id === h.id && <span className="text-[10px] text-[var(--warn)]">{msg.text}</span>}
            {capturing === h.id ? (
              <span className="mono rounded-[5px] bg-[var(--accent-weak)] px-2 py-0.5 text-[10px] text-[var(--accent-ink)] ring-1 ring-[var(--accent)]">
                Press keys… Esc
              </span>
            ) : (
              <button
                onClick={() => {
                  setMsg(null);
                  setCapturing(h.id);
                }}
                title="Click, then press the new combination"
                className="no-drag rounded-[5px] transition hover:opacity-80"
              >
                <Keycap accel={eff[h.id]} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
