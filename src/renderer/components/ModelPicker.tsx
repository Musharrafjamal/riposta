import { useEffect, useState } from 'react';
import { bridge } from '../lib/bridge';
import type { Settings as SettingsType } from '../../shared/ipc';
import { PROVIDER_LABEL, PROVIDER_MODELS, DEFAULT_MODEL, type LlmProvider } from '../../shared/models';
import ModelPalette from './ModelPalette';
import { usePricing, fmtPrice } from '../lib/pricing';

const PROVIDERS: LlmProvider[] = ['gateway', 'openrouter'];
const KEY_ENV: Record<LlmProvider, string> = {
  gateway: 'AI_GATEWAY_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
};

export default function ModelPicker({
  settings,
  onChange,
  onAddCustomModel,
  onRemoveCustomModel,
}: {
  settings: SettingsType;
  onChange: (patch: Partial<SettingsType>) => void;
  onAddCustomModel: (id: string) => Promise<void>;
  onRemoveCustomModel: (id: string) => void;
}) {
  const provider = settings.provider;
  const pricing = usePricing(provider);
  const [open, setOpen] = useState(false);
  const [keys, setKeys] = useState<Record<LlmProvider, boolean> | null>(null);

  useEffect(() => {
    bridge.getKeysStatus().then((k) => setKeys({ gateway: k.gateway, openrouter: k.openrouter }));
  }, []);

  const customIds = settings.customModels?.[provider] ?? [];
  const label =
    PROVIDER_MODELS[provider].find((m) => m.id === settings.model)?.label ?? settings.model;
  const price = fmtPrice(pricing[settings.model]);
  const keyMissing = keys && !keys[provider];

  return (
    <div className="space-y-2">
      <label className="block font-medium text-[var(--ink-3)]">Provider &amp; model</label>

      <div className="flex gap-1 rounded-[8px] bg-[var(--surface)] p-0.5 ring-1 ring-[var(--line)]">
        {PROVIDERS.map((p) => (
          <button
            key={p}
            onClick={() => onChange({ provider: p, model: DEFAULT_MODEL[p] })}
            className={`flex-1 rounded-[6px] px-2 py-1 text-[11px] font-medium transition ${
              provider === p ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            {PROVIDER_LABEL[p]}
          </button>
        ))}
      </div>

      {keyMissing && (
        <p className="text-[10px] text-[var(--warn)]">
          Add {KEY_ENV[provider]} to .env to use {PROVIDER_LABEL[provider]}.
        </p>
      )}

      <button
        onClick={() => setOpen(true)}
        className="no-drag flex w-full items-center gap-2 rounded-[8px] bg-[var(--surface)] px-2.5 py-2 text-left outline-none ring-1 ring-[var(--line)] transition hover:ring-[var(--line-2)] focus:ring-[var(--accent)]"
        aria-haspopup="dialog"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[var(--ink)]">{label}</span>
          <span className="mono block truncate text-[10px] text-[var(--ink-3)]">{settings.model}</span>
        </span>
        {price && <span className="mono shrink-0 text-[10px] text-[var(--ink-3)]">{price}</span>}
        <svg width="12" height="12" viewBox="0 0 12 12" className="shrink-0 text-[var(--ink-3)]">
          <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ModelPalette
          provider={provider}
          value={settings.model}
          customIds={customIds}
          onChange={(id) => onChange({ model: id })}
          onAddCustom={onAddCustomModel}
          onRemoveCustom={onRemoveCustomModel}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
