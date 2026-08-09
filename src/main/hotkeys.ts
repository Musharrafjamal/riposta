import { BrowserWindow, globalShortcut } from 'electron';
import * as sw from './stealth';
import { effectiveHotkeys, type HotkeyId } from '../shared/hotkeys';
import { getSettings } from './store';
import { CH, type ActionType } from '../shared/ipc';

const sendAction = (win: BrowserWindow, a: ActionType) => {
  if (!win.isDestroyed()) win.webContents.send(CH.action, a);
};

function handlerFor(id: HotkeyId): (win: BrowserWindow) => void {
  switch (id) {
    case 'toggle':
      return sw.toggleVisible;
    case 'panic':
      return sw.panic;
    case 'opacityUp':
      return sw.opacityUp;
    case 'opacityDown':
      return sw.opacityDown;
    case 'moveLeft':
      return sw.moveLeft;
    case 'moveRight':
      return sw.moveRight;
    case 'moveUp':
      return sw.moveUp;
    case 'moveDown':
      return sw.moveDown;
    case 'snap':
      return sw.snapCorner;
    case 'clickThrough':
      return (w) => sw.toggleClickThrough(w);
    case 'answerNow':
      return (w) => sendAction(w, 'answer-now');
    case 'newSession':
      return (w) => sendAction(w, 'new-session');
    case 'toggleListening':
      return (w) => sendAction(w, 'toggle-listening');
    case 'scrollUp':
      return (w) => sendAction(w, 'scroll-up');
    case 'scrollDown':
      return (w) => sendAction(w, 'scroll-down');
  }
}

function registerFromStore(win: BrowserWindow): HotkeyId[] {
  globalShortcut.unregisterAll();
  const accelMap = effectiveHotkeys(getSettings().hotkeys);
  const failed: HotkeyId[] = [];
  (Object.keys(accelMap) as HotkeyId[]).forEach((id) => {
    const accel = accelMap[id];
    const run = handlerFor(id);
    let ok = false;
    try {
      ok = globalShortcut.register(accel, () => run(win));
    } catch {
      ok = false;
    }
    if (!ok) {
      failed.push(id);
      console.warn(`[hotkeys] failed to register ${accel} (${id})`);
    }
  });
  return failed;
}

export function registerHotkeys(win: BrowserWindow): void {
  registerFromStore(win);
}

/** Re-read overrides from the store and re-register everything. Returns ids that failed. */
export function reregisterHotkeys(win: BrowserWindow): { failed: HotkeyId[] } {
  return { failed: registerFromStore(win) };
}

export function unregisterHotkeys(): void {
  globalShortcut.unregisterAll();
}
