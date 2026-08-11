import { memo, Fragment, type ReactNode } from 'react';
import { parse, inlineParse, type Inline } from './markdown-parse';

// Blocks render as DIRECT children of the `.md` container (see index.css) — the spacing rule is
// `.md > * + *`, so an extra wrapper here would collapse every gap. Hence the Fragment.
// ponytail: re-parses the whole answer on every streamed delta; that's microseconds for the
// ~2KB answers this overlay produces. If long answers ever jank, memoise per chunk.

function renderInline(nodes: Inline[]): ReactNode {
  return nodes.map((n, i) => {
    switch (n.t) {
      case 'text':
        return <Fragment key={i}>{n.text}</Fragment>;
      case 'code':
        return <code key={i}>{n.text}</code>;
      case 'bold':
        return <strong key={i}>{renderInline(n.children)}</strong>;
      case 'italic':
        return <em key={i}>{renderInline(n.children)}</em>;
    }
  });
}

function Markdown({ text }: { text: string }) {
  return (
    <>
      {parse(text).map((b, i) => {
        switch (b.k) {
          case 'code':
            return (
              <pre key={i}>
                <code>{b.text}</code>
              </pre>
            );
          case 'h':
            return <h3 key={i}>{renderInline(inlineParse(b.text))}</h3>;
          case 'list': {
            const items = b.items.map((it, j) => <li key={j}>{renderInline(inlineParse(it))}</li>);
            return b.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
          }
          case 'p':
            return <p key={i}>{renderInline(inlineParse(b.text))}</p>;
        }
      })}
    </>
  );
}

// `text` is the only prop, so memo already gates on exactly what a useMemo would.
export default memo(Markdown);
