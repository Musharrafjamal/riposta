import { ipcMain, app, type BrowserWindow } from 'electron';
import { CH, type Settings } from '../shared/ipc';
import { getSettings, saveSettings } from './store';
import { addDocuments, removeDocument } from './documents';
import { reregisterHotkeys, unregisterHotkeys } from './hotkeys';
import { setWindowMode } from './window';
import { getModelCatalog, clearCatalogCache } from './pricing';
import { keysPresent } from './config';
import type { LlmProvider } from '../shared/models';
import * as sw from './stealth';

export function registerIpc(win: BrowserWindow): void {
  ipcMain.handle(CH.settingsGet, () => getSettings());
  ipcMain.handle(CH.settingsSave, (_e, patch: Partial<Settings>) => saveSettings(patch));
  ipcMain.handle(CH.hotkeysReregister, () => reregisterHotkeys(win));
  ipcMain.handle(CH.hotkeysPause, () => unregisterHotkeys());
  ipcMain.on(CH.sessionSetPhase, (_e, phase: 'setup' | 'session') => setWindowMode(win, phase));

  ipcMain.handle(CH.docAdd, (_e, isResume: boolean) => addDocuments(win, isResume));
  ipcMain.handle(CH.docRemove, (_e, id: string) => removeDocument(id));
  ipcMain.handle(CH.modelsCatalog, (_e, { provider, refresh }: { provider: LlmProvider; refresh?: boolean }) => {
    if (refresh) clearCatalogCache(provider);
    return getModelCatalog(provider);
  });
  ipcMain.handle(CH.keysStatus, () => keysPresent());

  ipcMain.on(CH.winSetOpacity, (_e, value: number) => sw.setOpacity(win, value));
  ipcMain.on(CH.winToggleClickThrough, () => sw.toggleClickThrough(win));
  ipcMain.on(CH.winHide, () => win.hide());
  ipcMain.on(CH.winQuit, () => app.quit());
}
