import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { studentAPI } from '../services/api';
import { answersLabel } from '../utils/arabicCount';
import { answersNote } from '../utils/examDates';
import { gradingLabel, useAutoGrading } from '../utils/useAutoGrading';
import { PageHeader } from './AppShell';
import QuestionReview from './QuestionReview';

const FILTERS = [
  { id: 'ALL', label: 'الكل', match: () => true },
  { id: 'WRONG', label: 'محتاجة مراجعة', match: (q) => q.state === 'WRONG' || q.state === 'PARTIAL' },
  { id: 'RIGHT', label: 'صح', match: (q) => q.state === 'RIGHT' },
];

/** نتيجة امتحان واحد سؤال بسؤال. version بيتغيّر لما الطالب يبعت طلب مراجعة، فالصفحة تجيب الجديد */
export default function StudentResult({ attemptId, version, onBack, onExplain, onChat, onAppeal }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');

  const load = async () => {
    setError('');
    try {
      setResult((await studentAPI.getResult(attemptId)).data.result);
    } catch (err) {
      setError(err.response?.data?.error || 'النتيجة ماظهرتش. راجع النت وجرّب تاني.');
    }
  };
  useEffect(() => { load(); }, [attemptId, version]);
  useAutoGrading(attemptId, result?.autoGrading || 0, (after) => { if (after.ungraded < result.ungraded) load(); });

  const back = (
    <button type="button" onClick={onBack} className="btn-ghost btn-sm -mr-2">
      <ArrowRight className="w-4 h-4" />
      كل النتايج
    </button>
  );

  if (!result) {
    return (
      <div className="space-y-4">
        {back}
        {error ? (
          <div className="sheet px-6 py-14 text-center">
            <h2 className="text-base font-bold">النتيجة مش ظاهرة</h2>
            <p className="mt-1 text-sm text-ink-600">{error}</p>
            <button type="button" onClick={load} className="btn-primary mt-5">حاول تاني</button>
          </div>
        ) : (
          <div role="status" aria-label="النتيجة بتتحمّل" className="space-y-4">
            <div className="skeleton h-8 w-64" />
            <div className="skeleton h-24 w-full rounded-sheet" />
            <div className="skeleton h-40 w-full rounded-sheet" />
          </div>
        )}
      </div>
    );
  }

  const { questions, answersHidden, ungraded, pendingReview } = result;
  const count = (state) => questions.filter((q) => q.state === state).length;
  const blank = questions.filter((q) => !q.studentAnswer && !q.hasAnswerPhoto).length;
  const passed = result.percentage >= 50;
  const allGraded = ungraded === 0 && pendingReview === 0;
  const degree = ungraded > 0
    ? { label: 'درجتك', value: gradingLabel(result) }
    : { label: pendingReview > 0 ? 'درجتك المبدئية' : 'درجتك', value: result.score, unit: `من ${result.totalDegree}`, tone: pendingReview > 0 ? 'text-ink' : passed ? 'text-grade' : 'text-pen' };
  const stats = answersHidden
    ? [degree, { label: 'عدد الأسئلة', value: questions.length }, { label: 'جاوبت', value: questions.length - blank }, { label: 'سبتها فاضية', value: blank }]
    : [degree, { label: 'صح', value: count('RIGHT') }, { label: 'جزء صح', value: count('PARTIAL') }, { label: 'غلط', value: count('WRONG') }];
  const shown = answersHidden ? questions : questions.filter(FILTERS.find((f) => f.id === filter).match);

  return (
    <div>
      {back}
      <div className="mt-3">
        <PageHeader
          title={result.examTitle}
          description={[
            result.teacherName,
            new Date(result.submittedAt).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }),
          ].filter(Boolean).join('، ')}
          stats={stats}
        />
      </div>

      <div className="space-y-3 mb-5">
        {ungraded > 0 && (
          <p className="note" role="status">{answersLabel(ungraded)} {result.autoGrading > 0 ? 'لسه بتتصحّح. الدرجة هتظهر هنا لوحدها.' : 'مستنية مدرسك يصحّحها.'}</p>
        )}
        {pendingReview > 0 && ungraded === 0 && (
          <p className="note">{answersLabel(pendingReview)} مدرسك لسه هيراجعها، والدرجة ممكن تتغيّر.</p>
        )}
        {answersHidden && (
          <div className="note">
            {allGraded && (
              <p className="mb-1 flex items-center gap-2 text-base font-bold text-ink">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-grade" aria-hidden="true" />
                امتحانك اتصحّح، ودرجتك {result.score} من {result.totalDegree}
              </p>
            )}
            <p>{answersNote(result.answersAt)} وقتها هتعرف هنا أنهي سؤال صح وأنهي غلط. اللي تحت دي إجاباتك زي ما سلّمتها.</p>
          </div>
        )}
      </div>

      {!answersHidden && questions.length > 1 && (
        <div className="segmented mb-4" role="group" aria-label="فلترة الأسئلة">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
              <span className="tabular font-normal opacity-70">{questions.filter(f.match).length}</span>
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="sheet px-6 py-10 text-center text-sm text-ink-600">{filter === 'RIGHT' ? 'لسه مفيش إجابات صح هنا.' : 'مفيش أسئلة محتاجة مراجعة.'}</p>
      ) : (
        <div className="space-y-4">
          {shown.map((q) => {
            const item = { ...q, examTitle: result.examTitle, teacherName: result.teacherName };
            return (
              <QuestionReview
                key={q.questionIndex}
                item={item}
                onExplain={() => onExplain(item)}
                onChat={() => onChat(item)}
                onAppeal={() => onAppeal(item)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
