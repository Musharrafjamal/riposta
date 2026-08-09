export type HotkeyId =
  | 'toggle'
  | 'panic'
  | 'opacityUp'
  | 'opacityDown'
  | 'moveLeft'
  | 'moveRight'
  | 'moveUp'
  | 'moveDown'
  | 'snap'
  | 'clickThrough'
  | 'answerNow'
  | 'newSession'
  | 'toggleListening'
  | 'scrollUp'
  | 'scrollDown';

export interface HotkeyDef {
  id: HotkeyId;
  accel: string; // Electron accelerator string
  label: string;
}

// Single source of truth for hotkeys — main registers handlers by id, the UI
// renders these as hints.
export const HOTKEYS: HotkeyDef[] = [
  { id: 'toggle', accel: 'CommandOrControl+\\', label: 'Show / hide' },
  { id: 'panic', accel: 'CommandOrControl+Shift+Q', label: 'Panic hide' },
  { id: 'opacityUp', accel: 'CommandOrControl+Shift+]', label: 'Opacity +' },
  { id: 'opacityDown', accel: 'CommandOrControl+Shift+[', label: 'Opacity −' },
  { id: 'moveLeft', accel: 'CommandOrControl+Alt+Left', label: 'Move ←' },
  { id: 'moveRight', accel: 'CommandOrControl+Alt+Right', label: 'Move →' },
  { id: 'moveUp', accel: 'CommandOrControl+Alt+Up', label: 'Move ↑' },
  { id: 'moveDown', accel: 'CommandOrControl+Alt+Down', label: 'Move ↓' },
  { id: 'snap', accel: 'CommandOrControl+Shift+C', label: 'Snap corner' },
  { id: 'clickThrough', accel: 'CommandOrControl+Shift+M', label: 'Click-through' },
  { id: 'answerNow', accel: 'CommandOrControl+Enter', label: 'Answer now' },
  { id: 'newSession', accel: 'CommandOrControl+Shift+N', label: 'New session' },
  { id: 'toggleListening', accel: 'CommandOrControl+Shift+L', label: 'Listen on/off' },
  { id: 'scrollUp', accel: 'CommandOrControl+Shift+PageUp', label: 'Scroll ↑' },
  { id: 'scrollDown', accel: 'CommandOrControl+Shift+PageDown', label: 'Scroll ↓' },
];

const KEY_SYMBOLS: Record<string, string> = {
  Up: '↑',
  Down: '↓',
  Left: '←',
  Right: '→',
  Enter: '⏎',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
};

/** Pretty per-key parts of an accelerator (for rendering keycap chips). */
export function accelParts(accel: string, isMac: boolean): string[] {
  return accel.split('+').map((part) => {
    if (part === 'CommandOrControl') return isMac ? '⌘' : 'Ctrl';
    if (part === 'Alt') return isMac ? '⌥' : 'Alt';
    if (part === 'Shift') return isMac ? '⇧' : 'Shift';
    return KEY_SYMBOLS[part] ?? part;
  });
}

export function prettyAccel(accel: string, isMac: boolean): string {
  return accelParts(accel, isMac).join(isMac ? '' : '+');
}

/** Default accelerator + label per id, derived from HOTKEYS. */
export const DEFAULT_ACCEL: Record<HotkeyId, string> = Object.fromEntries(
  HOTKEYS.map((h) => [h.id, h.accel]),
) as Record<HotkeyId, string>;

export const HOTKEY_LABEL: Record<HotkeyId, string> = Object.fromEntries(
  HOTKEYS.map((h) => [h.id, h.label]),
) as Record<HotkeyId, string>;

/** Defaults merged with user overrides. */
export function effectiveHotkeys(overrides?: Partial<Record<HotkeyId, string>>): Record<HotkeyId, string> {
  return { ...DEFAULT_ACCEL, ...(overrides ?? {}) };
}
