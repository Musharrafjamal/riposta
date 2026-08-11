import {
  CH,
  type Settings,
  type OverlayState,
  type ActionType,
  type TranscriptEvent,
  type AppDocument,
  type StatsEvent,
  type QaTurn,
} from '../../shared/ipc';
import type { CatalogResult, LlmProvider } from '../../shared/models';

const api = window.api;

export const bridge = {
  getSettings: () => api.invoke(CH.settingsGet) as Promise<Settings>,
  saveSettings: (p: Partial<Settings>) => api.invoke(CH.settingsSave, p) as Promise<Settings>,
  addDocuments: (isResume: boolean) => api.invoke(CH.docAdd, isResume) as Promise<AppDocument[]>,
  removeDocument: (id: string) => api.invoke(CH.docRemove, id) as Promise<AppDocument[]>,
  // NOTE: preload's invoke forwards exactly ONE payload — send an object, not two args.
  getModelCatalog: (provider: LlmProvider, refresh?: boolean) =>
    api.invoke(CH.modelsCatalog, { provider, refresh }) as Promise<CatalogResult>,
  getKeysStatus: () =>
    api.invoke(CH.keysStatus) as Promise<{ deepgram: boolean; gateway: boolean; openrouter: boolean }>,
  reregisterHotkeys: () => api.invoke(CH.hotkeysReregister) as Promise<{ failed: string[] }>,
  pauseHotkeys: () => api.invoke(CH.hotkeysPause) as Promise<void>,
  setPhase: (phase: 'setup' | 'session') => api.send(CH.sessionSetPhase, phase),

  setOpacity: (v: number) => api.send(CH.winSetOpacity, v),
  toggleClickThrough: () => api.send(CH.winToggleClickThrough),
  hide: () => api.send(CH.winHide),
  quit: () => api.send(CH.winQuit),

  startAudio: () => api.send(CH.audioStart),
  stopAudio: () => api.send(CH.audioStop),
  answerNow: (question: string, history: QaTurn[] = []) =>
    api.send(CH.answerManual, { question, history }),
  cancelAnswer: () => api.send(CH.answerCancel),

  onOverlayState: (cb: (s: OverlayState) => void) => api.on(CH.overlayState, (p) => cb(p as OverlayState)),
  onAction: (cb: (a: ActionType) => void) => api.on(CH.action, (p) => cb(p as ActionType)),
  onTranscript: (cb: (t: TranscriptEvent) => void) => api.on(CH.transcript, (p) => cb(p as TranscriptEvent)),
  onAnswerReset: (cb: () => void) => api.on(CH.answerReset, () => cb()),
  onAnswerDelta: (cb: (chunk: string) => void) => api.on(CH.answerDelta, (p) => cb(p as string)),
  onAnswerDone: (cb: () => void) => api.on(CH.answerDone, () => cb()),
  onAnswerError: (cb: (msg: string) => void) => api.on(CH.answerError, (p) => cb(p as string)),
  onStats: (cb: (s: StatsEvent) => void) => api.on(CH.stats, (p) => cb(p as StatsEvent)),
};

export const isMac = navigator.userAgent.includes('Mac');
