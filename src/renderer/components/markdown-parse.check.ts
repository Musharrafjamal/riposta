// Runnable check for the streaming markdown parser. No test framework by design:
//   node --experimental-strip-types src/renderer/components/markdown-parse.check.ts
import assert from 'node:assert/strict';
import { parse, inlineParse } from './markdown-parse.ts';

// --- blocks ---
assert.equal(parse('a\n\nb').length, 2, 'blank line splits paragraphs');
assert.equal(parse('- one\n- two')[0].k, 'list');
assert.equal((parse('- one\n- two')[0] as { items: string[] }).items.length, 2, 'bullets merge into one list');
assert.equal(parse('-')[0].k, 'list', 'a half-typed bullet is already a list');
assert.equal((parse('1. a\n2. b')[0] as { ordered: boolean }).ordered, true);
assert.equal(parse('### Hi')[0].k, 'h');
assert.equal(parse('*italic* text')[0].k, 'p', 'a leading *word* is emphasis, not a bullet');

// The whole point: an UNTERMINATED fence is a code block immediately, never raw ``` on screen.
const open = parse('```js\nconst a = 1');
assert.equal(open.length, 1);
assert.equal(open[0].k, 'code');
assert.equal((open[0] as { text: string }).text, 'const a = 1');
const closed = parse('```\na\n```\nb');
assert.equal(closed.length, 2, 'fence closes, prose after it is its own block');
assert.equal(closed[1].k, 'p');

// --- inline: markers close implicitly, so nothing ever renders as literal syntax ---
assert.deepEqual(inlineParse('**bold'), [{ t: 'bold', children: [{ t: 'text', text: 'bold' }] }]);
assert.deepEqual(inlineParse('`co'), [{ t: 'code', text: 'co' }]);
assert.equal(inlineParse('a **b** c').length, 3);
assert.equal((inlineParse('**a `b`**')[0] as { children: unknown[] }).children.length, 2, 'code nests inside bold');

// --- streaming invariant: no prefix of a real answer may throw or leak raw markers ---
const SAMPLE = [
  '### Virtual DOM',
  'The **virtual DOM** is an in-memory tree React *diffs* against the real DOM.',
  '',
  '- Batches updates',
  '- Minimises reflow',
  '',
  '```ts',
  'const el = <div />;',
  '```',
].join('\n');
for (let i = 1; i <= SAMPLE.length; i++) {
  const blocks = parse(SAMPLE.slice(0, i));
  for (const b of blocks) {
    if (b.k === 'p' || b.k === 'h') inlineParse(b.text);
    if (b.k === 'list') b.items.forEach(inlineParse);
  }
}

console.log('markdown-parse: all checks passed');
