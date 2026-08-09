import { useEffect, useState } from 'react';
import { bridge } from './bridge';
import { MODELS, TIER_LABEL, type ModelTier } from '../../shared/models';
import type { SelectGroup } from '../components/Select';

export type PriceMap = Record<string, { input: number; output: number }>; // $/1M tokens

// Module-level cache so every mount shares one fetch.
let cache: PriceMap | null = null;
let inflight: Promise<PriceMap> | null = null;

export function usePricing(): PriceMap {
  const [prices, setPrices] = useState<PriceMap>(cache ?? {});
  useEffect(() => {
    if (cache) {
      setPrices(cache);
      return;
    }
    if (!inflight) {
      inflight = bridge
        .getModelPricing()
        .then((m) => (cache = m))
        .catch(() => ({}) as PriceMap);
    }
    let alive = true;
    inflight.then((m) => alive && setPrices(m));
    return () => {
      alive = false;
    };
  }, []);
  return prices;
}

const trim = (n: number) => {
  const s = n >= 1 ? n.toFixed(2) : n.toFixed(3);
  return s.replace(/\.?0+$/, '');
};

/** "$0.4/1.6" = input/output per 1M tokens. */
export function fmtPrice(p?: { input: number; output: number }): string {
  if (!p) return '';
  return `$${trim(p.input)}/${trim(p.output)}`;
}

const TIERS: ModelTier[] = ['premium', 'fast', 'cheap'];

export function modelGroups(pricing: PriceMap): SelectGroup[] {
  return TIERS.map((t) => ({
    label: TIER_LABEL[t],
    options: MODELS.filter((m) => m.tier === t).map((m) => ({
      value: m.id,
      label: m.label,
      meta: fmtPrice(pricing[m.id]),
    })),
  }));
}
