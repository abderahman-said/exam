import React, { useEffect, useState } from 'react';
import { examsAPI } from '../services/api';
import { answersLabel, papersLabel } from '../utils/arabicCount';

const TYPES = { MCQ: 'اختياري', FILL_BLANK: 'أكمل', ESSAY: 'مقالي' };
const MIN_ANSWERS = 30; // أقل من كده النسبة بتتهز مع كل إجابة
const percent = ({ answers, changed }) => `${Math.floor((1 - changed / answers) * 1000) / 10}%`;

/** دقة تصحيح ورق المدرس نفسه، من الدرجات اللي غيّرها. مابيظهرش قبل أول ورقة */
export default function PaperAccuracy({ refresh }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let current = true;
    examsAPI.getPaperAccuracy().then((res) => { if (current) setData(res.data); }).catch(() => {}); // رقم مساعد: الصفحة بتشتغل من غيره
    return () => { current = false; };
  }, [refresh]);

  if (!data || data.answers === 0) return null;
  const enough = data.answers >= MIN_ANSWERS;
  return (
    <section className="sheet sheet-pad space-y-2" aria-labelledby="accuracy-title">
      <h2 id="accuracy-title" className="text-base font-bold text-ink">دقة التصحيح على ورقك</h2>
      <p className="text-sm text-ink-700">
        {enough && <><strong className="text-lg text-ink tabular">{percent(data)}</strong> من الدرجات اعتمدتها من غير تعديل. </>}
        راجعت {answersLabel(data.answers)} في {papersLabel(data.papers)}{data.changed === 0 ? '، وماعدّلتش ولا درجة.' : `، وعدّلت ${data.changed}، منهم ${data.missed} من غير ما ننبّهك.`}
      </p>
      {enough && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-600 tabular">
          {Object.entries(TYPES).filter(([type]) => data.byType[type]).map(([type, label]) => (
            <li key={type}>{label}: {percent(data.byType[type])} من {data.byType[type].answers}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-ink-500">{enough ? `آخر ${data.days} يوم، ورق خط الإيد بس.` : `النسبة هتظهر بعد ${MIN_ANSWERS} إجابة.`}</p>
    </section>
  );
}
