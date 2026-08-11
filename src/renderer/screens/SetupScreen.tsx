import { useState } from 'react';
import { bridge } from '../lib/bridge';
import type { Settings as AppSettings } from '../../shared/ipc';
import { PROVIDER_MODELS } from '../../shared/models';
import Select from '../components/Select';
import ShortcutEditor from '../components/ShortcutEditor';
import ModelPicker from '../components/ModelPicker';
import { LANGUAGE_GROUPS } from '../components/Settings';
import { usePricing, fmtPrice } from '../lib/pricing';

const inputCls =
  'w-full rounded-[8px] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none ring-1 ring-[var(--line)] transition focus:ring-[var(--accent)] placeholder:text-[var(--ink-3)]';
const labelCls = 'mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-[var(--ink-3)]';

export default function SetupScreen({
  settings,
  onChange,
  onStart,
  onOpenSettings,
  onAddCustomModel,
  onRemoveCustomModel,
}: {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onAddCustomModel: (id: string) => Promise<void>;
  onRemoveCustomModel: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const pricing = usePricing(settings.provider);

  const resume = settings.documents.find((d) => d.isResume);
  const docs = settings.documents.filter((d) => !d.isResume);
  const modelLabel = PROVIDER_MODELS[settings.provider].find((m) => m.id === settings.model)?.label ?? settings.model;
  const modelPrice = fmtPrice(pricing[settings.model]);

  async function upload(isResume: boolean) {
    setBusy(true);
    try {
      onChange({ documents: await bridge.addDocuments(isResume) });
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    onChange({ documents: await bridge.removeDocument(id) });
  }

  return (
    <div className="flex h-full flex-col">
      <header className="drag px-4 py-3">
        {/* The only brand surface in the app. Setup screen only — the session
            overlay stays a pure HUD. */}
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 8l4 4-4 4" stroke="var(--ink-3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
              <path d="M12 6l7 6-7 6" stroke="var(--brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[11px] font-semibold tracking-[0.14em] text-[var(--ink)]">RIPOSTA</span>
          </span>
          <div className="no-drag ml-auto flex items-center gap-3">
            <button onClick={onOpenSettings} title="Settings" className="text-[var(--ink-3)] hover:text-[var(--ink)]">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.2.61.76 1.03 1.4 1.05H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </svg>
            </button>
            <button onClick={() => bridge.quit()} title="Quit" className="text-[var(--ink-3)] hover:text-[var(--danger)]">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
        <div className="mt-2.5">
          <div className="text-sm font-semibold text-[var(--ink)]">New interview session</div>
          <div className="text-[11px] text-[var(--ink-3)]">Set the context, then start listening.</div>
        </div>
      </header>

      <div className="no-drag flex-1 space-y-4 overflow-auto px-4 pb-4">
        <div>
          <label className={labelCls}>
            Role / position <span className="text-[var(--accent)]">*</span>
          </label>
          <input
            className={inputCls}
            value={settings.role}
            onChange={(e) => onChange({ role: e.target.value })}
            placeholder="e.g. Senior Backend Engineer"
          />
        </div>

        <div>
          <label className={labelCls}>Company</label>
          <input
            className={inputCls}
            value={settings.company}
            onChange={(e) => onChange({ company: e.target.value })}
            placeholder="e.g. Acme"
          />
        </div>

        <div>
          <label className={labelCls}>Job description</label>
          <textarea
            rows={4}
            className={`${inputCls} resize-none`}
            value={settings.jobDescription}
            onChange={(e) => onChange({ jobDescription: e.target.value })}
            placeholder="Paste the job description so answers target it…"
          />
        </div>

        <div>
          <label className={labelCls}>
            Resume
            {resume && <span className="ml-1 normal-case text-[var(--ok)]">· saved</span>}
          </label>
          {resume ? (
            <>
              <div className="flex items-center gap-2 rounded-[8px] bg-[var(--surface)] px-3 py-2 text-sm ring-1 ring-[var(--line)]">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[var(--ok)]">
                  <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="truncate text-[var(--ink-2)]">{resume.name}</span>
                <span className="shrink-0 text-[11px] text-[var(--ink-3)]">{resume.text.length} chars</span>
                <button
                  onClick={() => upload(true)}
                  disabled={busy}
                  className="ml-auto shrink-0 rounded-[6px] bg-[var(--surface-2)] px-2 py-1 text-[11px] text-[var(--ink-2)] transition hover:text-[var(--ink)] disabled:opacity-50"
                >
                  {busy ? 'Opening…' : 'Replace with latest'}
                </button>
                <button onClick={() => remove(resume.id)} title="Remove resume" className="shrink-0 text-[var(--ink-3)] hover:text-[var(--danger)]">
                  ✕
                </button>
              </div>
              <p className="mt-1 text-[10px] text-[var(--ink-3)]">Reused across every session — upload again to update it.</p>
            </>
          ) : (
            <button
              onClick={() => upload(true)}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-[8px] border border-dashed border-[var(--line-2)] bg-[var(--surface)] px-3 py-4 text-sm text-[var(--ink-3)] transition hover:text-[var(--ink-2)] disabled:opacity-50"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M12 16V4m0 0L8 8m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {busy ? 'Opening…' : 'Upload resume (PDF, DOCX, TXT)'}
            </button>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center">
            <label className="text-[11px] font-medium uppercase tracking-wide text-[var(--ink-3)]">Documents</label>
            <button onClick={() => upload(false)} disabled={busy} className="ml-auto text-[11px] text-[var(--ink-3)] hover:text-[var(--ink)]">
              + Add
            </button>
          </div>
          {docs.length === 0 ? (
            <p className="text-xs text-[var(--ink-3)]">Optional — add a job description, notes, or a portfolio.</p>
          ) : (
            <ul className="space-y-1">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-2 rounded-[8px] bg-[var(--surface)] px-3 py-1.5 text-xs ring-1 ring-[var(--line)]">
                  <span className="truncate text-[var(--ink-2)]">{d.name}</span>
                  <span className="shrink-0 text-[var(--ink-3)]">{d.text.length}</span>
                  <button onClick={() => remove(d.id)} className="ml-auto shrink-0 text-[var(--ink-3)] hover:text-[var(--danger)]">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Advanced */}
        <div className="rounded-[10px] ring-1 ring-[var(--line)]">
          <button onClick={() => setAdvanced((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2.5 text-[11px] font-medium uppercase tracking-wide text-[var(--ink-3)]">
            <svg width="12" height="12" viewBox="0 0 12 12" className={`transition ${advanced ? 'rotate-90' : ''}`}>
              <path d="M4.5 2.5L8 6l-3.5 3.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Advanced
            <span className="ml-auto truncate normal-case text-[var(--ink-3)]">
              {modelLabel}
              {modelPrice && <span className="mono ml-1.5 text-[var(--ink-3)]">{modelPrice}</span>}
            </span>
          </button>
          {advanced && (
            <div className="space-y-4 border-t border-[var(--line)] p-3">
              <ModelPicker
                settings={settings}
                onChange={onChange}
                onAddCustomModel={onAddCustomModel}
                onRemoveCustomModel={onRemoveCustomModel}
              />
              <div>
                <label className={labelCls}>Language</label>
                <Select value={settings.language} onChange={(v) => onChange({ language: v })} groups={LANGUAGE_GROUPS} />
              </div>
              <div>
                <label className={labelCls}>Extra instructions / system prompt</label>
                <textarea
                  rows={3}
                  className={`${inputCls} resize-none`}
                  value={settings.instructions}
                  onChange={(e) => onChange({ instructions: e.target.value })}
                  placeholder="e.g. Emphasize system design; keep answers under 30 seconds."
                />
              </div>
              <div className="flex gap-5 text-xs text-[var(--ink-2)]">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={settings.micEnabled} onChange={(e) => onChange({ micEnabled: e.target.checked })} />
                  Capture my mic
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={settings.showStats} onChange={(e) => onChange({ showStats: e.target.checked })} />
                  Latency HUD
                </label>
              </div>
              <div className="border-t border-[var(--line)] pt-3 text-xs">
                <ShortcutEditor settings={settings} onChange={onChange} />
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="no-drag border-t border-[var(--line)] p-3">
        <button
          onClick={onStart}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--accent)] py-2.5 text-sm font-semibold text-white transition hover:brightness-110 active:scale-[.99]"
        >
          Start session
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {!resume && <p className="mt-2 text-center text-[10px] text-[var(--ink-3)]">Tip: add your resume so answers are grounded in your experience.</p>}
      </footer>
    </div>
  );
}
