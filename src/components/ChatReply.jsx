import React, { memo } from 'react';
import MathText from './MathText';
import { toBlocks, toInline } from '../utils/chatText';

/** رد الذكاء الاصطناعي زي ما يتقري في كراسة: عناوين ونقط وخطوات وجداول، والمعادلات في شكلها */
const ChatReply = memo(function ChatReply({ text }) {
  return <div className="space-y-2">{toBlocks(text).map((block, i) => <Block key={i} block={block} />)}</div>;
});
export default ChatReply;

function Block({ block }) {
  switch (block.type) {
    case 'heading':
      return <h3 className="pt-1 font-bold text-base text-ink"><MathText>{block.text}</MathText></h3>;
    case 'bullet':
      return (
        <p className={`flex gap-2 ${block.nested ? 'pr-5' : ''}`}>
          <span aria-hidden="true">•</span><span className="min-w-0"><Inline text={block.text} /></span>
        </p>
      );
    case 'step':
      return (
        <p className="flex gap-2">
          <span className="font-bold tabular shrink-0">{block.number}.</span><span className="min-w-0"><Inline text={block.text} /></span>
        </p>
      );
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm border border-rule">
            <thead><tr>{block.head.map((cell, i) => <th key={i} className="p-2 border border-rule bg-paper font-bold"><Inline text={cell} /></th>)}</tr></thead>
            <tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i} className="p-2 border border-rule align-top"><Inline text={cell} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'code':
      return <pre dir="ltr" className="p-3 rounded-lg bg-paper border border-rule overflow-x-auto text-left text-xs">{block.text}</pre>;
    case 'rule':
      return <hr className="border-rule" />;
    default:
      return <p><Inline text={block.text} /></p>;
  }
}

function Inline({ text }) {
  return toInline(text).map((part, i) => {
    if (part.type === 'bold') return <strong key={i} className="font-bold"><MathText>{part.text}</MathText></strong>;
    if (part.type === 'code') return <code key={i} dir="ltr" className="px-1 rounded bg-paper border border-rule">{part.text}</code>;
    return <MathText key={i}>{part.text}</MathText>;
  });
}
