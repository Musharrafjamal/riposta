import { useCallback, useEffect, useMemo, useState } from 'react';
import { bridge } from './bridge';
import type { CatalogEntry, CatalogError, LlmProvider } from '../../shared/models';

export type PriceMap = Record<string, { input: number | null; output: number | null }>;

export interface CatalogState {
  status: 'loading' | 'ready' | 'error';
  models: CatalogEntry[];
  error?: CatalogError;
}

// Per-provider module cache so every mount shares one fetch. Only SUCCESSFUL results are
// cached — caching a failure would leave the list permanently empty for the whole session.
const cache: Partial<Record<LlmProvider, CatalogState>> = {};
const inflight: Partial<Record<LlmProvider, Promise<CatalogState>>> = {};

function load(provider: LlmProvider, refresh = false): Promise<CatalogState> {
  if (refresh) {
    delete cache[provider];
    delete inflight[provider];
  }
  const existing = inflight[provider];
  if (existing) return existing;

  const p = bridge
    .getModelCatalog(provider, refresh)
    .then((res): CatalogState => {
      const state: CatalogState =
        res.models.length > 0
          ? { status: 'ready', models: res.models }
          : { status: 'error', models: [], error: res.error ?? 'http' };
      if (state.status === 'ready') cache[provider] = state;
      return state;
    })
    .catch((): CatalogState => ({ status: 'error', models: [], error: 'offline' }))
    .finally(() => {
      delete inflight[provider];
    });

  inflight[provider] = p;
  return p;
}

export function useCatalog(provider: LlmProvider) {
  const [state, setState] = useState<CatalogState>(
    () => cache[provider] ?? { status: 'loading', models: [] },
  );

  useEffect(() => {
    let alive = true;
    const hit = cache[provider];
    if (hit) {
      setState(hit);
      return () => {
        alive = false;
      };
    }
    setState({ status: 'loading', models: [] });
    load(provider).then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, [provider]);

  const retry = useCallback(() => {
    setState({ status: 'loading', models: [] });
    load(provider, true).then(setState);
  }, [provider]);

  return { ...state, retry };
}

/** Prices derived from the same catalog fetch — keeps existing call sites unchanged. */
export function usePricing(provider: LlmProvider): PriceMap {
  const { models } = useCatalog(provider);
  return useMemo(() => {
    const map: PriceMap = {};
    for (const m of models) map[m.id] = { input: m.input, output: m.output };
    return map;
  }, [models]);
}

const trim = (n: number) => {
  const s = n >= 1 ? n.toFixed(2) : n.toFixed(3);
  return s.replace(/\.?0+$/, '');
};

/** "$0.4/1.6" per 1M tokens · "Free" · "Variable" (dynamic routing) · "" when unpublished. */
export function fmtPrice(p?: { input: number | null; output: number | null }): string {
  if (!p || p.input === null || p.output === null) return '';
  if (p.input < 0 || p.output < 0) return 'Variable';
  if (p.input === 0 && p.output === 0) return 'Free';
  return `$${trim(p.input)}/${trim(p.output)}`;
}
