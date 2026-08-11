import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PROVIDER_LABEL, PROVIDER_MODELS, type LlmProvider } from '../../shared/models';
import { useCatalog, fmtPrice } from '../lib/pricing';

type Row =
  | { kind: 'header'; key: string; label: string; note?: string }
  | {
      kind: 'option';
      key: string;
      i: number;
      id: string;
      name: string;
      price: string;
      custom: boolean;
      unverified: boolean;
    };

const PAGE = 100; // "gpt" alone matches 76 — a 60 cap would truncate the commonest query

export default function ModelPalette({
  provider,
  value,
  customIds,
  onChange,
  onAddCustom,
  onRemoveCustom,
  onClose,
}: {
  provider: LlmProvider;
  value: string;
  customIds: string[];
  onChange: (id: string) => void;
  onAddCustom: (id: string) => Promise<void>;
  onRemoveCustom: (id: string) => void;
  onClose: () => void;
}) {
  const { status, models, error, retry } = useCatalog(provider);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [cap, setCap] = useState(PAGE);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [addError, setAddError] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Starts as 'mouse' so the effect below is a no-op on mount — otherwise the initial
  // scrollIntoView nudges the list down and rows peek above the sticky header.
  const navSource = useRef<'key' | 'mouse'>('mouse');

  useLayoutEffect(() => inputRef.current?.focus(), []);
  useEffect(() => setCap(PAGE), [query]);

  const byId = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const curated = PROVIDER_MODELS[provider];

  const { rows, options, total } = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const label = (id: string) =>
      curated.find((c) => c.id === id)?.label ?? byId.get(id)?.name ?? id;
    const matches = (id: string) => {
      if (!tokens.length) return true;
      const hay = `${label(id)} ${id}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    };

    const out: Row[] = [];
    const opts: Extract<Row, { kind: 'option' }>[] = [];
    let i = 0;
    const push = (id: string, custom: boolean) => {
      const row: Extract<Row, { kind: 'option' }> = {
        kind: 'option',
        key: `o:${id}`,
        i: i++,
        id,
        name: label(id),
        price: fmtPrice(byId.get(id)),
        custom,
        // Only warn when we actually have a catalog to check against.
        unverified: custom && status === 'ready' && !byId.has(id),
      };
      out.push(row);
      opts.push(row);
    };
    const section = (title: string, ids: string[], custom: boolean, note?: string) => {
      const hits = ids.filter(matches);
      if (!hits.length) return;
      out.push({ kind: 'header', key: `h:${title}`, label: title, note });
      hits.forEach((id) => push(id, custom));
    };

    const curatedIds = curated.map((c) => c.id);
    // Pin the current selection when nothing else would render it, so the active row is
    // always present and the cap can never hide what's selected.
    if (value && !curatedIds.includes(value) && !customIds.includes(value)) {
      section('Current', [value], customIds.includes(value));
    }
    section('Recommended', curatedIds, false);
    section('Your models', customIds, true);

    const seen = new Set([...curatedIds, ...customIds, value]);
    const rest = models.map((m) => m.id).filter((id) => !seen.has(id) && matches(id));
    if (rest.length) {
      out.push({
        kind: 'header',
        key: 'h:all',
        label: 'All models',
        note: rest.length > cap ? `${cap} of ${rest.length}` : String(rest.length),
      });
      rest.slice(0, cap).forEach((id) => push(id, false));
    }
    return { rows: out, options: opts, total: rest.length };
  }, [query, curated, customIds, value, models, byId, cap, status]);

  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, options.length - 1)));
  }, [options.length]);

  // Keep the highlighted row visible, but never fight the mouse.
  useEffect(() => {
    if (navSource.current !== 'key') return;
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const commit = useCallback(
    (id: string) => {
      onChange(id);
      onClose();
    },
    [onChange, onClose],
  );

  async function addDraft(raw?: string) {
    const id = (raw ?? draft).trim();
    if (!id) return;
    setAddError('');
    if (byId.has(id) || customIds.includes(id) || curated.some((c) => c.id === id)) {
      commit(id); // already available — just select it
      return;
    }
    try {
      await onAddCustom(id);
      commit(id);
    } catch (err) {
      setAddError(`Couldn't save: ${String((err as Error)?.message ?? err)}`);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (query) setQuery('');
      else onClose();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      navSource.current = 'key';
      setActive((a) => {
        if (e.key === 'Home') return 0;
        if (e.key === 'End') return options.length - 1;
        const next = e.key === 'ArrowDown' ? a + 1 : a - 1;
        return Math.max(0, Math.min(options.length - 1, next));
      });
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const opt = options[active];
      if (opt) commit(opt.id);
      else if (query.trim()) void addDraft(query.trim());
    }
  }

  const catalogNote =
    status === 'loading'
      ? 'Loading catalog…'
      : status === 'error'
        ? error === 'no-key'
          ? `Add ${provider === 'openrouter' ? 'OPENROUTER_API_KEY' : 'AI_GATEWAY_API_KEY'} to .env to browse all models`
          : "Couldn't load the full catalog"
        : `${models.length} models · ${PROVIDER_LABEL[provider]}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex justify-center bg-black/60 px-6 pt-[10vh]"
      onPointerDown={onClose}
    >
      <div
        className="animate-pop no-drag flex max-h-[72vh] w-full max-w-[540px] flex-col overflow-hidden rounded-[12px] bg-[var(--surface)] shadow-2xl ring-1 ring-[var(--line-2)]"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        {/* Search */}
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--line)] px-3 py-2.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[var(--ink-3)]">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
            <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded
            aria-controls="model-listbox"
            aria-autocomplete="list"
            aria-activedescendant={options[active] ? `opt-${options[active].i}` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Search models by name or ID…"
            className="w-full bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-3)]"
          />
          <button onClick={onClose} title="Close (Esc)" className="shrink-0 text-[var(--ink-3)] hover:text-[var(--ink)]">
            <svg width="13" height="13" viewBox="0 0 12 12" fill="none">
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Results — min-h-0 is load-bearing: without it this flex child won't shrink and won't scroll */}
        <ul
          ref={listRef}
          id="model-listbox"
          role="listbox"
          aria-label="Models"
          // No top padding + full-bleed rows: any inset here lets rows bleed through above
          // the sticky headers. scroll-pt clears the sticky header so keyboard nav (and the
          // initial scrollIntoView) never tucks the active row underneath it.
          className="min-h-0 flex-1 overflow-auto scroll-pt-7"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 60 && cap < total) {
              setCap((c) => c + PAGE);
            }
          }}
        >
          {rows.map((row) =>
            row.kind === 'header' ? (
              <li
                key={row.key}
                role="presentation"
                className="sticky top-0 z-[1] flex items-center gap-2 bg-[var(--surface)] px-3 pb-1 pt-1.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-3)]"
              >
                {row.label}
                {row.note && <span className="mono normal-case tracking-normal opacity-70">{row.note}</span>}
              </li>
            ) : (
              <li
                key={row.key}
                id={`opt-${row.i}`}
                role="option"
                aria-selected={row.id === value}
                data-active={row.i === active}
                onMouseEnter={() => {
                  navSource.current = 'mouse';
                  setActive(row.i);
                }}
                onClick={() => commit(row.id)}
                className={`group flex cursor-pointer items-center gap-2.5 px-3 py-1.5 ${
                  row.i === active ? 'bg-[var(--surface-2)]' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-xs ${row.id === value ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-2)]'}`}
                  >
                    {row.name}
                    {row.unverified && (
                      <span
                        title="Not in this provider's catalog — may fail at request time"
                        className="ml-1.5 text-[var(--warn)]"
                      >
                        ●
                      </span>
                    )}
                  </div>
                  <div className="mono truncate text-[10px] text-[var(--ink-3)]">{row.id}</div>
                </div>
                {row.price && <span className="mono shrink-0 text-[10px] text-[var(--ink-3)]">{row.price}</span>}
                {row.custom && (
                  <button
                    title="Remove"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveCustom(row.id);
                    }}
                    className="shrink-0 text-[var(--ink-3)] opacity-0 transition group-hover:opacity-100 hover:text-[var(--danger)]"
                  >
                    ✕
                  </button>
                )}
                {row.id === value && (
                  <svg width="12" height="12" viewBox="0 0 12 12" className="shrink-0 text-[var(--accent)]">
                    <path
                      d="M2.5 6.5L5 9l4.5-5.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </li>
            ),
          )}

          {status === 'loading' &&
            [0, 1, 2].map((k) => (
              <li key={`sk${k}`} role="presentation" className="mx-3 my-2 h-7 rounded bg-[var(--surface-2)]" />
            ))}

          {/* Empty state does the heavy lifting: paste an unknown ID and use it directly. */}
          {!options.length && status !== 'loading' && (
            <li role="presentation" className="px-3 py-8 text-center">
              <p className="text-xs text-[var(--ink-3)]">No models match “{query}”.</p>
              {query.trim() && (
                <button
                  onClick={() => void addDraft(query.trim())}
                  className="mt-2 rounded-[8px] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                >
                  Use “{query.trim()}” as a model ID
                </button>
              )}
            </li>
          )}
        </ul>

        {/* Footer */}
        <div className="shrink-0 border-t border-[var(--line)] px-3 py-2">
          {adding ? (
            <div className="flex items-center gap-2">
              <input
                ref={addRef}
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    void addDraft();
                  }
                }}
                placeholder="provider/model-id"
                className="mono min-w-0 flex-1 rounded-[6px] bg-[var(--bg)] px-2 py-1 text-[11px] text-[var(--ink)] outline-none ring-1 ring-[var(--line)] focus:ring-[var(--accent)]"
              />
              <button
                onClick={() => void addDraft()}
                className="shrink-0 rounded-[6px] bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-110"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setAdding(false);
                  setAddError('');
                }}
                className="shrink-0 text-[11px] text-[var(--ink-3)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[10px] text-[var(--ink-3)]">
              <span aria-live="polite" className="truncate">
                {catalogNote}
              </span>
              {status === 'error' && (
                <button onClick={retry} className="shrink-0 text-[var(--accent-ink)] hover:underline">
                  Retry
                </button>
              )}
              <button
                onClick={() => {
                  setDraft(query.trim());
                  setAdding(true);
                }}
                className="ml-auto shrink-0 hover:text-[var(--ink)]"
              >
                + Add a model ID manually
              </button>
            </div>
          )}
          {addError && <p className="mt-1 text-[10px] text-[var(--danger)]">{addError}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
