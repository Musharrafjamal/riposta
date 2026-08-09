import { BrowserWindow, screen } from 'electron';
import { getSettings, saveSettings } from './store';
import { state } from './state';
import { CH, type OverlayState } from '../shared/ipc';

const OPACITY_STEP = 0.08;
const OPACITY_MIN = 0.15;
const OPACITY_MAX = 1;
const MOVE_STEP = 40;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round2 = (n: number) => Math.round(n * 100) / 100;

export function currentState(win: BrowserWindow): OverlayState {
  return {
    opacity: getSettings().opacity,
    clickThrough: getSettings().clickThrough,
    visible: win.isVisible(),
    listening: state.listening,
  };
}

export function broadcastState(win: BrowserWindow): void {
  if (!win.isDestroyed()) win.webContents.send(CH.overlayState, currentState(win));
}

export function applyPersistedState(win: BrowserWindow): void {
  const s = getSettings();
  // Bounds are managed by setWindowMode per phase, not restored here.
  win.setOpacity(s.opacity);
  setClickThrough(win, s.clickThrough);
}

export function setOpacity(win: BrowserWindow, value: number): number {
  const op = round2(clamp(value, OPACITY_MIN, OPACITY_MAX));
  win.setOpacity(op);
  saveSettings({ opacity: op });
  broadcastState(win);
  return op;
}

export function adjustOpacity(win: BrowserWindow, delta: number): number {
  return setOpacity(win, getSettings().opacity + delta);
}
export const opacityUp = (win: BrowserWindow) => adjustOpacity(win, OPACITY_STEP);
export const opacityDown = (win: BrowserWindow) => adjustOpacity(win, -OPACITY_STEP);

export function moveBy(win: BrowserWindow, dx: number, dy: number): void {
  const b = win.getBounds();
  win.setBounds({ ...b, x: b.x + dx, y: b.y + dy });
  saveSettings({ bounds: win.getBounds() });
}
export const moveLeft = (w: BrowserWindow) => moveBy(w, -MOVE_STEP, 0);
export const moveRight = (w: BrowserWindow) => moveBy(w, MOVE_STEP, 0);
export const moveUp = (w: BrowserWindow) => moveBy(w, 0, -MOVE_STEP);
export const moveDown = (w: BrowserWindow) => moveBy(w, 0, MOVE_STEP);

let cornerIdx = 0;
export function snapCorner(win: BrowserWindow): void {
  const { workArea } = screen.getPrimaryDisplay();
  const b = win.getBounds();
  const inset = 24;
  const corners = [
    { x: workArea.x + workArea.width - b.width - inset, y: workArea.y + inset }, // TR
    { x: workArea.x + inset, y: workArea.y + inset }, // TL
    { x: workArea.x + inset, y: workArea.y + workArea.height - b.height - inset }, // BL
    { x: workArea.x + workArea.width - b.width - inset, y: workArea.y + workArea.height - b.height - inset }, // BR
  ];
  cornerIdx = (cornerIdx + 1) % corners.length;
  win.setBounds({ ...b, ...corners[cornerIdx] });
  saveSettings({ bounds: win.getBounds() });
}

export function setClickThrough(win: BrowserWindow, on: boolean): void {
  // forward:true still lets the window receive move/hover so the UI can react.
  win.setIgnoreMouseEvents(on, { forward: true });
}

export function toggleClickThrough(win: BrowserWindow): boolean {
  const next = !getSettings().clickThrough;
  setClickThrough(win, next);
  saveSettings({ clickThrough: next });
  broadcastState(win);
  return next;
}

export function toggleVisible(win: BrowserWindow): void {
  if (win.isVisible()) win.hide();
  else win.showInactive(); // show without stealing focus from the call window
  broadcastState(win);
}

export function panic(win: BrowserWindow): void {
  win.hide();
  if (!win.isDestroyed()) win.webContents.send(CH.action, 'panic');
  broadcastState(win);
}
