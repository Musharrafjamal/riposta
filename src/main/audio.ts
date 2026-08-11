import { ipcMain, type BrowserWindow } from 'electron';
import { CH } from '../shared/ipc';
import { getSettings } from './store';
import { getDeepgramKey } from './config';
import { DeepgramSession } from './stt-deepgram';
import { buildKeyterms } from './keyterms';
import { state } from './state';
import { broadcastState } from './stealth';

let session: DeepgramSession | null = null;

export function registerAudio(win: BrowserWindow): void {
  ipcMain.on(CH.audioStart, () => {
    if (session) return;
    const key = getDeepgramKey();
    if (!key) {
      win.webContents.send(CH.answerError, 'Missing DEEPGRAM_API_KEY — add it to .env');
      return;
    }
    const keyterms = buildKeyterms();
    if (keyterms.length) console.log('[stt] boosting', keyterms.length, 'keyterms');
    session = new DeepgramSession(
      key,
      getSettings().language,
      {
        onTranscript: (t) => win.webContents.send(CH.transcript, t),
        // No auto-submit: transcription only fills the editable box; the user submits
        // manually via Send / the shortcut.
        onUtteranceEnd: () => {},
        onError: (e) => win.webContents.send(CH.answerError, e),
      },
      keyterms,
    );
    session.start();
    state.listening = true;
    broadcastState(win);
  });

  ipcMain.on(CH.audioChunk, (_e, chunk: ArrayBuffer) => {
    if (session && chunk) session.send(Buffer.from(chunk));
  });

  ipcMain.on(CH.audioStop, () => {
    session?.stop();
    session = null;
    state.listening = false;
    broadcastState(win);
  });
}
