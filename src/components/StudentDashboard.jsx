import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { answersLabel, examsLabel, marksLabel, minutesLabel, questionsLabel } from '../utils/arabicCount';
import {
  ArrowLeft, CheckCircle2, Clock, MessageSquare, Printer, Trophy,
} from 'lucide-react';
import { examsAPI, studentAPI } from '../services/api';
import { PageHeader } from './AppShell';
import Certificate from './Certificate';
import Modal, { ModalHeader } from './Modal';
import MathText from './MathText';
import QuestionReview from './QuestionReview';
import StudentResult from './StudentResult';
import { notify } from './Feedback';
import PrintDocument from './PrintDocument';
import StudentPayments from './StudentPayments';
import { PrintableCertificate } from './PrintableResults';
import { answersWhen, formatDeadline } from '../utils/examDates';
import { answerText } from '../utils/answerText';
import { gradingLabel } from '../utils/useAutoGrading';

export const TAB_TITLES = {
  available: 'امتحاناتك المفتوحة',
  completed: 'نتايجك وشهاداتك',
  errors: 'بنك أخطائك',
  payments: 'سداد المصاريف',
};

const TAB_HINTS = {
  completed: 'افتح أي امتحان تشوف إجاباتك والصح والغلط. والشهادة لو جبت 85% أو أكتر.',
  errors: 'الأسئلة اللي غلطت فيها في كل امتحاناتك. راجعها قبل الامتحان الجاي.',
  payments: 'حوّل للمعلم مباشرة وارفع الإيصال، وهتلاقي الرد هنا.',
};

/** الترحيب وكود الامتحان والأرقام. data = null: لسه بتتحمّل، وfalse: ماتحمّلتش */
export function StudentHero({ data, name, onStartExam }) {
  const [code, setCode] = useState('');
  const fullName = data?.student?.name || name;
  const firstName = fullName ? fullName.trim().split(/\s+/)[0] : 'بطل';
  const { stats, availableExams = [], completedExams = [] } = data || {};
  const value = (read) => (data ? read() : data === false ? '-' : null);
  const items = [
    { label: 'امتحانات خلصت', value: value(() => stats.totalExamsTaken) },
    { label: 'متوسط درجاتك', value: value(() => (stats.gradedExams === 0 ? '-' : `${stats.averagePercentage}%`)) },
    { label: 'أسئلة للمراجعة', value: value(() => stats.totalErrorsToRevise) },
    { label: 'شهادات التفوق', value: value(() => completedExams.filter((e) => e.isHonorRoll).length), wide: true },
  ];

  const submit = (e) => {
    e.preventDefault();
    if (code.trim()) onStartExam(code.trim().toUpperCase());
  };

  return (
    <header className="lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-x-10 lg:gap-y-6">
      <div className="min-w-0">
        <h1 className="font-bold text-xl lg:text-2xl">أهلاً يا {firstName}</h1>
        <p className="mt-1 text-sm text-ink-200 lg:text-ink-600">
          {!data ? '\u00a0' : availableExams.length ? `عندك ${examsLabel(availableExams.length)} مستنيك.` : 'مفيش امتحانات مفتوحة دلوقتي. لو معاك كود اكتبه هنا.'}
        </p>
      </div>
      <form onSubmit={submit} className="t-code mt-3 lg:mt-0 lg:row-start-2 flex gap-2 max-w-lg">
        <label htmlFor="sd-code" className="sr-only">كود الامتحان</label>
        <input
          id="sd-code"
          type="text"
          placeholder="كود الامتحان"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="field flex-1 min-w-0 uppercase tracking-[0.12em] placeholder:tracking-normal"
          autoComplete="off"
        />
        <button type="submit" disabled={!code.trim()} className="btn-primary">ادخل الامتحان</button>
      </form>
      <dl className="t-stats mt-4 lg:mt-0 lg:col-start-2 lg:row-start-1">
        {items.map((s) => (
          <div key={s.label} className={s.wide ? 'hidden lg:block' : ''}>
            <dd className="font-bold text-xl lg:text-2xl tabular">
              {s.value === null ? <span className="skeleton inline-block h-5 w-10 opacity-40 lg:opacity-100" aria-hidden="true" /> : s.value}
            </dd>
            <dt className="text-xs text-ink-200 lg:text-ink-600">{s.label}</dt>
          </div>
        ))}
      </dl>
    </header>
  );
}

/** data وonData من الصفحة الأم، علشان الترحيب فوق بيعرض أرقام منها */
export default function StudentDashboard({ data, onData: setData, onStartExam, onExpired, onOpenChatWithQuestion, activeTab: controlledTab, onTabChange, fees, onFeesReload }) {
  const [loading, setLoading] = useState(true);
  // التبويب يتحكم فيه شريط التنقل في الصفحة الأم، مع حالة داخلية احتياطية
  const [innerTab, setInnerTab] = useState('available'); // 'available' | 'completed' | 'errors' | 'payments'
  const activeTab = controlledTab ?? innerTab;
  const setActiveTab = (t) => (onTabChange ? onTabChange(t) : setInnerTab(t));
  // نتيجة امتحان واحد مفتوحة. في الرابط، علشان زرار الرجوع في الموبايل يرجّع للقايمة
  const [params, setParams] = useSearchParams();
  const openAttemptId = params.get('result');
  const [resultVersion, setResultVersion] = useState(0);
  const openResult = (attemptId) => {
    setActiveTab('completed');
    setParams({ result: attemptId });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const [errorSubjectFilter, setErrorSubjectFilter] = useState('ALL');
  
  // Modals state
  const [aiModal, setAiModal] = useState({ open: false, loading: false, data: null });
  const [certificateModal, setCertificateModal] = useState({ open: false, exam: null });
  const [appealModal, setAppealModal] = useState({ open: false, item: null, note: '', submitting: false });

  useEffect(() => {
    loadDashboard();
  }, []);

  // امتحان ميعاده جه والصفحة مفتوحة: زرار «ابدأ» بيظهر لوحده
  const [, setOpened] = useState(0);
  useEffect(() => {
    const waits = (data?.availableExams || []).map((e) => new Date(e.startsAt) - Date.now()).filter((ms) => ms > 0);
    if (waits.length === 0) return;
    // المتصفح مابيعدّش أكتر من 24 يوم
    const timer = setTimeout(() => setOpened((n) => n + 1), Math.min(...waits, 24 * 24 * 3600 * 1000) + 1000);
    return () => clearTimeout(timer);
  });

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await studentAPI.getDashboard();
      setData(res.data);
      finishGrading(res.data.completedExams);
    } catch (err) {
      // الجلسة خلصت: صفحة الدخول أنفع من «حاول تاني» اللي مش هتنفع
      if (err.response?.status === 401) onExpired?.(err.response.data?.error);
      console.error(err);
      setData((old) => old || false);
    } finally {
      setLoading(false);
    }
  };

  // امتحانات فيها إجابات لسه ماتصحّحتش: بنطلب تصحيحها في الخلفية ونحدّث النتايج
  const finishGrading = async (exams = []) => {
    const waiting = exams.filter((e) => e.autoGrading > 0).slice(0, 3);
    let graded = false;
    for (const exam of waiting) {
      try {
        const { data: after } = await examsAPI.retryGrading(exam.attemptId);
        if (after.ungraded < exam.ungraded) graded = true;
      } catch { /* هنجرّب المرة الجاية */ }
    }
    if (!graded) return;
    try { setData((await studentAPI.getDashboard()).data); } catch { /* النتايج القديمة لسه ظاهرة */ }
  };

  const handleRequestAiExplain = async (errItem) => {
    try {
      setAiModal({ open: true, loading: true, data: null });
      const res = await studentAPI.aiExplain({
        questionIndex: errItem.questionIndex,
        studentAnswer: errItem.studentAnswer,
        correctAnswer: errItem.correctAnswer,
        examTitle: errItem.examTitle,
        subject: errItem.subject,
        teacherName: errItem.teacherName,
        questionText: errItem.questionText
      });
      setAiModal({ open: true, loading: false, data: res.data.explanation });
    } catch (err) {
      notify(err.response?.data?.error || 'تعذر جلب شرح الذكاء الاصطناعي حالياً', 'error');
      setAiModal({ open: false, loading: false, data: null });
    }
  };

  const handleSubmitAppeal = async (e) => {
    e.preventDefault();
    if (!appealModal.item?.id) return;
    try {
      setAppealModal(prev => ({ ...prev, submitting: true }));
      const res = await studentAPI.submitAppeal(appealModal.item.id, appealModal.note);
      notify(res.data.message || 'طلب المراجعة وصل للمعلم');
      setAppealModal({ open: false, item: null, note: '', submitting: false });
      setResultVersion((v) => v + 1);
      setData((await studentAPI.getDashboard()).data);
    } catch (err) {
      notify(err.response?.data?.error || 'تعذر إرسال طلب المراجعة حالياً', 'error');
      setAppealModal(prev => ({ ...prev, submitting: false }));
    }
  };

  const openAppeal = (item) => setAppealModal({ open: true, item, note: '', submitting: false });
  const askTutor = (item) => onOpenChatWithQuestion?.({
    questionIndex: item.questionIndex || 1,
    questionText: item.questionText || 'سؤال في ' + (item.subject || 'المادة'),
    options: item.options || undefined,
    studentAnswer: answerText(item.studentAnswer, item.hasAnswerPhoto),
    correctAnswer: item.correctAnswer || 'غير محدد',
    explanation: item.explanation || '',
    subject: item.subject || 'مادة عامة',
    examTitle: item.examTitle || 'الامتحان'
  });

  if (loading) return <DashboardSkeleton />;

  if (!data) {
    return (
      <div className="sheet px-6 py-14 text-center">
        <h2 className="text-base font-bold">مقدرناش نحمّل حسابك</h2>
        <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
        <button onClick={loadDashboard} className="btn-primary mt-5">حاول تاني</button>
      </div>
    );
  }

  const { student, availableExams = [], completedExams = [], errorBank = [] } = data;
  const availableSubjects = ['ALL', ...new Set(errorBank.map(e => e.subject).filter(Boolean))];
  const openExam = completedExams.find((e) => e.attemptId === openAttemptId);
  const withSubject = (q) => ({ ...q, subject: openExam?.subject });
  const closeAi = () => setAiModal({ open: false, loading: false, data: null });
  const closeCertificate = () => setCertificateModal({ open: false, exam: null });
  const closeAppeal = () => setAppealModal({ open: false, item: null, note: '', submitting: false });

  return (
    <div className="space-y-6 text-right">

      {openAttemptId ? (
        <StudentResult
          attemptId={openAttemptId}
          version={resultVersion}
          onBack={() => {
            setActiveTab('completed');
            setParams({});
          }}
          onExplain={(q) => handleRequestAiExplain(withSubject(q))}
          onChat={(q) => askTutor(withSubject(q))}
          onAppeal={openAppeal}
        />
      ) : activeTab !== 'available' && (
        <PageHeader title={TAB_TITLES[activeTab]} description={TAB_HINTS[activeTab]} />
      )}

      {/* ================= الامتحانات المفتوحة ================= */}
      {!openAttemptId && activeTab === 'available' && (
        <section className="space-y-3">
          <h2 className="section-title">{TAB_TITLES.available}</h2>
          {availableExams.length === 0 ? (
            <EmptyState title={completedExams.length ? 'خلّصت كل الامتحانات المتاحة' : 'لسه مفيش امتحانات'}>
              لما المدرس ينزّل امتحان جديد هتلاقيه هنا.{errorBank.length > 0 && ' لحد وقتها راجع الأسئلة اللي في بنك أخطائك.'}
            </EmptyState>
          ) : (
            availableExams.map((exam, i) => (
              <article key={exam.id} style={{ '--n': Math.min(i, 8) }} className="t-row sheet p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-ink">{exam.title}</h3>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {[exam.subject, exam.teacherName].filter(Boolean).join('، ')}
                  </p>
                  <p className="mt-2 text-xs text-ink-500 flex flex-wrap gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{minutesLabel(exam.durationMins)}</span>
                    <span>{questionsLabel(exam.questionsCount)}</span>
                    <span>{marksLabel(exam.totalDegree)}</span>
                    <span>{exam.type === 'ANSWER_SHEET' ? 'ورقة إجابة (بابل شيت)' : 'أسئلة تفصيلية'}</span>
                    {exam.endsAt && <span className="font-semibold text-ink-700">آخر موعد {formatDeadline(exam.endsAt)}</span>}
                  </p>
                </div>
                {exam.startsAt && new Date(exam.startsAt) > new Date() ? (
                  <span className="chip-ink h-auto py-1 whitespace-normal"><Clock className="w-3.5 h-3.5 shrink-0" />هيفتح {formatDeadline(exam.startsAt)}</span>
                ) : (
                  <button onClick={() => onStartExam(exam.code, student.name)} className="btn-primary">
                    {exam.inProgress ? 'كمّل الامتحان' : 'ابدأ الامتحان'}
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
              </article>
            ))
          )}
        </section>
      )}
      {!openAttemptId && activeTab === 'available' && completedExams.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="section-title">آخر نتايجك</h2>
            {completedExams.length > 3 && <button type="button" onClick={() => setActiveTab('completed')} className="btn-ghost btn-sm">كل النتايج</button>}
          </div>
          <ul className="sheet divide-y divide-rule">
            {completedExams.slice(0, 3).map((att, i) => <ResultRow key={att.attemptId} index={i} att={att} onOpen={() => openResult(att.attemptId)} />)}
          </ul>
        </section>
      )}

      {/* ================= النتائج والشهادات ================= */}
      {!openAttemptId && activeTab === 'completed' && (
        completedExams.length === 0 ? (
          <EmptyState title="لسه مسلّمتش أي امتحان">أول ما تسلّم امتحان هتلاقي درجتك هنا.</EmptyState>
        ) : (
          <ul className="sheet divide-y divide-rule">
            {completedExams.map((att, i) => (
              <ResultRow
                index={i}
                key={att.attemptId}
                att={att}
                onOpen={() => openResult(att.attemptId)}
                onCertificate={() => setCertificateModal({ open: true, exam: att })}
              />
            ))}
          </ul>
        )
      )}

      {/* ================= بنك الأخطاء ================= */}
      {!openAttemptId && activeTab === 'errors' && (
        errorBank.length === 0 ? (
          <EmptyState title="بنك أخطائك فاضي">
            {completedExams.length === 0 ? 'أي سؤال تغلط فيه هتلاقيه هنا بإجابته الصح علشان تراجعه.' : completedExams.some((e) => e.ungraded > 0) ? 'لسه فيه إجابات بتتصحّح. أي سؤال تغلط فيه هينزل هنا.' : completedExams.some((e) => e.answersHidden)
              ? 'أسئلتك الغلط هتنزل هنا لما الإجابات الصح تظهر.'
              : 'كل إجاباتك في الامتحانات اللي فاتت كانت صح.'}
          </EmptyState>
        ) : (
          <div className="space-y-4">
            {availableSubjects.length > 2 && (
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none" role="group" aria-label="فلترة بالمادة">
                {availableSubjects.map((subj) => {
                  const active = errorSubjectFilter === subj;
                  const count = subj === 'ALL' ? errorBank.length : errorBank.filter(e => e.subject === subj).length;
                  return (
                    <button
                      key={subj}
                      onClick={() => setErrorSubjectFilter(subj)}
                      aria-pressed={active}
                      className={`${active ? 'btn-ink' : 'btn-outline'} btn-sm`}
                    >
                      {subj === 'ALL' ? 'كل المواد' : subj}
                      <span className="tabular font-normal opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              {errorBank
                .filter(e => errorSubjectFilter === 'ALL' || e.subject === errorSubjectFilter)
                .map((errItem) => (
                  <QuestionReview
                    key={errItem.id}
                    item={errItem}
                    title={`سؤال ${errItem.questionIndex}، ${errItem.examTitle}`}
                    onExplain={() => handleRequestAiExplain(errItem)}
                    onAppeal={() => openAppeal(errItem)}
                    onChat={() => askTutor(errItem)}
                  />
                ))}
            </div>
          </div>
        )
      )}

      {/* ================= سداد المصاريف ================= */}
      {!openAttemptId && activeTab === 'payments' && <StudentPayments fees={fees} onReload={onFeesReload} />}

      {/* ================= شرح السؤال بالذكاء الاصطناعي ================= */}
      {aiModal.open && (
        <Modal onClose={closeAi} label="شرح السؤال" className="sm:max-w-lg space-y-5">
          <ModalHeader
            title="شرح السؤال"
            description={aiModal.data && [
              aiModal.data.questionNumber && `سؤال ${aiModal.data.questionNumber}`,
              aiModal.data.subject,
              aiModal.data.exam,
            ].filter(Boolean).join('، ')}
            onClose={closeAi}
          />

          {aiModal.loading ? (
            <div className="space-y-3 pb-4" role="status">
              <p className="text-sm text-ink-600">بنجهّز شرح خطوة بخطوة للسؤال ده…</p>
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-4 w-5/6" />
              <div className="skeleton h-20 w-full" />
            </div>
          ) : (
            <div className="space-y-5 text-sm">
              <section>
                <h3 className="font-semibold text-pen">ليه إجابتك (<MathText>{aiModal.data?.studentChoice}</MathText>) مش صح</h3>
                <p className="mt-1 text-ink-700"><MathText>{aiModal.data?.analysis}</MathText></p>
              </section>

              <section>
                <h3 className="font-semibold text-grade">إزاي توصل للإجابة (<MathText>{aiModal.data?.correctChoice}</MathText>)</h3>
                <ol className="mt-2 space-y-2 list-decimal pr-5 marker:text-ink-500 marker:font-semibold text-ink-700">
                  {aiModal.data?.steps?.map((step, idx) => <li key={idx} className="pr-1"><MathText>{step}</MathText></li>)}
                </ol>
              </section>

              {aiModal.data?.goldenRule && <p className="note note-grade"><MathText>{aiModal.data.goldenRule}</MathText></p>}
              {aiModal.data?.examTip && <p className="text-ink-600">{aiModal.data.examTip}</p>}

              <button
                onClick={() => {
                  const ctx = {
                    questionIndex: aiModal.data?.questionNumber || 1,
                    questionText: aiModal.data?.questionText || 'سؤال في ' + (aiModal.data?.subject || 'المادة'),
                    studentAnswer: aiModal.data?.studentChoice || 'فارغ',
                    correctAnswer: aiModal.data?.correctChoice || 'غير محدد',
                    explanation: aiModal.data?.analysis || aiModal.data?.goldenRule || '',
                    subject: aiModal.data?.subject || 'مادة عامة',
                    examTitle: aiModal.data?.exam || 'الامتحان'
                  };
                  closeAi();
                  if (onOpenChatWithQuestion) {
                    onOpenChatWithQuestion(ctx);
                  }
                }}
                className="btn-outline w-full"
              >
                <MessageSquare className="w-4 h-4" />
                كمّل السؤال مع مستر كَنترول
              </button>
            </div>
          )}
        </Modal>
      )}

      {/* ================= شهادة التقدير ================= */}
      {certificateModal.open && certificateModal.exam && (
        <Modal onClose={closeCertificate} label="شهادة التفوق" className="sm:max-w-xl">
          <PrintDocument>
            <PrintableCertificate
              studentName={student.name}
              examTitle={certificateModal.exam.examTitle}
              score={certificateModal.exam.score}
              totalDegree={certificateModal.exam.totalDegree}
              percentage={certificateModal.exam.percentage}
              teacherName={certificateModal.exam.teacherName}
              date={certificateModal.exam.submittedAt}
            />
          </PrintDocument>
          <Certificate
            studentName={student.name}
            examTitle={certificateModal.exam.examTitle}
            score={certificateModal.exam.score}
            totalDegree={certificateModal.exam.totalDegree}
            percentage={certificateModal.exam.percentage}
            teacherName={certificateModal.exam.teacherName}
            date={certificateModal.exam.submittedAt}
          />
          <div className="mt-4 flex gap-2">
            <button onClick={() => window.print()} className="btn-primary flex-1">
              <Printer className="w-4 h-4" />
              اطبع الشهادة
            </button>
            <button onClick={closeCertificate} className="btn-outline flex-1">إغلاق</button>
          </div>
        </Modal>
      )}

      {/* ================= طلب مراجعة الدرجة ================= */}
      {appealModal.open && appealModal.item && (
        <Modal onClose={closeAppeal} label="طلب مراجعة الدرجة" className="sm:max-w-lg">
          <form onSubmit={handleSubmitAppeal} className="space-y-5">
            <ModalHeader
              title="اطلب مراجعة الدرجة"
              description={`سؤال ${appealModal.item.questionIndex}، ${appealModal.item.examTitle}`}
              onClose={closeAppeal}
            />
            <p className="note">
              <span className="block text-xs text-ink-500">إجابتك المسجلة</span>
              <MathText>{answerText(appealModal.item.studentAnswer, appealModal.item.hasAnswerPhoto)}</MathText>
            </p>
            <div>
              <label htmlFor="appeal-note" className="field-label">سبب الطلب (اختياري)</label>
              <textarea
                id="appeal-note"
                value={appealModal.note}
                onChange={(e) => setAppealModal(prev => ({ ...prev, note: e.target.value }))}
                placeholder="مثال: كتبت نفس المعنى بس بمصطلح تاني"
                rows={4}
                className="field resize-none"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={appealModal.submitting} className="btn-primary flex-1">
                {appealModal.submitting ? 'بنبعت الطلب…' : 'ابعت الطلب للمعلم'}
              </button>
              <button type="button" onClick={closeAppeal} className="btn-outline">إلغاء</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="جارٍ تحميل حسابك" className="space-y-6">
      <div className="skeleton h-24 w-full rounded-sheet" />
      <div className="skeleton h-28 w-full rounded-sheet" />
      <div className="skeleton h-28 w-full rounded-sheet" />
    </div>
  );
}

function EmptyState({ title, children }) {
  return (
    <div className="sheet px-6 py-12 text-center">
      <CheckCircle2 className="w-8 h-8 text-grade mx-auto" strokeWidth={1.75} />
      <h3 className="mt-3 text-base font-bold text-ink">{title}</h3>
      <p className="mt-1 text-sm text-ink-600 max-w-md mx-auto">{children}</p>
    </div>
  );
}

/** امتحان مسلّم: الدرجة أو حالتها، والدخول لتفاصيله */
function ResultRow({ att, index, onOpen, onCertificate }) {
  const waiting = att.ungraded > 0;
  const tone = waiting ? 'border-ink-300 text-ink-500' : att.percentage >= 85 ? 'bg-grade-100 border-grade text-grade-700' : att.percentage >= 50 ? 'bg-warn-100 border-warn-400 text-warn-700' : 'bg-pen-100 border-pen text-pen-700';
  return (
    <li style={{ '--n': Math.min(index, 8) }} className="t-row p-4 sm:px-5 grid grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3">
      <span className={`t-score tabular ${tone}`}>
        {waiting ? <Clock className="w-5 h-5" aria-hidden="true" /> : `${att.percentage}%`}
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-ink break-words">{att.examTitle}</h3>
        <p className="text-xs text-ink-500">
          {[att.subject, new Date(att.submittedAt).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })].filter(Boolean).join('، ')}
        </p>
        {att.answersHidden && <p className="mt-1 text-xs text-ink-600">{!waiting && !att.pendingReview && 'امتحانك اتصحّح. '}{answersWhen(att.answersAt)}</p>}
        {att.pendingReview > 0 && !att.ungraded && <p className="mt-1 text-xs text-warn-700">درجة مبدئية، المدرس لسه هيراجع {answersLabel(att.pendingReview)}.</p>}
      </div>
      <div className="col-span-2 sm:col-span-1 flex items-center justify-end flex-wrap gap-2">
        <p className="ml-auto sm:ml-3 tabular text-sm text-ink-500">
          {waiting ? gradingLabel(att) : <><span className="text-lg font-bold text-ink">{att.score}</span> من {att.totalDegree}</>}
        </p>
        {att.isHonorRoll && onCertificate && (
          <button type="button" onClick={onCertificate} className="btn-ghost btn-sm">
            <Trophy className="w-4 h-4" />
            الشهادة
          </button>
        )}
        <button type="button" onClick={onOpen} className="btn-outline btn-sm" aria-label={`${att.answersHidden ? 'شوف إجاباتك' : 'شوف الصح والغلط'} في ${att.examTitle}`}>
          {att.answersHidden ? 'شوف إجاباتك' : 'الصح والغلط'}
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
}
