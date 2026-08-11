import { getSettings } from './store';

// Deepgram Nova-3 keyterm prompting: boosts recognition of domain jargon, which is exactly what
// gets mangled in a technical interview.
//
// HARD CAP IS SAFETY-CRITICAL: exceeding Deepgram's 500-token keyterm budget errors the socket at
// connect, and there is no retry — the user would get ZERO transcription for the whole session.
// A pasted job description is precisely the input that blows the budget, so cap aggressively.
const MAX_TERMS = 40;
const MAX_WORDS_PER_TERM = 4;

// Words that look like jargon but aren't worth a slot.
const STOP = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'our', 'we', 'are', 'will', 'have', 'has', 'this',
  'that', 'from', 'about', 'into', 'their', 'they', 'work', 'working', 'team', 'teams', 'role',
  'experience', 'years', 'year', 'strong', 'good', 'great', 'ability', 'skills', 'plus', 'must',
  'should', 'would', 'like', 'able', 'across', 'within', 'using', 'used', 'new', 'other',
]);

/** Terms that look like technology names: CamelCase, dotted, hyphenated, ALLCAPS, or with digits. */
function looksTechnical(w: string): boolean {
  if (w.length < 2 || w.length > 30) return false;
  if (STOP.has(w.toLowerCase())) return false;
  if (/^[A-Z]{2,}$/.test(w)) return true; // API, SQL, AWS
  if (/[A-Za-z][A-Z]/.test(w)) return true; // TypeScript, PostgreSQL
  if (/[./+#-]/.test(w) && /[A-Za-z]/.test(w)) return true; // Node.js, CI/CD, C++
  if (/\d/.test(w) && /[A-Za-z]/.test(w)) return true; // S3, HTTP2
  return false;
}

export function buildKeyterms(): string[] {
  const s = getSettings();
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string) => {
    const t = raw.trim().replace(/[,;.]+$/, '');
    if (!t) return;
    if (t.split(/\s+/).length > MAX_WORDS_PER_TERM) return;
    const k = t.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    if (out.length < MAX_TERMS) out.push(t);
  };

  // Highest value first — the cap truncates the tail, so order matters.
  s.keyterms
    .split(/[,\n]/)
    .forEach(add); // user-supplied "Boost these words"
  if (s.company.trim()) add(s.company);
  if (s.role.trim()) s.role.split(/\s+/).filter(looksTechnical).forEach(add);
  for (const w of s.jobDescription.split(/[\s,;:()[\]"']+/)) {
    if (out.length >= MAX_TERMS) break;
    if (looksTechnical(w)) add(w);
  }
  return out;
}
