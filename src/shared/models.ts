// Models offered in the selector. Each id is a Vercel AI Gateway "provider/model"
// string — the gateway resolves it, so adding a model is a one-line change.
// Slugs below are from the live gateway catalog (Aug 2026). If one 404s, run the
// gateway /v1/models endpoint and swap in the current slug.

export type ModelTier = 'premium' | 'fast' | 'cheap';

export interface ModelDef {
  id: string;
  label: string;
  tier: ModelTier;
}

export const MODELS: ModelDef[] = [
  // Premium — hard technical / coding answers (needs paid gateway credits)
  { id: 'anthropic/claude-opus-5', label: 'Claude Opus 5', tier: 'premium' },
  { id: 'anthropic/claude-sonnet-5', label: 'Claude Sonnet 5', tier: 'premium' },
  { id: 'openai/gpt-5.5', label: 'GPT-5.5', tier: 'premium' },
  { id: 'google/gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', tier: 'premium' },
  { id: 'xai/grok-4.5', label: 'Grok 4.5', tier: 'premium' },
  // Fast & cheap — non-reasoning, low latency (avoid gpt-5.x here: reasoning adds ~10s TTFT)
  { id: 'openai/gpt-4.1-mini', label: 'GPT-4.1 mini · free-tier', tier: 'fast' },
  { id: 'openai/gpt-4o-mini', label: 'GPT-4o mini', tier: 'fast' },
  { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash', tier: 'fast' },
  { id: 'anthropic/claude-haiku-4.5', label: 'Claude Haiku 4.5', tier: 'fast' },
  // Ultra-cheap (open) — budget mode
  { id: 'deepseek/deepseek-v4-flash', label: 'DeepSeek V4 Flash', tier: 'cheap' },
  { id: 'moonshotai/kimi-k3-fast', label: 'Kimi K3 Fast', tier: 'cheap' },
  { id: 'alibaba/qwen3.7-max', label: 'Qwen 3.7 Max', tier: 'cheap' },
  { id: 'zai/glm-5-turbo', label: 'GLM-5 Turbo', tier: 'cheap' },
  { id: 'meta/llama-4-scout', label: 'Llama 4 Scout', tier: 'cheap' },
];

export const TIER_LABEL: Record<ModelTier, string> = {
  premium: 'Premium · quality',
  fast: 'Fast & affordable',
  cheap: 'Open & other',
};

// ── Providers ──────────────────────────────────────────────────────────────
export type LlmProvider = 'gateway' | 'openrouter';

/** One row of a provider's live model catalog (trimmed in main before IPC). */
export interface CatalogEntry {
  id: string;
  name: string;
  /** USD per 1M tokens. null = provider didn't publish a price. -1 = dynamic/variable. */
  input: number | null;
  output: number | null;
}

export type CatalogError = 'no-key' | 'offline' | 'http';

export interface CatalogResult {
  models: CatalogEntry[];
  error?: CatalogError;
}

// OpenRouter catalog — current Aug-2026 slugs from the live /api/v1/models.
// Prices are pulled live from that endpoint; if a slug 404s, swap it.
export const OPENROUTER_MODELS: ModelDef[] = [
  { id: 'anthropic/claude-opus-5', label: 'Claude Opus 5', tier: 'premium' },
  { id: 'anthropic/claude-sonnet-5', label: 'Claude Sonnet 5', tier: 'premium' },
  { id: 'openai/gpt-5.6-sol', label: 'GPT-5.6 Sol', tier: 'premium' },
  { id: 'x-ai/grok-4.5', label: 'Grok 4.5', tier: 'premium' },
  { id: 'google/gemini-3.6-flash', label: 'Gemini 3.6 Flash', tier: 'fast' },
  { id: 'google/gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', tier: 'fast' },
  { id: 'openai/gpt-5.6-luna', label: 'GPT-5.6 Luna', tier: 'fast' },
  { id: 'deepseek/deepseek-v4-flash-0731', label: 'DeepSeek V4 Flash', tier: 'cheap' },
  { id: 'qwen/qwen3.7-flash', label: 'Qwen 3.7 Flash', tier: 'cheap' },
  { id: 'moonshotai/kimi-k3', label: 'Kimi K3', tier: 'cheap' },
  { id: 'meta/muse-spark-1.2', label: 'Muse Spark 1.2', tier: 'cheap' },
  { id: 'inclusionai/ling-3.0-tiny:free', label: 'Ling 3.0 Tiny · free', tier: 'cheap' },
];

export const PROVIDER_MODELS: Record<LlmProvider, ModelDef[]> = {
  gateway: MODELS,
  openrouter: OPENROUTER_MODELS,
};

export const PROVIDER_LABEL: Record<LlmProvider, string> = {
  gateway: 'Vercel AI Gateway',
  openrouter: 'OpenRouter',
};

export const DEFAULT_MODEL: Record<LlmProvider, string> = {
  gateway: 'openai/gpt-4.1-mini',
  openrouter: 'google/gemini-3.5-flash-lite',
};
