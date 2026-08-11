import { getGatewayKey } from './config';
import type { CatalogEntry, CatalogResult, LlmProvider } from '../shared/models';

// Live model catalogs. Both providers hand us their FULL model list (gateway 324,
// OpenRouter 400) including image/video/embedding/TTS/rerank models, so we filter to
// text-chat only and trim each row to {id,name,input,output} here in main — that takes
// ~640KB down to ~37KB before it crosses IPC, which is what keeps the picker snappy.

const cache: Partial<Record<LlmProvider, CatalogResult>> = {};

export async function getModelCatalog(provider: LlmProvider): Promise<CatalogResult> {
  const hit = cache[provider];
  if (hit) return hit;
  let result: CatalogResult;
  try {
    result = provider === 'openrouter' ? await fetchOpenRouter() : await fetchGateway();
  } catch {
    return { models: [], error: 'offline' }; // NOT cached — a retry must be able to succeed
  }
  // Only cache real results. Caching an empty/errored result would leave the model list
  // permanently empty for the rest of the process after one keyless or offline launch.
  if (result.models.length) cache[provider] = result;
  return result;
}

export function clearCatalogCache(provider: LlmProvider): void {
  delete cache[provider];
}

/** Provider prices are per-token strings. → $/1M, preserving the two odd cases. */
function price(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null; // not published
  const n = parseFloat(String(v));
  if (!Number.isFinite(n)) return null;
  if (n < 0) return -1; // dynamic-routing sentinel (openrouter/fusion et al) — never do math on it
  return n * 1e6;
}

async function fetchGateway(): Promise<CatalogResult> {
  const key = getGatewayKey();
  if (!key) return { models: [], error: 'no-key' };
  const res = await fetch('https://ai-gateway.vercel.sh/v1/models', {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) return { models: [], error: 'http' };
  const json: any = await res.json();
  const data: any[] = json.data ?? json.models ?? [];
  const models: CatalogEntry[] = [];
  for (const m of data) {
    // `type === 'language'` alone wrongly admits 6 Gemini image/video models, so also
    // require a text-only output modality.
    const out = m?.modalities?.output;
    if (m?.type !== 'language') continue;
    if (!Array.isArray(out) || out.length !== 1 || out[0] !== 'text') continue;
    // Gateway `name` is bare ("o3") and not unique — prefix the owner to disambiguate.
    const owner = typeof m.owned_by === 'string' && m.owned_by ? `${m.owned_by}: ` : '';
    models.push({
      id: m.id,
      name: m.name ? `${owner}${m.name}` : m.id,
      input: price(m.pricing?.input),
      output: price(m.pricing?.output),
    });
  }
  return { models };
}

async function fetchOpenRouter(): Promise<CatalogResult> {
  // Public endpoint — no auth required.
  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) return { models: [], error: 'http' };
  const json: any = await res.json();
  const data: any[] = json.data ?? [];
  const models: CatalogEntry[] = [];
  for (const m of data) {
    const a = m?.architecture;
    const out = a?.output_modalities;
    if (!Array.isArray(out) || out.length !== 1 || out[0] !== 'text') continue;
    if (!Array.isArray(a?.input_modalities) || !a.input_modalities.includes('text')) continue;
    // OpenRouter `name` is unique and already provider-prefixed ("OpenAI: GPT-5.1").
    models.push({
      id: m.id,
      name: m.name || m.id,
      input: price(m.pricing?.prompt),
      output: price(m.pricing?.completion),
    });
  }
  return { models };
}
