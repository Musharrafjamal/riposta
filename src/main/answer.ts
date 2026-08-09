import { ipcMain, type BrowserWindow } from 'electron';
import { performance } from 'node:perf_hooks';
import { streamText, type ModelMessage } from 'ai';
import { createGateway } from '@ai-sdk/gateway';
import { CH, type StatsEvent } from '../shared/ipc';
import { getSettings } from './store';
import { getGatewayKey } from './config';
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
function buildUserMessage(model: string, context: string, question: string): ModelMessage {
  const q = `Interviewer's question: ${question}`;
  if (!context) return { role: 'user', content: q };

  const cache = model.startsWith('anthropic/') && context.length > 2000;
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

export async function handleQuestion(win: BrowserWindow, question: string): Promise<void> {
  const key = getGatewayKey();
  const send = (ch: string, p?: unknown) => {
    if (!win.isDestroyed()) win.webContents.send(ch, p);
  };

  if (!key) {
    send(CH.answerError, 'Missing AI_GATEWAY_API_KEY — add it to .env');
    return;
  }

  currentAbort?.abort();
  const abort = new AbortController();
  currentAbort = abort;

  const model = getSettings().model;
  send(CH.answerReset);

  const t0 = performance.now();
  let ttft = 0;

  try {
    const gateway = createGateway({ apiKey: key });
    const result = streamText({
      model: gateway(model),
      system: baseSystem(),
      messages: [buildUserMessage(model, buildContext(), question)],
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
  // The question text comes from the renderer's editable box (Send / shortcut).
  ipcMain.on(CH.answerManual, (_e, question: string) => {
    if (typeof question === 'string' && question.trim()) void handleQuestion(win, question);
  });
  ipcMain.on(CH.answerCancel, () => cancelAnswer());
}
