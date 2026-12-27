import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import PrintDocument from '../PrintDocument';
import { questionsLabel } from '../../utils/arabicCount';
import { SITE_URL } from '../../seo/pages';

const COUNTS = [10, 20, 30, 40, 50, 60, 80, 100];
const LETTERS = {
  ar4: ['أ ب ج د', ['أ', 'ب', 'ج', 'د']],
  ar5: ['أ ب ج د هـ', ['أ', 'ب', 'ج', 'د', 'هـ']],
  en4: ['A B C D', ['A', 'B', 'C', 'D']],
  en5: ['A B C D E', ['A', 'B', 'C', 'D', 'E']],
};
const WIDTH = 190;
const TOP = 52;
const BOTTOM = 262;

/** ورقة فاضية مرسومة بالمللي. مالهاش علاقة بورقة امتحانات المنصة، ومابتتقريش بالكاميرا */
function Sheet({ count, letters, english }) {
  const columns = count <= 30 ? 2 : count <= 60 ? 3 : 4;
  const rows = Math.ceil(count / columns);
  const rowGap = Math.min(12, (BOTTOM - TOP) / rows);
  const radius = Math.min(3, rowGap * 0.32);
  const step = radius * 2 + 1;
  const columnWidth = WIDTH / columns;
  // العمود في نص مساحته: الرقم لازق في دوايره، وبعيد عن العمود اللي جنبه
  const inset = (columnWidth - (7.8 + (letters.length - 1) * step + radius * 2)) / 2;
  const side = (x) => (english ? x : WIDTH - x);
  const labels = english ? ['Name', 'Class', 'Date'] : ['الاسم', 'المجموعة', 'التاريخ'];

  return (
    <svg viewBox={`0 0 ${WIDTH} 270`} className="block w-full h-auto bg-white" fontFamily="inherit" role="img" aria-label={`ورقة بابل شيت فاضية، ${questionsLabel(count)}`}>
      {[[0, 100, 0], [106, 40, 1], [152, 38, 2]].map(([x, width, i]) => (
        <g key={i} fill="#03243F">
          <text x={side(x)} y="8" fontSize="4.4" direction={english ? 'ltr' : 'rtl'} textAnchor="start">{labels[i]}</text>
          <rect x={english ? x : WIDTH - x - width} y="11" width={width} height="12" rx="1.5" fill="none" stroke="#64748B" strokeWidth="0.3" />
        </g>
      ))}
      <text x={side(0)} y="34" fontSize="4" direction={english ? 'ltr' : 'rtl'} textAnchor="start" fill="#03243F">
        {english ? 'Fill in one circle completely for each question.' : 'املا الدايرة كلها، دايرة واحدة لكل سؤال.'}
      </text>
      <line x1="0" x2={WIDTH} y1="40" y2="40" stroke="#03243F" strokeWidth="0.4" />
      {Array.from({ length: count }, (_, i) => {
        const y = TOP + (i % rows) * rowGap;
        const start = Math.floor(i / rows) * columnWidth + inset;
        return (
          <g key={i}>
            <text x={side(start + 3.5)} y={y + 1.4} fontSize="4" fontWeight="700" textAnchor="middle" fill="#03243F">{i + 1}</text>
            {letters.map((letter, k) => {
              const x = side(start + 7.8 + radius + k * step);
              return (
                <g key={letter}>
                  <circle cx={x} cy={y} r={radius} fill="none" stroke="#64748B" strokeWidth="0.3" />
                  <text x={x} y={y + radius * 0.38} fontSize={radius * 1.1} textAnchor="middle" fill="#7C8CA0">{letter}</text>
                </g>
              );
            })}
          </g>
        );
      })}
      <text x={WIDTH / 2} y="269" fontSize="3" direction="ltr" textAnchor="middle" fill="#64748B">{SITE_URL.replace('https://', '')}</text>
    </svg>
  );
}

export default function BlankSheet() {
  const [count, setCount] = useState(50);
  const [kind, setKind] = useState('ar4');
  const [ready, setReady] = useState(false); // نسخة الطباعة بتتحط في آخر الصفحة، فمكانها المتصفح بس
  useEffect(() => setReady(true), []);
  const sheet = <Sheet count={count} letters={LETTERS[kind][1]} english={kind.startsWith('en')} />;

  return (
    <section className="lp-tool" aria-label="اعمل النموذج">
      <div className="lp-tool-form">
        <label>
          عدد الأسئلة
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {COUNTS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label>
          الاختيارات
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(LETTERS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => window.print()} className="lp-btn lp-btn-blue">
          <Printer className="w-5 h-5" aria-hidden="true" />
          اطبع أو احفظ PDF
        </button>
      </div>
      <div className="lp-tool-sheet">{sheet}</div>
      {ready && <PrintDocument><div className="print-page" style={{ width: `${WIDTH}mm` }}>{sheet}</div></PrintDocument>}
    </section>
  );
}
