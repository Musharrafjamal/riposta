import 'dotenv/config';
import { app, BrowserWindow, session } from 'electron';
import started from 'electron-squirrel-startup';
import { initMain as initAudioLoopback } from 'electron-audio-loopback';
import { createOverlayWindow } from './main/window';
import { applyPersistedState, broadcastState } from './main/stealth';
import { registerHotkeys, unregisterHotkeys } from './main/hotkeys';
import { registerIpc } from './main/ipc';
import { registerAudio } from './main/audio';
import { registerAnswerIpc } from './main/answer';

// Must run before app is ready — appends the Chromium feature switches that
// enable system-audio loopback capture.
initAudioLoopback();

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let overlay: BrowserWindow | null = null;

function boot() {
  // Allow mic / display-capture without a prompt (personal single-user app).
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(permission === 'media' || permission === 'display-capture');
  });

  overlay = createOverlayWindow();
  applyPersistedState(overlay);
  registerIpc(overlay);
  registerAudio(overlay);
  registerAnswerIpc(overlay);
  registerHotkeys(overlay);

  overlay.webContents.on('did-finish-load', () => overlay && broadcastState(overlay));
}

app.on('second-instance', () => {
  if (overlay) {
    if (!overlay.isVisible()) overlay.show();
    overlay.focus();
  }
});

app.on('ready', boot);

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) boot();
});

app.on('will-quit', unregisterHotkeys);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
