import { contextBridge, ipcRenderer } from 'electron';

// The typed bridge between renderer and main. Channels are added per feature
// (audio, transcript, answers, window control) in later phases.
const api = {
  // Renderer -> main (fire and forget)
  send: (channel: string, payload?: unknown) => ipcRenderer.send(channel, payload),
  // Renderer -> main (request/response)
  invoke: (channel: string, payload?: unknown) => ipcRenderer.invoke(channel, payload),
  // Main -> renderer subscription; returns an unsubscribe fn
  on: (channel: string, listener: (payload: unknown) => void) => {
    const wrapped = (_e: unknown, payload: unknown) => listener(payload);
    ipcRenderer.on(channel, wrapped as never);
    return () => ipcRenderer.removeListener(channel, wrapped as never);
  },
};

contextBridge.exposeInMainWorld('api', api);

export type Api = typeof api;
