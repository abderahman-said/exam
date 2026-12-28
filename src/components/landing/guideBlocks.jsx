import React from 'react';
import { Check, X } from 'lucide-react';

// القطع اللي صفحات الشرح متركّبة منها. الشكل في landing.css تحت «صفحات الشرح»

/** خطوات بالترتيب. الأرقام فقاعات زي ورقة الإجابة، وآخر خطوة متظللة */
export const Steps = ({ items }) => (
  <ol className="lp-steps" role="list" data-count={items.length}>
    {items.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
  </ol>
);

/** نصايح أو شروط. no: الحاجات اللي مش مناسبة */
export function Checks({ items, no }) {
  const Icon = no ? X : Check;
  return (
    <ul className="lp-checks" role="list" data-no={no || undefined}>
      {items.map((text) => <li key={text}><Icon aria-hidden="true" strokeWidth={2.8} /><span>{text}</span></li>)}
    </ul>
  );
}

/** اسم وشرحه جنبه */
export const Rows = ({ items }) => (
  <dl className="lp-rows">
    {items.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
  </dl>
);

export const Note = ({ children }) => <p className="lp-note">{children}</p>;

/** كارتين أو تلاتة جنب بعض، كل واحد بعنوانه. main: الكارت الغامق */
export const Cards = ({ items }) => (
  <div className="lp-picks" data-count={items.length}>
    {items.map(({ title, main, body }) => (
      <section key={title} data-main={main || undefined}><h2>{title}</h2>{body}</section>
    ))}
  </div>
);

export const Out = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
