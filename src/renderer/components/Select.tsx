import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption {
  value: string;
  label: string;
  meta?: string; // e.g. price, shown right-aligned and muted
}
export interface SelectGroup {
  label?: string;
  options: SelectOption[];
}

interface Pos {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
}

// Dark, portal-rendered dropdown. Rendered to document.body with position:fixed
// so it escapes the overlay's overflow-hidden/rounded container (native <select>
// pops an unstyled OS list; this replaces it).
export default function Select({
  value,
  onChange,
  groups,
  placeholder = 'Select…',
}: {
  value: string;
  onChange: (v: string) => void;
  groups: SelectGroup[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Mirror of `active` so the key handler can read it without re-subscribing.
  const activeRef = useRef(0);
  activeRef.current = active;

  const flat = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const current = flat.find((o) => o.value === value);

  const place = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 4;
    const below = window.innerHeight - r.bottom;
    const above = r.top;
    // Prefer opening downward; flip up only when down is cramped and up is roomier.
    const openUp = below < 240 && above > below;
    const space = openUp ? above : below;
    setPos({
      left: r.left,
      width: r.width,
      top: openUp ? undefined : r.bottom + gap,
      bottom: openUp ? window.innerHeight - r.top + gap : undefined,
      // Floor it: an unclamped value can reach 0 near a viewport edge, which
      // collapses the popover to nothing (looks identical to "not opening").
      maxHeight: Math.max(120, Math.min(280, space - 12)),
    });
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, flat.findIndex((o) => o.value === value)));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((i) => Math.min(flat.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const opt = flat[activeRef.current];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
        }
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (!(t instanceof Element) || !t.closest('[data-select-pop]')) setOpen(false);
    };
    // The popover is position:fixed and placed once, so a scroll that MOVES THE TRIGGER
    // would strand it. This is a capture listener (capture runs down from window even
    // though scroll doesn't bubble), so it also sees scrolls we must ignore: the
    // popover's own list, and the answer pane, which App scrolls on every streaming
    // token while Settings is mounted beside it. Only close when the scrolled element
    // actually contains the trigger. (`window` isn't a Node → resize still closes.)
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && !e.target.contains(triggerRef.current)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, flat, value, onChange]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="no-drag flex w-full items-center gap-2 rounded-[8px] bg-[var(--surface)] px-2.5 py-2 text-left text-[var(--ink)] outline-none ring-1 ring-[var(--line)] transition focus:ring-[var(--accent)]"
      >
        <span className={`flex-1 truncate ${current ? '' : 'text-[var(--ink-3)]'}`}>
          {current?.label ?? placeholder}
        </span>
        <svg width="12" height="12" viewBox="0 0 12 12" className={`text-[var(--ink-3)] transition ${open ? 'rotate-180' : ''}`}>
          <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            data-select-pop
            // z-[100] (layer scale in index.css): the portal mounts on document.body and
            // competes in the ROOT stacking context, so it must outrank every panel —
            // e.g. the opaque Settings panel at z-[50], which otherwise hides it entirely.
            className="animate-pop no-drag fixed z-[100] overflow-auto rounded-[10px] bg-[var(--surface)] p-1 shadow-2xl ring-1 ring-[var(--line-2)]"
            style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxHeight }}
          >
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.label && (
                  <div className="sticky top-0 bg-[var(--surface)] px-2 pb-1 pt-1.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                    {g.label}
                  </div>
                )}
                {g.options.map((o) => {
                  const idx = flat.indexOf(o);
                  const selected = o.value === value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => {
                        onChange(o.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs transition ${
                        idx === active ? 'bg-[var(--surface-2)]' : ''
                      } ${selected ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-2)]'}`}
                    >
                      <span className="flex-1 truncate">{o.label}</span>
                      {o.meta && <span className="mono shrink-0 text-[10px] text-[var(--ink-3)]">{o.meta}</span>}
                      {selected ? (
                        <svg width="12" height="12" viewBox="0 0 12 12" className="shrink-0 text-[var(--accent)]">
                          <path d="M2.5 6.5L5 9l4.5-5.5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <span className="w-3 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
