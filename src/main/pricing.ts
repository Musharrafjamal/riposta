import { getGatewayKey } from './config';

export type PriceMap = Record<string, { input: number; output: number }>; // USD per 1M tokens

let cache: PriceMap | null = null;

// Live per-model pricing from the AI Gateway catalog. Values are per-token strings
// there; we convert to $/1M. Cached for the process lifetime.
export async function getModelPricing(): Promise<PriceMap> {
  if (cache) return cache;
  const key = getGatewayKey();
  if (!key) return {};
  try {
    const res = await fetch('https://ai-gateway.vercel.sh/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
    });
    const json: any = await res.json();
    const data: any[] = json.data ?? json.models ?? [];
    const map: PriceMap = {};
    for (const m of data) {
      const p = m?.pricing;
      const input = p ? parseFloat(p.input) : NaN;
      const output = p ? parseFloat(p.output) : NaN;
      if (Number.isFinite(input) && Number.isFinite(output)) {
        map[m.id] = { input: input * 1e6, output: output * 1e6 };
      }
    }
    cache = map;
    return map;
  } catch {
    return {};
  }
}
