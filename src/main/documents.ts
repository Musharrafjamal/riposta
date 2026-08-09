import { dialog, type BrowserWindow } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { getSettings, saveSettings } from './store';
import type { AppDocument } from '../shared/ipc';

async function extractText(file: string): Promise<string> {
  const ext = path.extname(file).toLowerCase();
  const buf = await fs.readFile(file);
  if (ext === '.pdf') return (await pdfParse(buf)).text;
  if (ext === '.docx') return (await mammoth.extractRawText({ buffer: buf })).value;
  return buf.toString('utf8'); // txt, md, and anything else treated as plain text
}

export async function addDocuments(win: BrowserWindow, isResume: boolean): Promise<AppDocument[]> {
  const properties: Array<'openFile' | 'multiSelections'> = isResume
    ? ['openFile']
    : ['openFile', 'multiSelections'];

  // The overlay is alwaysOnTop('screen-saver'), which renders even a parented
  // dialog behind it. Drop it for the dialog's lifetime so the picker is visible.
  let res;
  win.setAlwaysOnTop(false);
  try {
    res = await dialog.showOpenDialog(win, {
      title: isResume ? 'Select your resume' : 'Select supporting documents',
      properties,
      filters: [{ name: 'Documents', extensions: ['pdf', 'docx', 'txt', 'md'] }],
    });
  } finally {
    win.setAlwaysOnTop(true, 'screen-saver');
  }
  if (res.canceled) return getSettings().documents;

  const docs = [...getSettings().documents];
  // A resume replaces any previous resume; supporting docs accumulate.
  if (isResume) {
    for (let i = docs.length - 1; i >= 0; i--) if (docs[i].isResume) docs.splice(i, 1);
  }
  for (const file of res.filePaths) {
    try {
      const text = (await extractText(file)).trim();
      docs.push({ id: crypto.randomUUID(), name: path.basename(file), text, isResume });
    } catch (err) {
      console.error('[documents] failed to parse', file, err);
    }
  }
  saveSettings({ documents: docs });
  return docs;
}

export function removeDocument(id: string): AppDocument[] {
  const docs = getSettings().documents.filter((d) => d.id !== id);
  saveSettings({ documents: docs });
  return docs;
}
