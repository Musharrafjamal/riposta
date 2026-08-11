import { useState } from 'react';
import { bridge } from '../lib/bridge';
import type { Settings as SettingsType } from '../../shared/ipc';
import Select, { type SelectGroup } from './Select';
import ShortcutEditor from './ShortcutEditor';
import ModelPicker from './ModelPicker';

const LANGUAGES: [string, string][] = [
  ['en', 'English'],
  ['es', 'Spanish'],
  ['fr', 'French'],
  ['de', 'German'],
  ['hi', 'Hindi'],
  ['pt', 'Portuguese'],
  ['zh', 'Chinese'],
  ['ja', 'Japanese'],
  ['ar', 'Arabic'],
  ['ru', 'Russian'],
];

export const LANGUAGE_GROUPS: SelectGroup[] = [{ options: LANGUAGES.map(([value, label]) => ({ value, label })) }];

const label = 'mb-1 block font-medium text-[var(--ink-3)]';
const chip = 'flex items-center gap-2 rounded-[8px] bg-[var(--surface)] px-2.5 py-1.5 ring-1 ring-[var(--line)]';
const btn = 'rounded-[8px] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--ink-2)] ring-1 ring-[var(--line)] transition hover:text-[var(--ink)] disabled:opacity-50';

export default function Settings({
  settings,
  onChange,
  onClose,
  onAddCustomModel,
  onRemoveCustomModel,
}: {
  settings: SettingsType;
  onChange: (patch: Partial<SettingsType>) => void;
  onClose: () => void;
  onAddCustomModel: (id: string) => Promise<void>;
  onRemoveCustomModel: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);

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

  const resume = settings.documents.find((d) => d.isResume);
  const docs = settings.documents.filter((d) => !d.isResume);

  return (
    // Panel layer = 50. Must stay below the Select portal (z-100) or dropdowns
    // opened from this panel are painted behind its opaque background.
    <div className="no-drag absolute inset-0 z-[50] flex flex-col bg-[var(--bg)]">
      <header className="drag flex items-center border-b border-[var(--line)] px-3 py-2">
        <span className="text-xs font-semibold text-[var(--ink)]">Settings</span>
        <button onClick={onClose} className="no-drag ml-auto text-xs text-[var(--ink-3)] hover:text-[var(--ink)]">
          Done
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-auto p-3 text-xs text-[var(--ink-2)]">
        <ModelPicker
          settings={settings}
          onChange={onChange}
          onAddCustomModel={onAddCustomModel}
          onRemoveCustomModel={onRemoveCustomModel}
        />

        <div>
          <label className={label}>Resume</label>
          {resume ? (
            <div className={chip}>
              <span className="truncate">{resume.name}</span>
              <span className="shrink-0 text-[var(--ink-3)]">{resume.text.length} chars</span>
              <button onClick={() => remove(resume.id)} className="ml-auto shrink-0 text-[var(--danger)] hover:opacity-80">
                Remove
              </button>
            </div>
          ) : (
            <button disabled={busy} onClick={() => upload(true)} className={btn}>
              Upload resume…
            </button>
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center">
            <label className="font-medium text-[var(--ink-3)]">Documents</label>
            <button disabled={busy} onClick={() => upload(false)} className="ml-auto text-[var(--ink-3)] hover:text-[var(--ink)]">
              + Add
            </button>
          </div>
          {docs.length === 0 ? (
            <p className="text-[var(--ink-3)]">No documents. Add a job description or notes.</p>
          ) : (
            <ul className="space-y-1">
              {docs.map((d) => (
                <li key={d.id} className={`${chip} text-xs`}>
                  <span className="truncate">{d.name}</span>
                  <span className="shrink-0 text-[var(--ink-3)]">{d.text.length}</span>
                  <button onClick={() => remove(d.id)} className="ml-auto shrink-0 text-[var(--ink-3)] hover:text-[var(--danger)]">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label className={label}>Extra instructions</label>
          <textarea
            value={settings.instructions}
            onChange={(e) => onChange({ instructions: e.target.value })}
            rows={3}
            placeholder="e.g. Emphasize system design and my payments experience."
            className="w-full resize-none rounded-[8px] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--ink)] outline-none ring-1 ring-[var(--line)] transition focus:ring-[var(--accent)] placeholder:text-[var(--ink-3)]"
          />
        </div>

        <div>
          <label className={label}>
            Boost these words <span className="text-[var(--ink-3)]">· helps speech recognition</span>
          </label>
          <textarea
            value={settings.keyterms}
            onChange={(e) => onChange({ keyterms: e.target.value })}
            rows={2}
            placeholder="Kubernetes, GraphQL, Kafka, interviewer's name…"
            className="w-full resize-none rounded-[8px] bg-[var(--surface)] px-2.5 py-1.5 text-[var(--ink)] outline-none ring-1 ring-[var(--line)] transition focus:ring-[var(--accent)] placeholder:text-[var(--ink-3)]"
          />
          <p className="mt-1 text-[10px] text-[var(--ink-3)]">
            Technical terms from your role and job description are added automatically.
          </p>
        </div>

        <div className="flex items-end gap-4">
          <div className="flex-1">
            <label className={label}>Language</label>
            <Select value={settings.language} onChange={(v) => onChange({ language: v })} groups={LANGUAGE_GROUPS} />
          </div>
          <label className="flex items-center gap-2 pb-1.5">
            <input type="checkbox" checked={settings.micEnabled} onChange={(e) => onChange({ micEnabled: e.target.checked })} />
            <span>Capture my mic too</span>
          </label>
        </div>

        <label className="flex items-center gap-2">
          <input type="checkbox" checked={settings.showStats} onChange={(e) => onChange({ showStats: e.target.checked })} />
          <span>Show latency / token HUD</span>
        </label>

        <div className="border-t border-[var(--line)] pt-3">
          <ShortcutEditor settings={settings} onChange={onChange} />
        </div>

        <p className="text-[10px] text-[var(--ink-3)]">Language change applies on the next listen session.</p>
      </div>
    </div>
  );
}
