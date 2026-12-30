import React, { useState } from 'react';
import { CheckCheck, Sparkles } from 'lucide-react';
import { BACKEND_URL } from '../services/api';
import MathText, { MathBlock } from './MathText';
import PaperPhotos from './PaperPhotos';
import { answersLabel } from '../utils/arabicCount';
import { answerText } from '../utils/answerText';

const TYPE_LABELS = { ESSAY: 'مقالي', FILL_BLANK: 'أكمل', MCQ: 'اختياري' };
const imageSrc = (url) => (url.startsWith('http') || url.startsWith('data:') ? url : `${BACKEND_URL}${url}`);

// إجابات التصحيح التلقائي مش متأكد منها، وطلبات المراجعة من الطلبة
export default function ReviewQueue({ items, ungradedCount, essaysOverLimit, grading, savingId, approving, onGradePending, onApproveAll, onResolve }) {
  const suggested = items.filter((item) => item.hasSuggestion);
  // اللي المدرس كتبه في الخانات: زرار «اعتمد الكل» لازم يحفظه هو، مش الدرجة المقترحة
  const [edits, setEdits] = useState({});
  return (
    <>
      {ungradedCount > 0 && (
        <div className="border-t border-rule px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <p className="text-sm text-ink-700 flex-1">
            {answersLabel(ungradedCount)} اتسلّمت ولسه ماتصحّحتش، فدرجتها صفر لحد ما تتصحّح.
          </p>
          <button type="button" onClick={onGradePending} disabled={grading} className="btn-primary shrink-0">
            {grading ? <span className="spinner" aria-hidden="true" /> : <Sparkles className="w-4 h-4" />}
            {grading ? 'بنصحّح…' : 'صحّحها دلوقتي'}
          </button>
        </div>
      )}
      {essaysOverLimit && (
        <div className="border-t border-rule px-4 sm:px-5 py-4 text-sm text-ink-700">
          <p>
            {essaysOverLimit.limit > 0
              ? `${answersLabel(essaysOverLimit.count)} مقالي زيادة عن ${essaysOverLimit.isTrial ? 'حد التجربة' : 'حد باقتك الشهر ده'} (${essaysOverLimit.limit})، ودرجتها صفر لحد ما تصحّحها من هنا.`
              : `${answersLabel(essaysOverLimit.count)} مقالي مستنية تصحيحك، ودرجتها صفر لحد ما تصحّحها من هنا.${essaysOverLimit.isFree ? ' التصحيح التلقائي للمقالي في الباقات المدفوعة، من صفحة «الاشتراك».' : ''}`}
          </p>
        </div>
      )}
      {suggested.length > 1 && (
        <div className="border-t border-rule px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <p className="text-sm text-ink-700 flex-1">
            {answersLabel(suggested.length)} ليها درجة مقترحة. راجعها تحت، عدّل اللي مش عاجبك، واعتمد الباقي مرة واحدة.
          </p>
          <button type="button" onClick={() => onApproveAll(suggested, edits)} disabled={approving || grading} className="btn-primary shrink-0">
            {approving ? <span className="spinner" aria-hidden="true" /> : <CheckCheck className="w-4 h-4" />}
            {approving ? 'بنعتمد…' : 'اعتمد كل الدرجات'}
          </button>
        </div>
      )}
      <ul className="divide-y divide-rule border-t border-rule">
        {items.map((item) => (
          <ReviewItem
            key={item.answerId} item={item} saving={savingId === item.answerId} onResolve={onResolve}
            typed={edits[item.answerId]} onType={(value) => setEdits((prev) => ({ ...prev, [item.answerId]: value }))}
          />
        ))}
      </ul>
    </>
  );
}

function ReviewItem({ item, saving, typed, onType, onResolve }) {
  // من غير درجة مقترحة الخانة بتبدأ فاضية، علشان الصفر مايتعتمدش بالغلط
  const degree = typed ?? (item.hasSuggestion === false && item.appealStatus !== 'PENDING' ? '' : String(item.degreeEarned));
  const value = Number(degree);
  const valid = degree !== '' && value >= 0 && value <= item.maxDegree;
  const quick = [['صفر', 0], ['نصها', item.maxDegree / 2], ['كاملة', item.maxDegree]];
  const inputId = `review-${item.answerId}`;

  return (
    <li className="p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3 className="text-sm font-semibold text-ink">{item.studentName}</h3>
        <span className="text-xs text-ink-500">سؤال {item.questionIndex} ({TYPE_LABELS[item.questionType] || 'اختياري'})</span>
        {item.appealStatus === 'PENDING'
          ? <span className="chip-warn">الطالب طلب مراجعة</span>
          : <span className="chip-ink whitespace-normal h-auto py-0.5">{item.reviewReason}</span>}
      </div>

      {item.questionText && <MathBlock className="text-sm font-medium text-ink whitespace-pre-line break-words">{item.questionText}</MathBlock>}
      {item.questionImageUrl && (
        <img src={imageSrc(item.questionImageUrl)} alt="رسمة السؤال" loading="lazy" className="max-h-40 w-auto rounded-lg border border-rule object-contain" />
      )}

      <dl className="grid md:grid-cols-2 gap-3 text-sm">
        <div className="space-y-2 min-w-0">
          <dt className="text-xs text-ink-500">إجابة الطالب</dt>
          {(item.studentAnswer || !item.answerImageUrl) && (
            <dd className="text-ink whitespace-pre-line break-words"><MathText>{answerText(item.studentAnswer)}</MathText></dd>
          )}
          {item.answerImageUrl && (
            <dd>
              <a href={imageSrc(item.answerImageUrl)} target="_blank" rel="noopener noreferrer" className="inline-block" title="افتح الصورة بالحجم الكامل">
                <img src={imageSrc(item.answerImageUrl)} alt={`ورقة حل ${item.studentName}`} loading="lazy" className="max-h-72 w-auto rounded-lg border border-rule object-contain" />
              </a>
            </dd>
          )}
        </div>
        <div className="space-y-2 min-w-0">
          <dt className="text-xs text-ink-500">الإجابة النموذجية</dt>
          <dd className="text-grade-700 whitespace-pre-line break-words"><MathText>{item.correctAnswer || 'مش مكتوبة'}</MathText></dd>
        </div>
      </dl>

      <PaperPhotos photos={item.paperPhotos} studentName={item.studentName} />

      {item.aiFeedback && (
        <div className="text-sm">
          <p className="text-xs text-ink-500">تصحيح مبدئي</p>
          <p className="mt-1 text-ink-700 whitespace-pre-line break-words"><MathText>{item.aiFeedback}</MathText></p>
        </div>
      )}
      {item.appealNote && <p className="note note-warn">كلام الطالب: «{item.appealNote}»</p>}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <label htmlFor={inputId} className="text-sm text-ink-600">الدرجة</label>
        <input
          id={inputId} type="number" inputMode="decimal" min="0" max={item.maxDegree} step="0.25"
          value={degree} onChange={(e) => onType(e.target.value)} className="field h-11 w-20 px-2 text-center"
        />
        <span className="text-sm text-ink-500 tabular">من {item.maxDegree}</span>
        {quick.map(([label, mark]) => (
          <button key={label} type="button" onClick={() => onType(String(mark))} aria-pressed={degree !== '' && value === mark} className="btn-ghost btn-sm">
            {label}
          </button>
        ))}
        <button type="button" onClick={() => onResolve(item, value)} disabled={saving || !valid} className="btn-primary w-full sm:w-auto sm:mr-auto">
          {saving ? 'بنحفظ…' : valid ? `اعتمد ${value} من ${item.maxDegree}` : `اكتب من 0 لـ ${item.maxDegree}`}
        </button>
      </div>
    </li>
  );
}
