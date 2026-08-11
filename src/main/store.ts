import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { Settings } from '../shared/ipc';

// Tiny fs-backed JSON store. electron-store is ESM-only and fights Forge's CJS
// main bundle; a settings.json in userData is simpler and has no packaging risk.
// ponytail: flat JSON blob; fine until settings grow large.

const DEFAULTS: Settings = {
  opacity: 1,
  bounds: null,
  clickThrough: false,
  provider: 'gateway',
  model: 'openai/gpt-4.1-mini', // free-tier ($5 credit) friendly, non-reasoning, ~1.4s TTFT; premium models need paid credits
  customModels: { gateway: [], openrouter: [] },
  language: 'en',
  keyterms: '',
  micEnabled: false, // interviewer audio comes from system loopback, not mic
  showStats: true,
  instructions: '',
  documents: [],
  hotkeys: {},
  role: '',
  company: '',
  jobDescription: '',
};

let cache: Settings | null = null;

function file(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

export function getSettings(): Settings {
  if (cache) return cache;
  let loaded: Settings;
  try {
    loaded = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
  } catch {
    loaded = { ...DEFAULTS };
  }
  // The spread above is shallow, so a settings.json written by an older build can carry a
  // partial customModels record. Normalize it so every provider key is always an array.
  loaded.customModels = {
    gateway: loaded.customModels?.gateway ?? [],
    openrouter: loaded.customModels?.openrouter ?? [],
  };
  cache = loaded;
  return loaded;
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  cache = next;
  // Rethrow: callers that promise the user persistence (custom model ids) await this and
  // surface the failure. Fire-and-forget callers attach their own .catch().
  fs.writeFileSync(file(), JSON.stringify(next, null, 2), 'utf8');
  return next;
}
