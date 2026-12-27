import React, { useState, useEffect } from 'react';
import { examsLabel, marksLabel, minutesLabel, questionsLabel } from '../utils/arabicCount';
import {
  ArrowLeft, Check, CheckCircle2, Clock, Copy, CreditCard, MessageSquare, Printer, Smartphone, Sparkles, Trophy,
} from 'lucide-react';
import { studentAPI, BACKEND_URL } from '../services/api';
import { PageHeader } from './AppShell';
import Certificate from './Certificate';
import Modal, { ModalHeader } from './Modal';
import { notify } from './Feedback';
import PrintDocument from './PrintDocument';
import { PrintableCertificate } from './PrintableResults';
import { answersNote, formatDeadline } from '../utils/examDates';

export const TAB_TITLES = {
  available: 'امتحاناتك المفتوحة',
  completed: 'نتايجك وشهاداتك',
  errors: 'بنك أخطائك',
  payments: 'سداد المصاريف',
};

const TAB_HINTS = {
  completed: 'كل امتحان سلّمته بدرجته، والشهادة لو جبت 85% أو أكتر.',
  errors: 'الأسئلة اللي غلطت فيها في كل امتحاناتك. راجعها قبل الامتحان الجاي.',
  payments: 'حوّل للمعلم مباشرة، من غير عمولة.',
};

export default function StudentDashboard({ onStartExam, onLogout, onOpenChatWithQuestion, activeTab: controlledTab, onTabChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  // التبويب يتحكم فيه شريط التنقل في الصفحة الأم، مع حالة داخلية احتياطية
  const [innerTab, setInnerTab] = useState('available'); // 'available' | 'completed' | 'errors' | 'payments'
  const activeTab = controlledTab ?? innerTab;
  const setActiveTab = (t) => (onTabChange ? onTabChange(t) : setInnerTab(t));
  const [directCode, setDirectCode] = useState('');
  const [errorSubjectFilter, setErrorSubjectFilter] = useState('ALL');
  const [copiedAccount, setCopiedAccount] = useState('');
  
  // Modals state
  const [aiModal, setAiModal] = useState({ open: false, loading: false, data: null });
  const [certificateModal, setCertificateModal] = useState({ open: false, exam: null });
  const [appealModal, setAppealModal] = useState({ open: false, item: null, note: '', submitting: false });

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await studentAPI.getDashboard();
      setData(res.data);
      // إذا لم تكن هناك امتحانات مفتوحة وفيه امتحانات مكتملة، نفتح تبويب النتائج تلقائياً
      if ((!res.data.availableExams || res.data.availableExams.length === 0) && res.data.completedExams && res.data.completedExams.length > 0) {
        setActiveTab('completed');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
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
      await loadDashboard();
    } catch (err) {
      notify(err.response?.data?.error || 'تعذر إرسال طلب المراجعة حالياً', 'error');
      setAppealModal(prev => ({ ...prev, submitting: false }));
    }
  };

  const handleDirectCodeSubmit = (e) => {
    e.preventDefault();
    if (!directCode.trim()) return;
    onStartExam(directCode.trim().toUpperCase(), data?.student?.name || '');
  };

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedAccount(key);
    setTimeout(() => setCopiedAccount(''), 2000);
  };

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

  const { student, availableExams = [], completedExams = [], errorBank = [], stats } = data;
  const honorExamsCount = completedExams.filter(e => e.isHonorRoll).length;
  const firstName = student.name ? student.name.trim().split(/\s+/)[0] : 'يا بطل';
  const availableSubjects = ['ALL', ...new Set(errorBank.map(e => e.subject).filter(Boolean))];
  const closeAi = () => setAiModal({ open: false, loading: false, data: null });
  const closeCertificate = () => setCertificateModal({ open: false, exam: null });
  const closeAppeal = () => setAppealModal({ open: false, item: null, note: '', submitting: false });
  const paymentTeachers = data.teachersPaymentInfo && data.teachersPaymentInfo.length > 0
    ? data.teachersPaymentInfo
    : [{
        teacherName: student.teacherName,
        centerName: student.centerName,
        subject: student.subject,
        phone: student.group?.teacher?.phone,
        ...(student.teacherPaymentInfo || {})
      }];

  return (
    <div className="space-y-6 text-right">

      {/* الترحيب + كود الامتحان + الأرقام: في الصفحة الأولى بس، علشان باقي التبويبات تبدأ بمحتواها */}
      {activeTab === 'available' ? (
        <PageHeader
          title={`أهلاً يا ${firstName}`}
          description={
            availableExams.length
              ? `عندك ${examsLabel(availableExams.length)} مستنيك.`
              : 'مفيش امتحانات مفتوحة دلوقتي. لو معاك كود اكتبه هنا.'
          }
          stats={[
            { label: 'امتحانات خلّصتها', value: stats.totalExamsTaken },
            { label: 'متوسط درجاتك', value: `${stats.averagePercentage}%`, tone: 'text-grade' },
            { label: 'أسئلة للمراجعة', value: stats.totalErrorsToRevise },
            { label: 'شهادات التفوق', value: honorExamsCount },
          ]}
        >
          <form onSubmit={handleDirectCodeSubmit} className="mt-5 flex gap-2 max-w-lg">
            <label htmlFor="sd-code" className="sr-only">كود الامتحان</label>
            <input
              id="sd-code"
              type="text"
              placeholder="كود الامتحان"
              value={directCode}
              onChange={(e) => setDirectCode(e.target.value)}
              className="field flex-1 min-w-0 uppercase tracking-[0.12em] placeholder:tracking-normal"
              autoComplete="off"
            />
            <button type="submit" disabled={!directCode.trim()} className="btn-primary">
              ادخل الامتحان
            </button>
          </form>
        </PageHeader>
      ) : (
        <PageHeader title={TAB_TITLES[activeTab]} description={TAB_HINTS[activeTab]} />
      )}

      {/* ================= الامتحانات المفتوحة ================= */}
      {activeTab === 'available' && (
        <section className="space-y-3">
          <h2 className="section-title">{TAB_TITLES.available}</h2>
          {availableExams.length === 0 ? (
            <EmptyState title="خلّصت كل الامتحانات المتاحة">
              لما المدرس ينزّل امتحان جديد هتلاقيه هنا. لحد وقتها راجع الأسئلة اللي في بنك أخطائك.
            </EmptyState>
          ) : (
            availableExams.map((exam) => (
              <article key={exam.id} className="sheet p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                <button onClick={() => onStartExam(exam.code, student.name)} className="btn-primary">
                  ابدأ الامتحان
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </article>
            ))
          )}
        </section>
      )}

      {/* ================= النتائج والشهادات ================= */}
      {activeTab === 'completed' && (
        completedExams.length === 0 ? (
          <EmptyState title="لسه مسلّمتش أي امتحان">أول ما تسلّم امتحان هتلاقي درجتك هنا.</EmptyState>
        ) : (
          <ul className="sheet divide-y divide-rule">
            {completedExams.map((att) => (
              <li key={att.attemptId} className="p-4 sm:px-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <div className="min-w-0 flex-1 basis-48">
                  <h3 className="text-sm font-semibold text-ink">{att.examTitle}</h3>
                  <p className="text-xs text-ink-500">
                    {[att.subject, new Date(att.submittedAt).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })].filter(Boolean).join('، ')}
                  </p>
                  {att.answersHidden && <p className="mt-1 text-xs text-ink-600">{answersNote(att.answersAt)}</p>}
                </div>
                <p className="tabular text-sm text-ink-500">
                  <span className="text-lg font-bold text-ink">{att.score}</span> من {att.totalDegree}
                </p>
                <span className={`w-14 justify-center tabular ${att.percentage >= 85 ? 'chip-grade' : att.percentage >= 50 ? 'chip-warn' : 'chip-pen'}`}>
                  {att.percentage}%
                </span>
                {att.isHonorRoll && (
                  <button onClick={() => setCertificateModal({ open: true, exam: att })} className="btn-outline btn-sm">
                    <Trophy className="w-4 h-4" />
                    شهادة التفوق
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      )}

      {/* ================= بنك الأخطاء ================= */}
      {activeTab === 'errors' && (
        errorBank.length === 0 ? (
          <EmptyState title="بنك أخطائك فاضي">
            {completedExams.some((e) => e.answersHidden)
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
                  <ErrorCard
                    key={errItem.id}
                    item={errItem}
                    onExplain={() => handleRequestAiExplain(errItem)}
                    onAppeal={() => setAppealModal({ open: true, item: errItem, note: '', submitting: false })}
                    onChat={() => onOpenChatWithQuestion?.({
                      questionIndex: errItem.questionIndex || errItem.questionNumber || 1,
                      questionText: errItem.questionText || errItem.question || 'سؤال في ' + (errItem.subject || 'المادة'),
                      studentAnswer: errItem.studentAnswer || 'فارغ',
                      correctAnswer: errItem.correctAnswer || 'غير محدد',
                      explanation: errItem.explanation || 'راجع المفهوم مع معلمك',
                      subject: errItem.subject || 'مادة عامة',
                      examTitle: errItem.examTitle || errItem.exam || 'الامتحان'
                    })}
                  />
                ))}
            </div>
          </div>
        )
      )}

      {/* ================= سداد المصاريف ================= */}
      {activeTab === 'payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {paymentTeachers.map((tPay, idx) => (
            <section key={idx} className="sheet p-4 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-ink">{tPay.teacherName || 'المعلم'}</h2>
                  <p className="text-xs text-ink-500">{[tPay.subject, tPay.centerName].filter(Boolean).join('، ')}</p>
                </div>
                {tPay.pricePerStudent && (
                  <p className="shrink-0 text-left">
                    <span className="block text-xs text-ink-500">الاشتراك الشهري</span>
                    <span className="text-base font-bold text-ink tabular">{tPay.pricePerStudent} ج.م</span>
                  </p>
                )}
              </div>

              <dl className="mt-4 divide-y divide-rule border-y border-rule">
                <AccountRow
                  icon={CreditCard}
                  label="انستاباي"
                  value={tPay.instapayHandle}
                  copied={copiedAccount === `instapay-${idx}`}
                  onCopy={() => handleCopy(tPay.instapayHandle, `instapay-${idx}`)}
                />
                <AccountRow
                  icon={Smartphone}
                  label="فودافون كاش"
                  value={tPay.vodafoneCash}
                  copied={copiedAccount === `vodafone-${idx}`}
                  onCopy={() => handleCopy(tPay.vodafoneCash, `vodafone-${idx}`)}
                />
              </dl>

              {tPay.paymentInstructions && (
                <p className="mt-4 text-sm text-ink-700 whitespace-pre-line">
                  <span className="block text-xs text-ink-500">تعليمات المعلم</span>
                  {tPay.paymentInstructions}
                </p>
              )}
              {!tPay.instapayHandle && !tPay.vodafoneCash && (
                <p className="mt-4 text-sm text-ink-600">
                  كلّم المعلم {tPay.phone ? <span dir="ltr">{tPay.phone}</span> : ''} علشان تعرف طريقة السداد.
                </p>
              )}
            </section>
          ))}
        </div>
      )}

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
                <h3 className="font-semibold text-pen">ليه إجابتك ({aiModal.data?.studentChoice}) مش صح</h3>
                <p className="mt-1 text-ink-700">{aiModal.data?.analysis}</p>
              </section>

              <section>
                <h3 className="font-semibold text-grade">إزاي توصل للإجابة ({aiModal.data?.correctChoice})</h3>
                <ol className="mt-2 space-y-2 list-decimal pr-5 marker:text-ink-500 marker:font-semibold text-ink-700">
                  {aiModal.data?.steps?.map((step, idx) => <li key={idx} className="pr-1">{step}</li>)}
                </ol>
              </section>

              {aiModal.data?.goldenRule && <p className="note note-grade">{aiModal.data.goldenRule}</p>}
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
              {appealModal.item.studentAnswer || 'فارغ'}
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
      <div className="space-y-3">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-4 w-64" />
      </div>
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

function AccountRow({ icon: Icon, label, value, copied, onCopy }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon className="w-5 h-5 text-ink-500 shrink-0" />
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-ink-500">{label}</dt>
        <dd className={`text-sm break-all ${value ? 'font-semibold text-ink' : 'text-ink-500'}`}>
          {value ? <bdi dir="ltr">{value}</bdi> : 'المعلم لسه مضافش الحساب'}
        </dd>
      </div>
      {value && (
        <button type="button" onClick={onCopy} className="btn-outline btn-sm">
          {copied ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
          {copied ? 'اتنسخ' : 'انسخ'}
        </button>
      )}
    </div>
  );
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

function ErrorCard({ item, onExplain, onAppeal, onChat }) {
  // الاختيارات ممكن تيجي مصفوفة (مفاتيحها أرقام) أو كائن بالحروف
  const options = Object.entries(item.options && typeof item.options === 'object' ? item.options : {})
    .filter(([, value]) => value)
    .map(([key, value]) => ({ letter: /^\d+$/.test(key) ? OPTION_LETTERS[key] : key, value }));
  const hasText = item.questionText && item.questionText !== `السؤال ${item.questionIndex}`;

  return (
    <article className="sheet p-4 sm:p-5">
      <p className="text-xs text-ink-500">سؤال {item.questionIndex}، {item.examTitle}</p>
      {hasText && <h3 className="mt-1 text-sm font-semibold text-ink">{item.questionText}</h3>}
      {item.imageUrl && (
        <img
          src={item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:') ? item.imageUrl : `${BACKEND_URL}${item.imageUrl}`}
          alt={`رسمة سؤال ${item.questionIndex}`}
          loading="lazy"
          className="mt-3 max-h-48 rounded-lg object-contain border border-rule"
        />
      )}

      {options.length > 0 ? (
        <ul className="mt-3 space-y-1.5 text-sm">
          {options.map(({ letter, value }) => {
            const correct = letter === item.correctAnswer;
            const chosen = letter === item.studentAnswer;
            return (
              <li key={letter} className="flex items-center gap-2.5">
                <span className={`bubble w-7 h-7 text-xs shrink-0 ${correct ? 'bubble-right' : chosen ? 'bubble-wrong' : ''}`}>{letter}</span>
                <span className={correct ? 'font-semibold text-ink' : 'text-ink-600'}>{value}</span>
                {correct && <span className="text-xs text-grade">الصح</span>}
                {chosen && !correct && <span className="text-xs text-pen">إجابتك</span>}
              </li>
            );
          })}
          {!item.studentAnswer && <li className="text-xs text-pen">سبت السؤال ده فاضي.</li>}
        </ul>
      ) : (
        <dl className="mt-3 space-y-2 text-sm">
          <div>
            <dt className="text-xs text-ink-500">إجابتك</dt>
            <dd className="text-pen font-medium">{item.studentAnswer || 'فارغ'}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">الإجابة الصحيحة</dt>
            <dd className="text-grade-700 font-medium">{item.correctAnswer}</dd>
          </div>
        </dl>
      )}

      {item.explanation && (
        <p className="mt-4 pt-3 border-t border-rule text-sm text-ink-600">
          <span className="font-semibold text-ink-700">توضيح المعلم: </span>{item.explanation}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={onExplain} className="btn-primary btn-sm">
          <Sparkles className="w-4 h-4" />
          اشرحلي السؤال
        </button>
        <button onClick={onChat} className="btn-outline btn-sm">
          <MessageSquare className="w-4 h-4" />
          اسأل مستر كَنترول
        </button>
        {!['PENDING', 'APPROVED', 'REJECTED'].includes(item.appealStatus) && (
          <button type="button" onClick={onAppeal} className="btn-ghost btn-sm">اطلب مراجعة الدرجة</button>
        )}
      </div>

      {item.appealStatus === 'PENDING' && (
        <p className="mt-3 text-xs text-warn-700 flex items-center gap-1.5"><Clock className="w-4 h-4" />طلب المراجعة عند المعلم.</p>
      )}
      {item.appealStatus === 'APPROVED' && (
        <p className="mt-3 text-xs text-grade-700 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          المعلم قبل الطلب، والدرجة بقت {item.degreeEarned || 0} من {item.maxDegree || item.degree || 1}.
        </p>
      )}
      {item.appealStatus === 'REJECTED' && <p className="mt-3 text-xs text-ink-600">المعلم راجع الطلب وأكّد الدرجة الأصلية.</p>}
    </article>
  );
}
