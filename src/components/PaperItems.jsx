import React, { useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import MathText from './MathText';
import NumberInput from './NumberInput';

/** أسئلة ورقة مصحّحة، والمدرس يعدّل درجة أي سؤال أو يعتمدها. onDecide(id, awarded) */
export default function PaperItems({ items, onDecide }) {
  // الأسئلة اللي ظهرت وقت الفلترة بتفضل قدامه وهو بيعدّل درجاتها. null: الكل
  const [filter, setFilter] = useState(null);
  const filters = [
    { id: 'review', label: 'محتاج مراجعتك', has: (item) => item.needsReview },
    { id: 'wrong', label: 'ناقص درجات', has: (item) => item.awarded < item.degree },
  ].map((f) => ({ ...f, ids: items.filter(f.has).map((item) => item.id) })).filter((f) => f.ids.length > 0 || filter?.id === f.id);
  const shown = filter ? items.filter((item) => filter.ids.includes(item.id)) : items;

  return (
    <div className="space-y-5">
      {filters.length > 0 && (
        <div className="segmented max-w-full overflow-x-auto scrollbar-none" role="group" aria-label="اعرض">
          <button type="button" aria-pressed={!filter} onClick={() => setFilter(null)}>الكل ({items.length})</button>
          {filters.map(({ id, label, ids }) => (
            <button key={id} type="button" aria-pressed={filter?.id === id} onClick={() => setFilter({ id, ids })}>{label} ({ids.length})</button>
          ))}
        </div>
      )}

      <ol className="divide-y divide-rule border-y border-rule">
        {shown.map((item, i) => {
          const newSection = i === 0 || item.section !== shown[i - 1].section;
          return (
            <li key={item.id} className="py-4">
              {newSection && item.sectionTitle && <h3 className="mb-3 text-sm font-bold text-ink">{item.sectionTitle}</h3>}
              <PaperItem item={item} onDecide={onDecide} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const MARKS = {
  right: { icon: Check, className: 'bg-grade-100 text-grade-700', label: 'صح' },
  partial: { icon: Minus, className: 'bg-warn-100 text-warn-700', label: 'جزء منها صح' },
  wrong: { icon: X, className: 'bg-pen-100 text-pen-700', label: 'غلط' },
};

function PaperItem({ item, onDecide }) {
  const { icon: Icon, className, label } = MARKS[item.awarded >= item.degree ? 'right' : item.awarded > 0 ? 'partial' : 'wrong'];
  return (
    <div className="flex items-start gap-3">
      <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${className}`} role="img" aria-label={label}>
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1 text-sm text-ink-700">
        <p className="font-semibold text-ink whitespace-pre-line">{item.number && `${item.number}) `}<MathText>{item.text}</MathText></p>
        <p className="whitespace-pre-line">إجابة الطالب: {item.studentAnswer ? <MathText>{item.studentAnswer}</MathText> : <span className="text-ink-500">ساب السؤال</span>}</p>
        {item.correctAnswer && item.awarded < item.degree && <p className="whitespace-pre-line text-grade-700">الصح: <MathText>{item.correctAnswer}</MathText></p>}
        {item.note && item.awarded < item.degree && <p className="text-ink-600">{item.note}</p>}
        {item.needsReview && (
          <div className="note note-warn flex flex-wrap items-center justify-between gap-2 !px-3 !py-2">
            <span>{item.reviewReason}</span>
            <button type="button" onClick={() => onDecide(item.id, item.awarded)} className="btn-outline btn-sm">اعتمد الدرجة</button>
          </div>
        )}
      </div>
      <div className="shrink-0 text-center">
        <NumberInput value={item.awarded} onChange={(value) => onDecide(item.id, value)} min={0} max={item.degree} step="0.25" aria-label={`درجة: ${item.text}`} className="field !w-16 !px-1 text-center tabular" />
        <span className="block text-xs text-ink-500 tabular">من {item.degree}</span>
      </div>
    </div>
  );
}
