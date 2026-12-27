import React from 'react';
import { isLtrText, parseMath } from '../utils/mathText';

/** نص فيه معادلات: الاتجاه مظبوط، والكسر بسط فوق مقام، والأس والجذر في مكانهم */
export default function MathText({ children }) {
  return <Parts parts={parseMath(children)} />;
}

/** فقرة نص سؤال: لو السؤال إنجليزي أو معادلة، بتبدأ من الشمال */
export function MathBlock({ as: Tag = 'p', className = '', children }) {
  const ltr = isLtrText(children);
  return <Tag dir={ltr ? 'ltr' : undefined} className={`${className} ${ltr ? 'text-left' : ''}`}><MathText>{children}</MathText></Tag>;
}

/** الاختيارات بتمشي مع اتجاه السؤال، إلا لو فيها كلام عربي */
export const optionsDir = (question, options) => (
  isLtrText(question) && !Object.values(options || {}).some((o) => /[\u0621-\u064A]{2}/.test(String(o ?? ''))) ? 'ltr' : undefined
);

function Parts({ parts }) {
  return parts.map((part, i) => <Part key={i} part={part} />);
}

function Side({ side, className }) {
  return <span dir={side.rtl ? 'rtl' : 'ltr'} className={className}><Parts parts={side.parts} /></span>;
}

function Part({ part }) {
  switch (part.type) {
    case 'ltr':
      return <bdi dir="ltr"><Parts parts={part.parts} /></bdi>;
    case 'fraction':
      return (
        <span role="math" aria-label={part.source} className="inline-flex flex-col items-center align-middle mx-1 text-[0.95em] leading-tight whitespace-nowrap">
          <Side side={part.top} className="px-1 pb-0.5" />
          <Side side={part.bottom} className="px-1 pt-0.5 border-t-[1.5px] border-current self-stretch text-center" />
        </span>
      );
    case 'power':
      return <sup className="text-[0.75em] leading-none"><Side side={part.value} /></sup>;
    case 'root':
      return (
        <span dir="ltr" role="math" aria-label={part.source} className="whitespace-nowrap">
          √<Side side={part.value} className="border-t border-current px-0.5" />
        </span>
      );
    case 'box':
      return <span role="img" aria-label="خانة فاضية" className="inline-block w-[1.3em] h-[1.3em] mx-1 align-middle rounded border-[1.5px] border-current" />;
    default:
      return part.value;
  }
}
