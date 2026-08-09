// Build an Electron accelerator string from a browser KeyboardEvent (for rebinding).

const MOD_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta']);

const KEY_MAP: Record<string, string> = {
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ' ': 'Space',
  Enter: 'Enter',
  Escape: 'Escape',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Home: 'Home',
  End: 'End',
};

function normalizeKey(e: KeyboardEvent): string | null {
  const k = e.key;
  if (MOD_KEYS.has(k)) return null;
  if (/^[a-z]$/i.test(k)) return k.toUpperCase();
  if (/^[0-9]$/.test(k)) return k;
  if (KEY_MAP[k]) return KEY_MAP[k];
  if (/^F\d{1,2}$/.test(k)) return k;
  if (k.length === 1) return k.toUpperCase(); // punctuation: \ ] [ ; ' , . / etc.
  return null;
}

/** Returns an Electron accelerator (e.g. "CommandOrControl+Shift+L") or null if
 *  the combo is modifier-only or has no modifier (we require ≥1 modifier). */
export function accelFromEvent(e: KeyboardEvent): string | null {
  const key = normalizeKey(e);
  if (!key) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (parts.length === 0) return null;
  parts.push(key);
  return parts.join('+');
}
