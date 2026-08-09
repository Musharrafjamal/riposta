import { BrowserWindow, screen } from 'electron';
import path from 'node:path';

// MAIN_WINDOW_VITE_DEV_SERVER_URL / MAIN_WINDOW_VITE_NAME are injected as globals
// by @electron-forge/plugin-vite (typed via forge.env.d.ts).

const SIZES = {
  setup: { w: 620, h: 760 }, // larger onboarding form
  session: { w: 460, h: 640 }, // compact overlay
};

/** Resize + reposition for the current phase (setup = centered large, session = top-right). */
export function setWindowMode(win: BrowserWindow, mode: 'setup' | 'session'): void {
  const { workArea } = screen.getPrimaryDisplay();
  const { w, h } = SIZES[mode];
  const height = Math.min(h, workArea.height - 40);
  const bounds =
    mode === 'setup'
      ? {
          width: w,
          height,
          x: workArea.x + Math.round((workArea.width - w) / 2),
          y: workArea.y + Math.round((workArea.height - height) / 2),
        }
      : { width: w, height, x: workArea.x + workArea.width - w - 24, y: workArea.y + 24 };
  win.setBounds(bounds);
}

export function createOverlayWindow(): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay();
  const { w, h } = SIZES.setup; // launch into the setup screen
  const height = Math.min(h, workArea.height - 40);

  const win = new BrowserWindow({
    width: w,
    height,
    x: workArea.x + Math.round((workArea.width - w) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    frame: false,
    transparent: true,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true, // hidden from taskbar; frameless also drops it from Alt-Tab
    hasShadow: false,
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Stealth: exclude from screen capture / recording (Windows: WDA_EXCLUDEFROMCAPTURE).
  win.setContentProtection(true);
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }

  return win;
}
