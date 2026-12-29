import React, { useEffect, useState } from 'react';
import { ArrowRight, Banknote, MessageSquare } from 'lucide-react';
import { groupsAPI, studentFeesAPI } from '../services/api';
import { answersLabel, examsLabel, questionsLabel, timesLabel } from '../utils/arabicCount';
import { PAYMENT_METHODS, formatDate, monthLabel } from '../utils/payments';
import { answerText } from '../utils/answerText';
import { createStudentSummaryLink } from '../utils/whatsapp';
import { PageHeader } from './AppShell';
import { confirmAction, notify } from './Feedback';
import MathText, { MathBlock } from './MathText';
import ScoreTrend from './ScoreTrend';

const TYPES = { MCQ: 'اختياري', FILL_BLANK: 'أكمل', ESSAY: 'مقالي ومسائل' };
const FEES = {
  PAID: { label: 'دفع', chip: 'chip-grade' },
  EXEMPT: { label: 'معفي', chip: 'chip-ink' },
  PENDING: { label: 'إيصال مستنيك', chip: 'chip-warn' },
  REJECTED: { label: 'الإيصال اترفض', chip: 'chip-pen' },
  DUE: { label: 'مادفعش', chip: 'chip-pen' },
};
const PER_PAGE = 8;
const FIRST_MISTAKES = 3;

/** ملف طالب واحد عند المدرس: تطوّر درجاته، واللي محتاج يذاكره، ومصاريفه */
export default function StudentProfile({ studentId, onBack, onOpenExam, onFeesChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [allExams, setAllExams] = useState(false);
  const [allMistakes, setAllMistakes] = useState(false);
  const [saving, setSaving] = useState('');

  const load = async () => {
    setError('');
    try {
      setData((await groupsAPI.getStudentProfile(studentId)).data);
    } catch (err) {
      setError(err.response?.data?.error || 'ملف الطالب مافتحش. راجع النت وجرّب تاني.');
    }
  };
  useEffect(() => {
    setData(null);
    load();
  }, [studentId]);

  const back = (
    <button type="button" onClick={onBack} className="btn-ghost btn-sm -mr-2">
      <ArrowRight className="w-4 h-4" />
      رجوع
    </button>
  );

  if (!data) {
    return (
      <div className="space-y-4 text-right">
        {back}
        {error ? (
          <div className="sheet px-6 py-14 text-center">
            <h1 className="text-base font-bold text-ink">{error}</h1>
            <button type="button" onClick={load} className="btn-primary mt-5">حاول تاني</button>
          </div>
        ) : (
          <div role="status" aria-label="ملف الطالب بيتحمّل" className="space-y-4">
            <div className="skeleton h-8 w-64" />
            <div className="skeleton h-24 w-full rounded-sheet" />
            <div className="skeleton h-64 w-full rounded-sheet" />
          </div>
        )}
      </div>
    );
  }

  const { student, summary, exams, missed, types, mistakes, fees } = data;
  const graded = exams.filter((e) => e.percentage !== null);
  const shownExams = allExams ? exams : exams.slice(0, PER_PAGE);
  const owed = fees.months.filter((m) => fees.fee > 0 && (m.state === 'DUE' || m.state === 'REJECTED'));

  const payCash = async (month) => {
    if (!(await confirmAction({
      title: `تسجّل إن ${student.name} دفع كاش؟`,
      body: `${fees.fee} ج.م عن ${monthLabel(month)}. لو سجّلتها غلط، الغيها من صفحة المصاريف.`,
      confirmLabel: 'سجّل الدفع',
    }))) return;
    setSaving(month);
    try {
      notify((await studentFeesAPI.mark({ studentId, month, method: 'CASH' })).data.message);
      onFeesChange?.();
      await load();
    } catch (err) {
      notify(err.response?.data?.error || 'الدفع مااتسجلش. جرّب تاني.', 'error');
    } finally {
      setSaving('');
    }
  };

  const gap = summary.difference;
  const stats = [
    {
      label: 'متوسط درجاته',
      value: summary.average === null ? '-' : `${summary.average}%`,
      tone: summary.average === null ? undefined : summary.average >= 50 ? 'text-grade-700' : 'text-pen',
      hint: gap === null ? undefined : gap === 0 ? 'زي متوسط المجموعة' : `${gap > 0 ? 'أعلى' : 'أقل'} من المتوسط بـ ${Math.abs(gap)}%`,
    },
    { label: 'امتحانات حلّها', value: summary.taken },
    { label: 'امتحانات فاتته', value: summary.missed, tone: summary.missed ? 'text-pen' : undefined },
    { label: 'شهور عليه', value: owed.length, tone: owed.length ? 'text-pen' : undefined, hint: owed.length ? `${(owed.length * fees.fee).toLocaleString()} ج.م` : fees.fee > 0 ? 'مفيش متأخرات' : 'الاشتراك لسه ماتحددش' },
  ];

  return (
    <div className="text-right">
      {back}
      <div className="mt-3">
        <PageHeader
          title={student.name}
          description={[student.groupName, student.subject, `مسجّل من ${formatDate(student.createdAt)}`].filter(Boolean).join('، ')}
          actions={
            <a href={createStudentSummaryLink(data)} target="_blank" rel="noreferrer" className="btn-primary">
              <MessageSquare className="w-4 h-4" />
              ابعت ملخص لولي الأمر
            </a>
          }
          stats={stats}
        />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className="sheet" aria-labelledby="profile-exams">
            <h2 id="profile-exams" className="px-4 sm:px-5 pt-4 text-base font-bold text-ink">درجاته</h2>
            {exams.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-ink-600">لسه ماحلّش أي امتحان. أول ما يسلّم، درجاته هتظهر هنا.</p>
            ) : (
              <>
                {graded.length > 1 && <div className="px-4 sm:px-5 pt-3"><ScoreTrend exams={graded} /></div>}
                <ul className="mt-3 border-t border-rule divide-y divide-rule">
                  {shownExams.map((e) => (
                    <li key={e.attemptId}>
                      <button type="button" onClick={() => onOpenExam(e.examId)} className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-right hover:bg-paper transition-colors">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-ink truncate">{e.title}</span>
                          <span className="block text-xs text-ink-500 tabular">
                            {formatDate(e.submittedAt)}
                            {e.classAverage !== null && `، المتوسط ${e.classAverage}%`}
                            {e.tabSwitchCount > 0 && `، خرج من الصفحة ${timesLabel(e.tabSwitchCount)}`}
                          </span>
                          {(e.ungraded > 0 || e.pendingReview > 0) && (
                            <span className="block text-xs text-warn-700">{e.ungraded > 0 ? `${answersLabel(e.ungraded)} من غير درجة لسه` : `${answersLabel(e.pendingReview)} مستنية مراجعتك`}</span>
                          )}
                        </span>
                        <span className="shrink-0 text-left tabular">
                          <span className={`block text-base font-bold ${e.percentage === null ? 'text-ink-500' : e.percentage >= 50 ? 'text-grade-700' : 'text-pen'}`}>{e.percentage === null ? 'ناقصة' : `${e.percentage}%`}</span>
                          <span className="block text-xs text-ink-500">{e.score} من {e.totalDegree}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {exams.length > PER_PAGE && !allExams && (
                  <div className="p-3 border-t border-rule text-center">
                    <button type="button" onClick={() => setAllExams(true)} className="btn-ghost btn-sm">اعرض كل الامتحانات ({exams.length})</button>
                  </div>
                )}
              </>
            )}
          </section>

          {mistakes.length > 0 && (
            <section className="sheet" aria-labelledby="profile-mistakes">
              <div className="px-4 sm:px-5 py-4 border-b border-rule">
                <h2 id="profile-mistakes" className="text-base font-bold text-ink">محتاج يراجع إيه</h2>
                <p className="text-sm text-ink-600">
                  غلط في {questionsLabel(summary.wrong)}{summary.wrong > mistakes.length && `، ودول أهم ${mistakes.length}`}. الأول اللي زمايله جاوبوه وهو لأ.
                </p>
              </div>
              <ul className="divide-y divide-rule">
                {(allMistakes ? mistakes : mistakes.slice(0, FIRST_MISTAKES)).map((m) => (
                  <li key={m.id} className="px-4 sm:px-5 py-4">
                    <p className="text-xs text-ink-500">{m.examTitle}، سؤال {m.questionIndex}</p>
                    {m.questionText && m.questionText !== `السؤال ${m.questionIndex}` && (
                      <MathBlock className="mt-1 text-sm font-semibold text-ink whitespace-pre-line break-words line-clamp-4">{m.questionText}</MathBlock>
                    )}
                    <dl className="mt-2 text-sm space-y-1">
                      <Answer label="إجابته" tone="text-pen" item={m} value={answerText(m.studentAnswer, m.hasAnswerPhoto, 'سابه فاضي')} />
                      <Answer label="الصح" tone="text-grade-700" item={m} value={m.correctAnswer} />
                    </dl>
                    {m.classRight !== null && <p className="mt-2 text-xs text-ink-600 tabular">{m.classRight}% من زمايله جاوبوه صح</p>}
                  </li>
                ))}
              </ul>
              {mistakes.length > FIRST_MISTAKES && !allMistakes && (
                <div className="p-3 border-t border-rule text-center">
                  <button type="button" onClick={() => setAllMistakes(true)} className="btn-ghost btn-sm">اعرض باقي الأسئلة ({mistakes.length - FIRST_MISTAKES})</button>
                </div>
              )}
            </section>
          )}
        </div>

        <div className="space-y-5 min-w-0">
          <section className="sheet" aria-labelledby="profile-fees">
            <h2 id="profile-fees" className="px-4 sm:px-5 py-4 border-b border-rule text-base font-bold text-ink">المصاريف</h2>
            <ul className="divide-y divide-rule">
              {fees.months.length === 0 && <li className="px-4 sm:px-5 py-4 text-sm text-ink-600">حدّد اشتراك الطالب في الشهر من صفحة «مصاريف الطلاب»، والشهور هتظهر هنا.</li>}
              {fees.months.map((m) => (
                <li key={m.month} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{monthLabel(m.month)}</p>
                    {m.state === 'PAID' && <p className="text-xs text-ink-500 tabular">{m.amount.toLocaleString()} ج.م، {PAYMENT_METHODS[m.method]}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={FEES[m.state].chip}>{FEES[m.state].label}</span>
                    {fees.fee > 0 && (m.state === 'DUE' || m.state === 'REJECTED') && (
                      <button type="button" disabled={saving === m.month} onClick={() => payCash(m.month)} className="btn-outline btn-sm" aria-label={`سجّل دفع كاش عن ${monthLabel(m.month)}`}>
                        <Banknote className="w-4 h-4" />
                        كاش
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {missed.length > 0 && (
            <section className="sheet" aria-labelledby="profile-missed">
              <h2 id="profile-missed" className="px-4 sm:px-5 py-4 border-b border-rule text-base font-bold text-ink">فاته {examsLabel(missed.length)}</h2>
              <ul className="divide-y divide-rule">
                {missed.map((e) => (
                  <li key={e.id} className="px-4 sm:px-5 py-3">
                    <p className="text-sm font-semibold text-ink">{e.title}</p>
                    <p className="text-xs text-ink-500 tabular">اتقفل {formatDate(e.endsAt)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {types.length > 1 && (
            <section className="sheet p-4 sm:p-5" aria-labelledby="profile-types">
              <h2 id="profile-types" className="text-base font-bold text-ink">مستواه في كل نوع</h2>
              <ul className="mt-3 space-y-3">
                {types.map((t) => (
                  <li key={t.type}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-ink">{TYPES[t.type] || t.type} <span className="text-xs text-ink-500">{questionsLabel(t.questions)}</span></span>
                      <span className="font-semibold text-ink tabular">{t.percentage}%</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded bg-ink-100 overflow-hidden" aria-hidden="true"><div className="h-full rounded bg-grade" style={{ width: `${t.percentage}%` }} /></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/** في الاختياري: الحرف ومعاه نص الاختيار */
function Answer({ label, tone, item, value }) {
  const option = item.questionType === 'MCQ' && item.options?.[value];
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-ink-500">{label}:</dt>
      <dd className={`min-w-0 font-medium break-words line-clamp-3 ${tone}`}><MathText>{option ? `${value}) ${option}` : value}</MathText></dd>
    </div>
  );
}
