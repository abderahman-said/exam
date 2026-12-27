import React, { useEffect, useRef, useState } from 'react';

const LETTERS = ['أ', 'ب', 'ج', 'د'];
const QUESTIONS = [
  ['وحدة قياس القوة هي', 'ب'],
  ['من الكميات المتجهة', 'د'],
  ['ميل منحنى السرعة والزمن', 'أ'],
  ['القصور الذاتي بيعتمد على', 'ج'],
];
// مكان كل سؤال في كل نموذج
const PLACES = [[0, 1, 2, 3], [3, 0, 2, 1], [2, 3, 1, 0], [1, 2, 3, 0]];

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** نفس الأسئلة بأربع ترتيبات. أول ما يظهر بيقلب لنموذج ب مرة واحدة علشان الفكرة توصل */
export default function ModelsDemo() {
  const [model, setModel] = useState(0);
  const card = useRef(null);
  const touched = useRef(false);

  useEffect(() => {
    if (reducedMotion()) return undefined;
    let timer;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      timer = setTimeout(() => { if (!touched.current) setModel(1); }, 700);
    }, { threshold: 0.7 });
    io.observe(card.current);
    return () => { io.disconnect(); clearTimeout(timer); };
  }, []);

  const places = PLACES[model];
  const key = QUESTIONS.map((_, place) => QUESTIONS[places.indexOf(place)][1]);

  return (
    <div ref={card} className="mock w-full max-w-lg">
      <div className="flex items-center justify-between gap-3 p-4 sm:px-5">
        <p className="font-bold text-sm sm:text-base">فيزياء، الوحدة الثالثة</p>
        <div className="segmented" role="group" aria-label="نموذج الامتحان">
          {LETTERS.map((l, i) => (
            <button key={l} type="button" aria-pressed={i === model} aria-label={`نموذج ${l}`} onClick={() => { touched.current = true; setModel(i); }}>{l}</button>
          ))}
        </div>
      </div>
      <ul className="shuffle border-y border-rule">
        {QUESTIONS.map(([text, answer], q) => (
          <li key={text} style={{ transform: `translateY(${places[q] * 100}%)` }}>
            <span className="tabular font-bold w-5">{places[q] + 1}</span>
            <span className="flex-1 min-w-0 truncate">{text}</span>
            <span className="bubble bubble-right w-7 h-7 text-xs">{answer}</span>
          </li>
        ))}
      </ul>
      <p className="p-4 sm:px-5 text-sm text-ink-700" aria-live="polite">
        مفتاح نموذج {LETTERS[model]}: <strong className="tracking-[0.25em]">{key.join(' ')}</strong>
      </p>
    </div>
  );
}
