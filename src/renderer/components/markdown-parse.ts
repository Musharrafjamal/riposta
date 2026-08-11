// Minimal markdown parser for STREAMING answers. Pure (no JSX) so it can be checked with
// `node --experimental-strip-types markdown-parse.check.ts`.
//
// The one rule that matters: every marker CLOSES IMPLICITLY at end of text. A CommonMark parser
// renders a half-typed `**bold` as literal asterisks until its closer arrives, which would flash
// the exact characters we're here to remove on every bold run while tokens stream. Here, an
// unclosed **, *, ` or ``` is styled from the first character.
//
// ponytail: no tables, links, blockquotes or nested lists — the system prompt tells the model not
// to emit them. Reach for a real parser only if that stops being true.

export type Block =
  | { k: 'code'; lang?: string; text: string }
  | { k: 'h'; text: string }
  | { k: 'list'; ordered: boolean; items: string[] }
  | { k: 'p'; text: string };

export type Inline =
  | { t: 'text'; text: string }
  | { t: 'code'; text: string }
  | { t: 'bold'; children: Inline[] }
  | { t: 'italic'; children: Inline[] };

export function parse(src: string): Block[] {
  const lines = src.split('\n');
  const out: Block[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushPara = () => {
    if (para.length) out.push({ k: 'p', text: para.join('\n') });
    para = [];
  };
  const flushList = () => {
    if (list) out.push({ k: 'list', ordered: list.ordered, items: list.items });
    list = null;
  };
  const flushAll = () => {
    flushPara();
    flushList();
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const fence = /^\s*```\s*([\w+-]+)?\s*$/.exec(line);
    if (fence) {
      flushAll();
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      // An unterminated fence simply ends at EOF — it renders as a code block right away
      // instead of showing raw ``` while the model is still writing it.
      out.push({ k: 'code', lang: fence[1], text: body.join('\n') });
      continue;
    }

    const h = /^\s{0,3}#{1,6}\s+(.*)$/.exec(line);
    if (h) {
      flushAll();
      out.push({ k: 'h', text: h[1] });
      continue;
    }

    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const ul = /^\s*[-*]\s+(.*)$/.exec(line);
    const bare = /^\s*[-*]\s*$/.test(line); // a bullet the model has only just typed
    if (ol || ul || bare) {
      flushPara();
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push(ol ? ol[1] : ul ? ul[1] : '');
      continue;
    }

    if (!line.trim()) {
      flushAll();
      continue;
    }
    flushList();
    para.push(line);
  }

  flushAll();
  return out;
}

export function inlineParse(text: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  const pushText = () => {
    if (buf) out.push({ t: 'text', text: buf });
    buf = '';
  };

  let i = 0;
  while (i < text.length) {
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      pushText();
      out.push({ t: 'code', text: end === -1 ? text.slice(i + 1) : text.slice(i + 1, end) });
      i = end === -1 ? text.length : end + 1;
      continue;
    }
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      const inner = end === -1 ? text.slice(i + 2) : text.slice(i + 2, end);
      pushText();
      out.push({ t: 'bold', children: inlineParse(inner) });
      i = end === -1 ? text.length : end + 2;
      continue;
    }
    if (text[i] === '*') {
      const end = text.indexOf('*', i + 1);
      const inner = end === -1 ? text.slice(i + 1) : text.slice(i + 1, end);
      pushText();
      out.push({ t: 'italic', children: inlineParse(inner) });
      i = end === -1 ? text.length : end + 1;
      continue;
    }
    buf += text[i++];
  }
  pushText();
  return out;
}
