import React, { useState } from 'react';
import { Check } from 'lucide-react';

const FULL = 20;
// [الاسم، الدرجة، جاوب سؤال 7 صح]
const STUDENTS = [
  ['ملك سامي', 19, true],
  ['عمر خالد', 17, false],
  ['يوسف عادل', 14, false],
  ['جنى محمود', 12, true],
  ['زياد حسن', 9, false],
];

/** صفحة النتايج: زرار «ادّي الدرجة للكل» شغال فعلاً على الأرقام اللي قدامك */
export default function ResultsDemo() {
  const [given, setGiven] = useState(false);
  const rows = STUDENTS.map(([name, score, right]) => ({ name, changed: given && !right, score: score + (given && !right ? 1 : 0) }));
  const average = rows.reduce((sum, r) => sum + r.score, 0) / rows.length;
  const passed = rows.filter((r) => r.score >= FULL / 2).length;

  return (
    <div className="mock w-full max-w-2xl overflow-hidden">
      <dl className="grid grid-cols-3 divide-x divide-x-reverse divide-rule border-b border-rule">
        {[['سلّموا', rows.length], ['متوسط الدرجات', average.toFixed(1)], ['نجحوا', `${passed} من ${rows.length}`]].map(([label, value]) => (
          <div key={label} className="px-3 sm:px-5 py-4">
            <dt className="text-xs text-ink-600">{label}</dt>
            <dd className="mt-1 font-bold text-lg sm:text-xl tabular">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid sm:grid-cols-[1fr_minmax(0,15rem)]">
        <ul className="px-4 sm:px-5 py-2">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-3 h-11 text-sm border-b border-rule last:border-0">
              <span className="flex-1">{r.name}</span>
              {r.changed && <span className="chip-grade animate-pop">+1</span>}
              <span className="tabular text-ink-700"><strong className="text-ink">{r.score}</strong> من {FULL}</span>
            </li>
          ))}
        </ul>
        <div className="p-4 sm:p-5 bg-warn-50 border-t sm:border-t-0 sm:border-r border-rule">
          <p className="font-bold text-sm">سؤال 7</p>
          <p className="mt-1 text-sm text-ink-700">أكتر سؤال الطلبة غلطوا فيه: 3 من 5.</p>
          {given ? (
            <div className="mt-4" role="status">
              <p className="flex items-center gap-2 text-sm font-semibold text-grade-700"><Check className="w-4 h-4" strokeWidth={3} /> المجاميع اتحسبت من جديد</p>
              <button type="button" onClick={() => setGiven(false)} className="btn-ghost btn-sm mt-2 -mr-3">جرّب تاني</button>
            </div>
          ) : (
            <button type="button" onClick={() => setGiven(true)} className="btn-ink btn-sm mt-4 w-full">ادّي الدرجة للكل</button>
          )}
        </div>
      </div>
    </div>
  );
}
