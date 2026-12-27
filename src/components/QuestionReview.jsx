import React from 'react';
import { CheckCircle2, Clock, MessageSquare, Sparkles } from 'lucide-react';
import { BACKEND_URL } from '../services/api';
import { answerText } from '../utils/answerText';
import MathText, { MathBlock, optionsDir } from './MathText';

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const imageSrc = (url) => (url.startsWith('http') || url.startsWith('data:') ? url : `${BACKEND_URL}${url}`);

const STATES = {
  RIGHT: { label: 'صح', bubble: 'bubble-right', chip: 'chip-grade', answer: 'text-grade-700' },
  PARTIAL: { label: 'جزء صح', bubble: '', chip: 'chip-warn', answer: 'text-ink' },
  WRONG: { label: 'غلط', bubble: 'bubble-wrong', chip: 'chip-pen', answer: 'text-pen' },
  UNGRADED: { label: 'لسه بتتصحّح', bubble: '', chip: 'chip-ink', answer: 'text-ink' },
};
// قبل ما الإجابات تظهر: إجابة الطالب من غير أي حكم عليها
const HIDDEN = { bubble: '', answer: 'text-ink' };

/** سؤال وإجابة الطالب عليه، في صفحة النتيجة وفي بنك الأخطاء. الأزرار بتظهر للي مبعوتله دالة بس */
export default function QuestionReview({ item, title, onExplain, onChat, onAppeal }) {
  const state = STATES[item.state] || HIDDEN;
  const graded = Boolean(item.state) && item.state !== 'UNGRADED';
  const answered = Boolean(item.studentAnswer || item.hasAnswerPhoto);
  const options = Object.entries(item.options && typeof item.options === 'object' ? item.options : {})
    .filter(([, value]) => value)
    .map(([key, value]) => ({ letter: /^\d+$/.test(key) ? OPTION_LETTERS[key] : key, value }));
  const hasText = item.questionText && item.questionText !== `السؤال ${item.questionIndex}`;
  const canAppeal = onAppeal && graded && item.id && !['PENDING', 'APPROVED', 'REJECTED'].includes(item.appealStatus);
  const showCorrect = graded && item.correctAnswer && item.state !== 'RIGHT';

  return (
    <article className="sheet p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className={`bubble w-8 h-8 text-xs shrink-0 tabular ${state.bubble}`} aria-hidden="true">{item.questionIndex}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-500">{title || `سؤال ${item.questionIndex}`}</p>
          {hasText && <MathBlock as="h3" className="mt-0.5 text-sm font-semibold text-ink whitespace-pre-line break-words">{item.questionText}</MathBlock>}
        </div>
        {state.label && (
          <div className="shrink-0 text-left">
            <span className={state.chip}>{state.label}</span>
            {graded && <p className="mt-1 text-xs text-ink-600 tabular">{item.degreeEarned} من {item.degree}</p>}
          </div>
        )}
      </div>

      {item.imageUrl && (
        <img src={imageSrc(item.imageUrl)} alt={`رسمة سؤال ${item.questionIndex}`} loading="lazy" className="mt-3 max-h-48 rounded-lg object-contain border border-rule" />
      )}

      {options.length > 0 ? (
        <ul dir={optionsDir(item.questionText, item.options)} className="mt-3 space-y-1.5 text-sm">
          {options.map(({ letter, value }) => {
            const correct = graded && letter === item.correctAnswer;
            const chosen = letter === item.studentAnswer;
            const bubble = correct ? 'bubble-right' : chosen ? (graded ? 'bubble-wrong' : 'bubble-filled') : '';
            return (
              <li key={letter} className="flex items-center gap-2.5">
                <span className={`bubble w-7 h-7 text-xs shrink-0 ${bubble}`}>{letter}</span>
                <span className={`min-w-0 break-words ${correct || chosen ? 'font-semibold text-ink' : 'text-ink-600'}`}><MathText>{value}</MathText></span>
                {correct && <span className="shrink-0 text-xs text-grade-700">{chosen ? 'إجابتك، صح' : 'الصح'}</span>}
                {chosen && !correct && <span className={`shrink-0 text-xs ${graded ? 'text-pen' : 'text-ink-500'}`}>إجابتك</span>}
              </li>
            );
          })}
          {!answered && <li className="text-xs text-ink-600">سبت السؤال ده فاضي.</li>}
        </ul>
      ) : (
        <dl className="mt-3 space-y-2 text-sm">
          <div>
            <dt className="text-xs text-ink-500">إجابتك</dt>
            <dd className={`font-medium whitespace-pre-line break-words ${state.answer}`}>
              <MathText>{answerText(item.studentAnswer, item.hasAnswerPhoto, 'سبت السؤال فاضي')}</MathText>
            </dd>
            {item.answerImageUrl && (
              <dd className="mt-2">
                <a href={imageSrc(item.answerImageUrl)} target="_blank" rel="noopener noreferrer" className="inline-block" title="افتح الصورة بالحجم الكامل">
                  <img src={imageSrc(item.answerImageUrl)} alt="ورقة حلك" loading="lazy" className="max-h-56 w-auto rounded-lg border border-rule object-contain" />
                </a>
              </dd>
            )}
          </div>
          {showCorrect && (
            <div>
              <dt className="text-xs text-ink-500">الإجابة الصح</dt>
              <dd className="text-grade-700 font-medium whitespace-pre-line break-words"><MathText>{item.correctAnswer}</MathText></dd>
            </div>
          )}
        </dl>
      )}

      {graded && answered && item.feedback && item.state !== 'RIGHT' && (
        <div className="mt-4 pt-3 border-t border-rule text-sm">
          <p className="font-semibold text-ink-700">درجتك اتحسبت إزاي</p>
          <p className="mt-1 text-ink-600 whitespace-pre-line break-words"><MathText>{item.feedback}</MathText></p>
        </div>
      )}
      {item.explanation && (
        <p className="mt-4 pt-3 border-t border-rule text-sm text-ink-600 whitespace-pre-line break-words">
          <span className="font-semibold text-ink-700">توضيح المعلم: </span><MathText>{item.explanation}</MathText>
        </p>
      )}

      {graded && item.state !== 'RIGHT' && (onExplain || onChat || canAppeal) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {onExplain && (
            <button type="button" onClick={onExplain} className="btn-primary btn-sm">
              <Sparkles className="w-4 h-4" />
              اشرحلي السؤال
            </button>
          )}
          {onChat && (
            <button type="button" onClick={onChat} className="btn-outline btn-sm">
              <MessageSquare className="w-4 h-4" />
              اسأل مستر كَنترول
            </button>
          )}
          {canAppeal && <button type="button" onClick={onAppeal} className="btn-ghost btn-sm">اطلب مراجعة الدرجة</button>}
        </div>
      )}

      {graded && item.needsReview && item.appealStatus !== 'PENDING' && (
        <p className="mt-3 text-xs text-warn-700 flex items-center gap-1.5"><Clock className="w-4 h-4 shrink-0" />درجة مبدئية، المدرس لسه هيراجعها.</p>
      )}
      {item.appealStatus === 'PENDING' && (
        <p className="mt-3 text-xs text-warn-700 flex items-center gap-1.5"><Clock className="w-4 h-4 shrink-0" />طلب المراجعة عند المعلم.</p>
      )}
      {item.appealStatus === 'APPROVED' && (
        <p className="mt-3 text-xs text-grade-700 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          المعلم قبل الطلب، والدرجة بقت {item.degreeEarned} من {item.degree}.
        </p>
      )}
      {item.appealStatus === 'REJECTED' && <p className="mt-3 text-xs text-ink-600">المعلم راجع الطلب وأكّد الدرجة الأصلية.</p>}
    </article>
  );
}
