import { getSettings } from './store';

const SYSTEM_BASE = `You are an expert interview co-pilot for a live job interview. You receive the interviewer's spoken question (as transcribed text) and produce the candidate's ideal answer, written to be read aloud.

Rules:
- Answer in the first person, as the candidate.
- Lead with a direct answer, then 2–4 crisp supporting points. Use short bullets for lists; keep it tight and confident.
- Ground every claim in the candidate's resume and documents provided. Never fabricate experience, employers, or numbers that aren't supported.
- For coding/technical questions, give a correct, complete solution with a short explanation; include code when appropriate.
- Reply in the same language the question is asked in.
- Do not preface with "As the candidate" or restate the question — just give the answer.`;

/** Short, static instruction rules — passed as the top-level system prompt. */
export function baseSystem(): string {
  return SYSTEM_BASE;
}

/**
 * The large, static grounding block (resume + documents + extra instructions).
 * Sent as a cacheable user content part so Anthropic prompt-caching can bill it
 * at ~10% on repeat calls. Returns '' when there's nothing to ground on.
 */
export function buildContext(): string {
  const s = getSettings();
  const resume = s.documents
    .filter((d) => d.isResume)
    .map((d) => d.text)
    .join('\n\n');
  const docs = s.documents.filter((d) => !d.isResume);

  const parts: string[] = [];
  if (s.role.trim()) parts.push(`## Role the candidate is interviewing for\n${s.role.trim()}`);
  if (s.company.trim()) parts.push(`## Company\n${s.company.trim()}`);
  if (s.jobDescription.trim()) parts.push(`## Job description\n${s.jobDescription.trim()}`);
  if (resume) parts.push(`## Candidate resume\n${resume}`);
  if (docs.length) {
    parts.push(`## Supporting documents\n${docs.map((d) => `### ${d.name}\n${d.text}`).join('\n\n')}`);
  }
  if (s.instructions.trim()) parts.push(`## Extra instructions from the candidate\n${s.instructions.trim()}`);
  return parts.join('\n\n');
}
