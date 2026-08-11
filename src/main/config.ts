// API keys. Loaded from .env in dev (dotenv) or from the settings file's keys in
// a packaged build (first-run entry, Phase 8). Renderer never sees these.
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

interface Keys {
  deepgram?: string;
  gateway?: string;
  openrouter?: string;
}

function fileKeys(): Keys {
  try {
    const raw = fs.readFileSync(path.join(app.getPath('userData'), 'keys.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function getDeepgramKey(): string | undefined {
  return process.env.DEEPGRAM_API_KEY || fileKeys().deepgram;
}

export function getGatewayKey(): string | undefined {
  return process.env.AI_GATEWAY_API_KEY || fileKeys().gateway;
}

export function getOpenRouterKey(): string | undefined {
  return process.env.OPENROUTER_API_KEY || fileKeys().openrouter;
}

/** Which keys are configured (booleans only — values never leave main). */
export function keysPresent(): { deepgram: boolean; gateway: boolean; openrouter: boolean } {
  return {
    deepgram: !!getDeepgramKey(),
    gateway: !!getGatewayKey(),
    openrouter: !!getOpenRouterKey(),
  };
}

export function saveKeys(patch: Keys): void {
  const current = fileKeys();
  fs.writeFileSync(
    path.join(app.getPath('userData'), 'keys.json'),
    JSON.stringify({ ...current, ...patch }, null, 2),
    'utf8',
  );
}
