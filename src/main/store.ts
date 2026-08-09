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
  model: 'openai/gpt-4.1-mini', // free-tier ($5 credit) friendly, non-reasoning, ~1.4s TTFT; premium models need paid credits
  language: 'en',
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
  cache = loaded;
  return loaded;
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  cache = next;
  try {
    fs.writeFileSync(file(), JSON.stringify(next, null, 2), 'utf8');
  } catch (err) {
    console.error('[store] failed to write settings', err);
  }
  return next;
}
