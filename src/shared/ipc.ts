// Channel names + payload types shared by main, preload, and renderer.
import type { HotkeyId } from './hotkeys';
import type { LlmProvider } from './models';

export const CH = {
  // request/response
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  hotkeysReregister: 'hotkeys:reregister', // renderer -> main: re-apply overrides
  hotkeysPause: 'hotkeys:pause', // renderer -> main: unregister all (while capturing a rebind)
  sessionSetPhase: 'session:setPhase', // renderer -> main: resize for setup/session
  docAdd: 'doc:add', // open a file picker, parse, store
  docRemove: 'doc:remove',
  modelsCatalog: 'models:catalog', // renderer -> main: full chat-model catalog + prices (per provider)
  keysStatus: 'keys:status', // renderer -> main: which provider keys are configured
  answerManual: 'answer:manual', // renderer -> main: (re)answer the last question
  answerCancel: 'answer:cancel', // renderer -> main: cancel the current answer
  // window ops the UI triggers
  winSetOpacity: 'win:setOpacity',
  winToggleClickThrough: 'win:toggleClickThrough',
  winHide: 'win:hide',
  winQuit: 'win:quit',
  // audio
  audioChunk: 'audio:chunk', // renderer -> main, PCM16 frames
  audioStart: 'audio:start',
  audioStop: 'audio:stop',
  // electron-audio-loopback IPC handlers (registered by initMain)
  loopbackEnable: 'enable-loopback-audio',
  loopbackDisable: 'disable-loopback-audio',
  // main -> renderer broadcasts
  overlayState: 'overlay:state',
  transcript: 'stt:transcript',
  answerReset: 'answer:reset', // main -> renderer: clear the answer before a new one
  answerDelta: 'answer:delta',
  answerDone: 'answer:done',
  answerError: 'answer:error',
  stats: 'answer:stats', // main -> renderer: latency + token/cache metrics
  action: 'action', // hotkey-driven UI actions (see ActionType)
} as const;

export type ActionType =
  | 'answer-now'
  | 'new-session'
  | 'toggle-listening'
  | 'scroll-up'
  | 'scroll-down'
  | 'panic';

export interface OverlayState {
  opacity: number;
  clickThrough: boolean;
  visible: boolean;
  listening: boolean;
}

export interface TranscriptEvent {
  text: string;
  isFinal: boolean;
  speech_final?: boolean;
}

/** One question/answer exchange in the session thread. */
export interface Turn {
  id: string;
  question: string;
  answer: string;
  stats: StatsEvent | null;
  error: string;
  done: boolean;
}

/** Prior exchanges sent with a question so follow-ups ("elaborate on that") work. */
export interface QaTurn {
  q: string;
  a: string;
}

export interface AnswerRequest {
  question: string;
  history: QaTurn[];
}

export interface StatsEvent {
  ttftMs: number; // question end -> first answer token
  totalMs: number; // question end -> answer complete
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number; // Anthropic prompt-cache hit (input billed at ~10%)
  cacheWriteTokens?: number; // Anthropic prompt-cache creation
}

export interface AppDocument {
  id: string;
  name: string;
  text: string;
  isResume: boolean;
}

export interface Settings {
  opacity: number;
  bounds: { x: number; y: number; width: number; height: number } | null;
  clickThrough: boolean;
  provider: LlmProvider;
  model: string;
  /** Manually-added model ids, kept per provider (namespaces differ: xai/ vs x-ai/).
   *  Always patched as the WHOLE record — the settings store merges shallowly. */
  customModels: Record<LlmProvider, string[]>;
  language: string;
  /** Extra words to boost in speech recognition (Deepgram keyterm prompting), comma/newline separated. */
  keyterms: string;
  micEnabled: boolean;
  showStats: boolean;
  instructions: string;
  documents: AppDocument[];
  hotkeys: Partial<Record<HotkeyId, string>>; // accelerator overrides (§ swappable shortcuts)
  // Session setup (onboarding)
  role: string;
  company: string;
  jobDescription: string;
}
