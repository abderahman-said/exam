import React from 'react';

const LETTERS = ['أ', 'ب', 'ج', 'د'];

// ورقة طالب واحدة بنمشي معاها من أول الصفحة: 7 صح من 8
export const KEY = [0, 1, 2, 3, 1, 0, 2, 3];
const STUDENT = [0, 1, 2, 3, 2, 0, 2, 3];
export const SCORE = STUDENT.filter((a, i) => a === KEY[i]).length;

/** الورقة اللي بتتحرك: كل طبقة (حل الطالب، التصحيح، الختم) فوق اللي قبلها وبتظهر لوحدها */
export function LeadPaper() {
  return (
    <div className="paper">
      <div className="paper-head">
        <span className="font-bold">فيزياء، الوحدة الثالثة</span>
        <span className="paper-name">الاسم: عمر خالد</span>
      </div>
      <div className="paper-rows">
        {KEY.map((right, i) => (
          <div key={i} className="paper-row">
            <span className="paper-num">{i + 1}</span>
            {LETTERS.map((letter, o) => {
              const picked = STUDENT[i] === o;
              const isRight = right === o;
              return (
                <span key={letter} className="paper-bubble">
                  {letter}
                  {picked && <i className="mark mark-ink ans">{letter}</i>}
                  {picked && <i className={`mark verdict ${isRight ? 'mark-right' : 'mark-wrong'}`}>{letter}</i>}
                  {!picked && isRight && <i className="mark mark-missed verdict">{letter}</i>}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <span className="paper-stamp stamp">{SCORE}<small>من {KEY.length}</small></span>
    </div>
  );
}

const dot = (row, col, r = 8.5) => `M${142 - col * 33 - r} ${74 + row * 25}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
const ROWS = KEY.map((_, i) => i);
const EMPTY = ROWS.map((r) => LETTERS.map((_, c) => dot(r, c)).join('')).join('');
const NUMBERS = ROWS.map((r) => `M172 ${74 + r * 25}h8`).join('');

/** ورقة طالب من باقي الكومة. wrong هي أرقام الأسئلة الغلط، والدرجة بتتحسب منها. طبقة التصحيح والختم بيتحركوا لوحدهم */
export function PlainPaper({ wrong = [], stampSide = 'left' }) {
  const picked = (r) => (wrong.includes(r) ? (KEY[r] + 1) % 4 : KEY[r]);
  const right = ROWS.filter((r) => !wrong.includes(r));
  return (
    <div className="plain-paper">
      <svg viewBox="0 0 200 272">
        <path d="M66 22h68M80 36h40" stroke="#03243F" strokeWidth="5" strokeLinecap="round" />
        <path d="M18 54h164" stroke="#D9E2DF" strokeWidth="1.5" />
        <path d={NUMBERS} stroke="#7C94A9" strokeWidth="2.5" strokeLinecap="round" />
        <path d={EMPTY} fill="#fff" stroke="#B4C4D2" strokeWidth="1.5" />
        <path d={ROWS.map((r) => dot(r, picked(r))).join('')} fill="#03243F" />
      </svg>
      <svg viewBox="0 0 200 272" className="graded">
        <path d={right.map((r) => dot(r, KEY[r], 9.25)).join('')} fill="#027F5E" />
        <path d={wrong.map((r) => dot(r, picked(r))).join('')} fill="#fff" stroke="#C8372D" strokeWidth="2.5" />
        <path d={wrong.map((r) => dot(r, KEY[r])).join('')} fill="#fff" stroke="#027F5E" strokeWidth="2" strokeDasharray="3 3" />
      </svg>
      <span className={`paper-stamp fan-stamp fan-stamp-${stampSide}`}>{right.length}<small>من {KEY.length}</small></span>
    </div>
  );
}
