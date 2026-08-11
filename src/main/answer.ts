import { ipcMain, type BrowserWindow } from 'electron';
import { performance } from 'node:perf_hooks';
import { streamText, type ModelMessage, type LanguageModel } from 'ai';
import { createGateway } from '@ai-sdk/gateway';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { CH, type StatsEvent, type AnswerRequest, type QaTurn } from '../shared/ipc';
import type { LlmProvider } from '../shared/models';
import { getSettings } from './store';
import { getGatewayKey, getOpenRouterKey } from './config';
import { baseSystem, buildContext } from './prompt';

let currentAbort: AbortController | null = null;

export function cancelAnswer(): void {
  currentAbort?.abort();
  currentAbort = null;
}

// v7 rejects a system role inside `messages`, so the system prompt is passed via
// the top-level `system` param and the large static grounding rides as a cached
// user content part. Only Anthropic needs an explicit breakpoint (above its
// ~1024-token minimum); OpenAI / Gemini / DeepSeek cache long prefixes on their own.
const HISTORY_TURNS = 4; // prior exchanges kept
const HISTORY_ANSWER_CHARS = 800; // prior answers are clipped — only the gist is needed

function buildUserMessage(
  provider: LlmProvider,
  model: string,
  context: string,
  question: string,
): ModelMessage {
  const q = `Interviewer's question: ${question}`;
  if (!context) return { role: 'user', content: q };

  // Anthropic cacheControl breakpoint is only verified through the gateway.
  const cache = provider === 'gateway' && model.startsWith('anthropic/') && context.length > 2000;
  return {
    role: 'user',
    content: [
      {
        type: 'text',
        text: context,
        ...(cache
          ? { providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } }
          : {}),
      },
      { type: 'text', text: q },
    ],
  };
}

/**
 * Messages for the request. The cache prefix is `system` + messages[0].content[0] (the big static
 * context block), so conversation history MUST be appended AFTER it — prepending history would
 * invalidate a ~52k-token prefix on every single turn. The oldest kept question therefore rides
 * inside message[0] and the rest follow as alternating user/assistant messages.
 */
function buildMessages(
  provider: LlmProvider,
  model: string,
  context: string,
  question: string,
  history: QaTurn[],
): ModelMessage[] {
  const recent = history.slice(-HISTORY_TURNS);
  if (!recent.length) return [buildUserMessage(provider, model, context, question)];

  const clip = (a: string) =>
    a.length > HISTORY_ANSWER_CHARS ? `${a.slice(0, HISTORY_ANSWER_CHARS)}…` : a;

  const msgs: ModelMessage[] = [
    // content[0] stays byte-identical across turns, so the cache prefix survives.
    buildUserMessage(provider, model, context, recent[0].q),
    { role: 'assistant', content: clip(recent[0].a) },
  ];
  for (const t of recent.slice(1)) {
    msgs.push({ role: 'user', content: `Interviewer's question: ${t.q}` });
    msgs.push({ role: 'assistant', content: clip(t.a) });
  }
  msgs.push({ role: 'user', content: `Interviewer's question: ${question}` });
  return msgs;
}

export async function handleQuestion(
  win: BrowserWindow,
  question: string,
  history: QaTurn[] = [],
): Promise<void> {
  const send = (ch: string, p?: unknown) => {
    if (!win.isDestroyed()) win.webContents.send(ch, p);
  };

  const { provider, model } = getSettings();

  // Resolve the language model + key for the chosen provider.
  let languageModel: LanguageModel;
  if (provider === 'openrouter') {
    const key = getOpenRouterKey();
    if (!key) {
      send(CH.answerError, 'Missing OPENROUTER_API_KEY — add it to .env');
      return;
    }
    languageModel = createOpenRouter({ apiKey: key, headers: { 'X-Title': 'Riposta' } }).chat(model);
  } else {
    const key = getGatewayKey();
    if (!key) {
      send(CH.answerError, 'Missing AI_GATEWAY_API_KEY — add it to .env');
      return;
    }
    languageModel = createGateway({ apiKey: key })(model);
  }

  currentAbort?.abort();
  const abort = new AbortController();
  currentAbort = abort;

  send(CH.answerReset);

  const t0 = performance.now();
  let ttft = 0;

  try {
    const result = streamText({
      model: languageModel,
      system: baseSystem(),
      messages: buildMessages(provider, model, buildContext(), question, history),
      abortSignal: abort.signal,
      temperature: 0.3,
    });

    for await (const delta of result.textStream) {
      if (abort.signal.aborted) return;
      if (!ttft) ttft = performance.now() - t0;
      send(CH.answerDelta, delta);
    }
    const totalMs = performance.now() - t0;
    send(CH.answerDone);

    try {
      const usage = await result.usage;
      const meta = await result.providerMetadata;
      const anth = (meta?.anthropic ?? {}) as Record<string, number>;
      // OpenAI (and most gateway providers) report cache tokens under usage.inputTokenDetails.
      const details = (usage as unknown as {
        inputTokenDetails?: { cacheReadTokens?: number; cacheWriteTokens?: number };
      })?.inputTokenDetails;
      const stats: StatsEvent = {
        ttftMs: Math.round(ttft),
        totalMs: Math.round(totalMs),
        inputTokens: usage?.inputTokens,
        outputTokens: usage?.outputTokens,
        cacheReadTokens: anth.cacheReadInputTokens ?? details?.cacheReadTokens,
        cacheWriteTokens: anth.cacheCreationInputTokens ?? details?.cacheWriteTokens,
      };
      send(CH.stats, stats);
    } catch {
      send(CH.stats, { ttftMs: Math.round(ttft), totalMs: Math.round(totalMs) } as StatsEvent);
    }
  } catch (err) {
    if (abort.signal.aborted) return; // superseded — stay quiet
    send(CH.answerError, `Answer failed: ${String((err as Error)?.message ?? err)}`);
  } finally {
    if (currentAbort === abort) currentAbort = null;
  }
}

export function registerAnswerIpc(win: BrowserWindow): void {
  // The question text + prior turns come from the renderer's editable box (Send / shortcut).
  // Validate here — this is a trust boundary, not just a function call.
  ipcMain.on(CH.answerManual, (_e, payload: AnswerRequest) => {
    const question = typeof payload?.question === 'string' ? payload.question.trim() : '';
    if (!question) return;
    const history = Array.isArray(payload?.history)
      ? payload.history
          .filter((t): t is QaTurn => typeof t?.q === 'string' && typeof t?.a === 'string')
          .map((t) => ({ q: t.q, a: t.a }))
      : [];
    void handleQuestion(win, question, history);
  });
  ipcMain.on(CH.answerCancel, () => cancelAnswer());
}
