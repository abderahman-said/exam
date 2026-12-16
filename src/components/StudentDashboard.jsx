import React, { useState, useEffect } from 'react';
import { 
  Award, BookOpen, Clock, AlertCircle, CheckCircle, 
  HelpCircle, ArrowRight, UserCheck, Star, Trophy, Sparkles, LogOut, Bot,
  Key, Settings, ExternalLink, Hash, CheckCircle2, ChevronRight,
  ShieldCheck, Printer, Share2, Flame, TrendingUp, Layers, Compass, MessageSquare,
  ArrowLeft, CreditCard, Copy, Check, Smartphone
} from 'lucide-react';
import { studentAPI, BACKEND_URL } from '../services/api';
import { StatStrip, HeroBand } from './AppShell';

export const TAB_TITLES = {
  available: 'امتحاناتك المفتوحة',
  completed: 'نتايجك وشهاداتك',
  errors: 'بنك أخطائك',
  payments: 'سداد المصاريف',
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
      alert('تعذر جلب شرح الذكاء الاصطناعي حالياً');
      setAiModal({ open: false, loading: false, data: null });
    }
  };

  const handleSubmitAppeal = async (e) => {
    e.preventDefault();
    if (!appealModal.item?.id) return;
    try {
      setAppealModal(prev => ({ ...prev, submitting: true }));
      const res = await studentAPI.submitAppeal(appealModal.item.id, appealModal.note);
      alert(res.data.message || 'تم إرسال طلب المراجعة للمعلم بنجاح! 📩');
      setAppealModal({ open: false, item: null, note: '', submitting: false });
      await loadDashboard();
    } catch (err) {
      alert(err.response?.data?.error || 'تعذر إرسال طلب المراجعة حالياً');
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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-4 text-center">
        <div className="w-10 h-10 border-[3px] border-grade border-t-transparent rounded-full animate-spin"></div>
        <div className="space-y-1">
          <p className="text-base font-black text-ink">جاري تحميل حسابك الدراسي ودرجاتك...</p>
          <p className="text-xs text-ink-500">منظومة كَنترول الذكية للامتحانات</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { student, availableExams = [], completedExams = [], errorBank = [], stats } = data;
  const honorExamsCount = completedExams.filter(e => e.isHonorRoll).length;
  const firstName = student.name ? student.name.trim().split(/\s+/)[0] : 'يا بطل';
  const availableSubjects = ['ALL', ...new Set(errorBank.map(e => e.subject).filter(Boolean))];

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6 text-right pb-6">

      {/* ========================================================
          1. الرأس الكحلي: الترحيب + كود الامتحان + المؤشرات
      ======================================================== */}
      <HeroBand>
        <div className="flex flex-wrap gap-1.5">
          {student.enrolledGroups && student.enrolledGroups.length > 0 ? (
            student.enrolledGroups.map((eg, idx) => (
              <span key={idx} className="chip-ink">{eg.subject || 'مادة'} · {eg.teacherName}</span>
            ))
          ) : (
            <span className="chip-ink">{student.groupName} · {student.teacherName}</span>
          )}
          {stats.averagePercentage >= 85 && (
            <span className="chip-grade">
              <Trophy className="w-3.5 h-3.5" />
              من المتفوقين
            </span>
          )}
        </div>
        <h1 className="mt-3 font-display font-bold text-[26px] sm:text-[32px] leading-tight text-white">
          أهلاً يا {firstName}
        </h1>
        <p className="mt-1 text-[15px] text-ink-300">
          {availableExams.length
            ? `عندك ${availableExams.length} امتحان مستنيك.`
            : 'مفيش امتحانات مفتوحة دلوقتي. لو معاك كود اكتبه هنا.'}
        </p>

        <form onSubmit={handleDirectCodeSubmit} className="mt-5 flex gap-2">
          <label htmlFor="sd-code" className="sr-only">كود الامتحان</label>
          <div className="relative flex-1 min-w-0">
            <Hash className="w-4 h-4 text-ink-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="sd-code"
              type="text"
              placeholder="اكتب كود الامتحان"
              value={directCode}
              onChange={(e) => setDirectCode(e.target.value)}
              className="field h-12 rounded-2xl border-transparent pr-10 font-mono uppercase tracking-[0.15em] placeholder:font-sans placeholder:tracking-normal"
              autoComplete="off"
            />
          </div>
          <button type="submit" disabled={!directCode.trim()} className="btn-primary h-12 px-5 rounded-2xl shrink-0 disabled:opacity-60">
            ادخل
            <ArrowLeft className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-5">
          <StatStrip
            dark
            items={[
              { label: 'امتحانات خلّصتها', value: stats.totalExamsTaken, hint: 'امتحانات وواجبات مصحّحة' },
              { label: 'متوسط درجاتك', value: `${stats.averagePercentage}%`, tone: 'grade', hint: 'في كل الامتحانات' },
              { label: 'أسئلة للمراجعة', value: stats.totalErrorsToRevise, hint: 'في بنك أخطائك' },
              { label: 'شهادات التفوق', value: honorExamsCount, hint: '٨٥٪ أو أكثر' },
            ]}
          />
        </div>
      </HeroBand>

      {/* ========================================================
          2. عنوان القسم الحالي (التنقل في الشريط السفلي/الجانبي)
      ======================================================== */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="section-title">{TAB_TITLES[activeTab]}</h2>
        {activeTab === 'available' && availableExams.length > 0 && (
          <span className="chip-grade tabular">{availableExams.length} مفتوح</span>
        )}
      </div>

      {/* ========================================================
          5. تبويب 1: الامتحانات والواجبات المفتوحة للحل
      ======================================================== */}
      {activeTab === 'available' && (
        <div className="space-y-3 sm:space-y-4">
          {availableExams.length === 0 ? (
            <div className="bg-white rounded-xl sm:rounded-sheet p-6 sm:p-12 text-center border border-rule shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-sheet bg-grade-50 text-grade flex items-center justify-center mx-auto">
                <CheckCircle className="w-7 h-7 sm:w-10 sm:h-10" />
              </div>
              <h3 className="text-sm sm:text-base font-black text-ink">عاش يا بطل! لقد حللت كل الاختبارات المتاحة حالياً 🌟</h3>
              <p className="text-xs sm:text-xs text-ink-500 max-w-md mx-auto leading-relaxed">
                لا توجد امتحانات جديدة معلقة في مجموعاتك حالياً. يمكنك مراجعة أخطائك السابقة من تبويب "بنك أخطائي" للاستعداد لأي امتحان قادم.
              </p>
            </div>
          ) : (
            availableExams.map((exam) => (
              <div
                key={exam.id}
                className="bg-white p-4 sm:p-6 rounded-xl sm:rounded-sheet border border-rule hover:border-grade transition shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3.5 sm:gap-5 group"
              >
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs">
                    <span className="font-bold bg-grade-50 text-grade border border-grade-200 px-2 py-0.5 rounded-md sm:rounded-full text-[12px] sm:text-xs">
                      {exam.type === 'ANSWER_SHEET' ? 'ورقة إجابة (بابل شيت)' : 'أسئلة تفصيلية'}
                    </span>
                    
                    {exam.subject && (
                      <span className="font-bold bg-ink/10 text-ink px-2 py-0.5 rounded-md sm:rounded-full text-[12px] sm:text-xs">
                        مادة {exam.subject}
                      </span>
                    )}

                    {exam.teacherName && (
                      <span className="text-ink-500 font-medium text-[12px] sm:text-xs">
                        • المعلم: <strong>{exam.teacherName}</strong>
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-lg font-black text-ink group-hover:text-grade transition">
                    {exam.title}
                  </h3>

                  <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-xs text-ink-500 font-semibold">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-ink-500" />
                      {exam.durationMins} دقيقة
                    </span>
                    <span>• {exam.totalDegree} درجة</span>
                    <span>• {exam.questionsCount} سؤال</span>
                  </div>
                </div>

                <button
                  onClick={() => onStartExam(exam.code, student.name)}
                  className="w-full md:w-auto bg-grade hover:bg-grade-600 text-white px-5 sm:px-7 py-2.5 sm:py-3 rounded-xl sm:rounded-xl text-sm font-black shadow-xs transition flex items-center justify-center gap-2 shrink-0"
                >
                  <span>بدء حل الامتحان الآن</span>
                  <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ========================================================
          6. تبويب 2: سجل النتائج السابقة وشهادات التقدير
      ======================================================== */}
      {activeTab === 'completed' && (
        <div className="bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-6 shadow-xs space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-rule">
            <h3 className="text-xs sm:text-sm font-black text-ink">سجل الاختبارات المسلمة ({completedExams.length})</h3>
            <span className="text-[12px] sm:text-xs text-ink-500">مرصودة ومصححة تلقائياً</span>
          </div>

          {completedExams.length === 0 ? (
            <div className="py-8 sm:py-12 text-center text-ink-500 text-xs">
              لم تقم بتسليم أي امتحانات بعد. ادخل على "الامتحانات المتاحة" لبدء أول اختبار لك!
            </div>
          ) : (
            <div className="space-y-2.5 sm:space-y-3">
              {completedExams.map((att) => (
                <div
                  key={att.attemptId}
                  className="p-3 sm:p-5 rounded-xl sm:rounded-xl bg-paper/70 border border-rule hover:bg-white hover:border-rule-strong transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] sm:text-[12px] font-bold bg-ink text-white px-1.5 sm:px-2 py-0.5 rounded-md">
                        {att.subject || 'مادة'}
                      </span>
                      <h4 className="text-xs sm:text-sm font-black text-ink">{att.examTitle}</h4>
                    </div>
                    <p className="text-[12px] sm:text-xs text-ink-500 font-medium">
                      تم التسليم: {new Date(att.submittedAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                    
                    {/* الدرجة والنسبة */}
                    <div className="text-left">
                      <p className="text-sm sm:text-base font-black text-ink">
                        {att.score} <span className="text-[12px] sm:text-xs text-ink-500 font-medium">/ {att.totalDegree}</span>
                      </p>
                      <span className={`text-[12px] sm:text-[12px] font-black px-2 py-0.5 rounded-full inline-block ${
                        att.percentage >= 85
                          ? 'bg-grade-100 text-grade-700'
                          : att.percentage >= 50
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-pen-100 text-pen'
                      }`}>
                        {att.percentage}%
                      </span>
                    </div>

                    {/* زر شهادة التقدير إن كان متفوقاً */}
                    {att.isHonorRoll && (
                      <button
                        onClick={() => setCertificateModal({ open: true, exam: att })}
                        className="bg-amber-500 hover:bg-amber-600 text-white px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[12px] sm:text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      >
                        <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-100" />
                        <span>شهادة التفوق 🌟</span>
                      </button>
                    )}

                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          7. تبويب 3: بنك أخطائي الذكي (Smart Error Bank)
      ======================================================== */}
      {activeTab === 'errors' && (
        <div className="space-y-3 sm:space-y-4">
          
          {/* بانر إشعار حالة الذكاء الاصطناعي الحقيقي */}
          <div className="p-3.5 sm:p-5 bg-amber-50 border border-amber-200/80 rounded-xl sm:rounded-sheet shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <p className="text-xs sm:text-sm font-black text-amber-950">بنك أخطائك الشخصي الذكي</p>
                  <span className="text-[12px] sm:text-[12px] font-black bg-grade-100 text-grade-700 border border-grade-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
                    ✨ مدعوم بـ Google Gemini
                  </span>
                </div>
                <p className="text-[12px] sm:text-xs text-amber-900/80 leading-relaxed">
                  تجميع الأسئلة غير الموفقة لمذاكرتها قبل امتحانات نهاية العام بنظام الشرح التربوي بالذكاء الاصطناعي.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                if (onOpenChatWithQuestion) {
                  onOpenChatWithQuestion(null);
                }
              }}
              className="w-full sm:w-auto justify-center px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-xl bg-ink hover:bg-ink-800 text-white font-black text-sm sm:text-xs flex items-center gap-1.5 sm:gap-2 shrink-0 transition shadow-sm active:scale-95"
            >
              <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-grade-400" />
              <span>دردش مع مستر كَنترول 💬</span>
            </button>
          </div>

          {errorBank.length === 0 ? (
            <div className="bg-white rounded-xl sm:rounded-sheet p-6 sm:p-12 text-center border border-rule shadow-xs space-y-2.5 sm:space-y-3">
              <CheckCircle className="w-10 h-10 sm:w-14 sm:h-14 text-grade mx-auto" />
              <h3 className="text-sm sm:text-base font-black text-ink">ما شاء الله! بنك أخطائك فارغ تماماً 🎉</h3>
              <p className="text-xs sm:text-xs text-ink-500">كل إجاباتك في الامتحانات السابقة كانت صحيحة 100%.</p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              
              {/* شريط فلترة المواد */}
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 scrollbar-none">
                <span className="text-xs sm:text-xs font-bold text-ink-500 shrink-0">فلترة المادة:</span>
                {availableSubjects.map((subj) => {
                  const count = subj === 'ALL' ? errorBank.length : errorBank.filter(e => e.subject === subj).length;
                  return (
                    <button
                      key={subj}
                      onClick={() => setErrorSubjectFilter(subj)}
                      className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[12px] sm:text-xs font-bold transition shrink-0 flex items-center gap-1 sm:gap-1.5 ${
                        errorSubjectFilter === subj
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-white hover:bg-ink-100 text-ink-700 border border-rule'
                      }`}
                    >
                      <span>{subj === 'ALL' ? 'جميع المواد' : subj}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[12px] sm:text-[12px] ${
                        errorSubjectFilter === subj ? 'bg-amber-600 text-white' : 'bg-ink-100 text-ink-600'
                      }`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* شبكة كروت الأخطاء */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {errorBank
                  .filter(e => errorSubjectFilter === 'ALL' || e.subject === errorSubjectFilter)
                  .map((errItem) => (
                    <div
                      key={errItem.id}
                      className="bg-white p-3.5 sm:p-5 rounded-xl sm:rounded-sheet border border-rule shadow-xs space-y-2.5 sm:space-y-3 hover:border-amber-300 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                          <span className="text-[12px] sm:text-[12px] font-bold bg-ink text-white px-1.5 sm:px-2 py-0.5 rounded-md">
                            {errItem.subject || 'مادة عامة'}
                          </span>
                          <span className="text-[12px] sm:text-[12px] font-medium bg-ink-100 text-ink-600 px-1.5 sm:px-2 py-0.5 rounded-full truncate max-w-[120px] sm:max-w-[140px]" title={errItem.examTitle}>
                            {errItem.examTitle}
                          </span>
                        </div>
                        <span className="text-xs sm:text-xs font-black text-ink shrink-0">
                          سؤال ({errItem.questionIndex})
                        </span>
                      </div>

                      {/* نص السؤال إن وجد */}
                      {errItem.questionText && errItem.questionText !== `السؤال ${errItem.questionIndex}` && (
                        <div className="p-2.5 bg-paper/80 rounded-xl border border-rule text-xs font-bold text-ink leading-relaxed text-right">
                          <p>{errItem.questionText}</p>
                          {errItem.imageUrl && (
                            <div className="mt-2 pt-2 border-t border-rule">
                              <img
                                src={errItem.imageUrl.startsWith('http') || errItem.imageUrl.startsWith('data:') ? errItem.imageUrl : `${BACKEND_URL}${errItem.imageUrl}`}
                                alt={`رسمة سؤال ${errItem.questionIndex}`}
                                className="max-h-36 rounded-lg object-contain bg-white border border-rule p-1 mx-auto"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* خيارات السؤال إذا كانت متوفرة */}
                      {errItem.options && typeof errItem.options === 'object' && Object.keys(errItem.options).length > 0 && (
                        <div className="grid grid-cols-2 gap-1.5 text-[12px] sm:text-xs font-bold">
                          {Object.entries(errItem.options).map(([optKey, optVal]) => {
                            if (!optVal) return null;
                            const isCorrect = optKey === errItem.correctAnswer;
                            const isStudentChoice = optKey === errItem.studentAnswer;
                            return (
                              <div
                                key={optKey}
                                className={`p-1.5 rounded-lg border flex items-center gap-1.5 ${
                                  isCorrect
                                    ? 'bg-grade-50 border-grade-200 text-grade-700 font-black'
                                    : isStudentChoice
                                    ? 'bg-pen-100 border-pen/30 text-pen'
                                    : 'bg-paper/50 border-rule text-ink-600'
                                }`}
                              >
                                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[12px] shrink-0 ${
                                  isCorrect ? 'bg-grade text-white' : isStudentChoice ? 'bg-pen text-white' : 'bg-ink-200 text-ink-700'
                                }`}>
                                  {optKey}
                                </span>
                                <span className="truncate">{optVal}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* مقارنة الإجابة */}
                      <div className="flex items-center justify-around py-2 px-2 bg-paper rounded-xl sm:rounded-xl border border-rule text-xs sm:text-xs font-bold">
                        <div className="flex items-center gap-1.5">
                          <span className="text-ink-500">إجابتك:</span>
                          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-pen-100 text-pen inline-flex items-center justify-center font-black text-xs">
                            {errItem.studentAnswer || 'فارغ'}
                          </span>
                        </div>

                        <div className="w-px h-5 sm:h-6 bg-ink-200" />

                        <div className="flex items-center gap-1.5">
                          <span className="text-ink-500">الإجابة الصحيحة:</span>
                          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-grade-100 text-grade inline-flex items-center justify-center font-black text-xs">
                            {errItem.correctAnswer}
                          </span>
                        </div>
                      </div>

                      <p className="text-[12px] sm:text-xs text-ink-600 leading-relaxed bg-paper/60 p-2 sm:p-2.5 rounded-xl border border-rule">
                        💡 <strong>توضيح المعلم:</strong> {errItem.explanation}
                      </p>

                      {/* حالة التظلم وإعادة المراجعة */}
                      {errItem.appealStatus === 'PENDING' ? (
                        <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                          <span className="text-amber-900 font-bold flex items-center gap-1.5 text-xs">
                            <Clock className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                            <span>طلب المراجعة قيد فحص المعلم ⏳</span>
                          </span>
                          <span className="text-[12px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md font-black">
                            معلق
                          </span>
                        </div>
                      ) : errItem.appealStatus === 'APPROVED' ? (
                        <div className="p-2 bg-grade-50 border border-grade-200 rounded-xl flex items-center justify-between text-xs">
                          <span className="text-grade-700 font-black flex items-center gap-1.5 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5 text-grade-700" />
                            <span>تم قبول المراجعة وتعديل الدرجة ({errItem.degreeEarned || 0} / {errItem.maxDegree || 1}) ✓</span>
                          </span>
                        </div>
                      ) : errItem.appealStatus === 'REJECTED' ? (
                        <div className="p-2 bg-ink-100 border border-rule rounded-xl flex items-center justify-between text-xs">
                          <span className="text-ink-700 font-bold text-xs">
                            تم تأكيد التقييم الأصلي من قِبل المعلم
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAppealModal({ open: true, item: errItem, note: '', submitting: false })}
                          className="w-full py-1.5 px-2 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 rounded-xl text-[12px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition"
                        >
                          <span>📩 تقديم طلب مراجعة وتظلم للمعلم</span>
                        </button>
                      )}

                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <button
                          onClick={() => handleRequestAiExplain(errItem)}
                          className="w-full bg-grade hover:from-teal-700 hover:to-grade-600 text-white py-2 sm:py-2.5 px-2 rounded-xl text-[12px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-2 shadow-xs transition"
                        >
                          <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          <span>🤖 تحليل فوري</span>
                        </button>

                        <button
                          onClick={() => {
                            if (onOpenChatWithQuestion) {
                              onOpenChatWithQuestion({
                                questionIndex: errItem.questionIndex || errItem.questionNumber || 1,
                                questionText: errItem.questionText || errItem.question || 'سؤال في ' + (errItem.subject || 'المادة'),
                                studentAnswer: errItem.studentAnswer || 'فارغ',
                                correctAnswer: errItem.correctAnswer || 'غير محدد',
                                explanation: errItem.explanation || 'راجع المفهوم مع معلمك',
                                subject: errItem.subject || 'مادة عامة',
                                examTitle: errItem.examTitle || errItem.exam || 'الامتحان'
                              });
                            }
                          }}
                          className="w-full bg-ink hover:bg-ink-800 text-white py-2 sm:py-2.5 px-2 rounded-xl text-[12px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-2 shadow-xs transition"
                        >
                          <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-grade-400" />
                          <span>💬 اسأل مستر كَنترول</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          8. تبويب 4: سداد مصاريف الدروس للمعلم (انستاباي / فودافون كاش)
      ======================================================== */}
      {activeTab === 'payments' && (
        <div className="space-y-4 sm:space-y-6">
          <div className="p-4 sm:p-6 bg-ink text-white rounded-xl sm:rounded-sheet shadow-lift flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="bg-grade text-ink text-[12px] sm:text-[12px] font-black px-2 sm:px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <CreditCard className="w-3 h-3" /> سداد مباشر
                </span>
                <span className="text-xs sm:text-xs text-grade-400">فودافون كاش & انستاباي</span>
              </div>
              <h2 className="text-sm sm:text-xl font-black">طرق سداد مصاريف الدروس للمعلم</h2>
              <p className="text-[12px] sm:text-xs text-ink-300 mt-1 max-w-xl leading-relaxed">
                سدد مصاريفك واشتراك الامتحانات الشهرية مباشرة لمعلمك عبر المحفظة الإلكترونية أو تطبيق انستاباي بدون أي عمولة أو وسيط.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {(data.teachersPaymentInfo && data.teachersPaymentInfo.length > 0 
              ? data.teachersPaymentInfo 
              : [{
                  teacherName: student.teacherName,
                  centerName: student.centerName,
                  subject: student.subject,
                  phone: student.group?.teacher?.phone,
                  ...(student.teacherPaymentInfo || {})
                }]
            ).map((tPay, idx) => (
              <div key={idx} className="bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-6 shadow-xs space-y-3 sm:space-y-4">
                
                {/* رأس كارت المعلم */}
                <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-rule">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-xl bg-grade-50 text-grade flex items-center justify-center text-sm sm:text-lg font-black shrink-0 border border-grade-200">
                      {tPay.teacherName ? tPay.teacherName.charAt(0) : '👨‍🏫'}
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-ink">{tPay.teacherName || 'المعلم'}</h3>
                      <p className="text-[12px] sm:text-xs text-ink-500 font-bold">{tPay.subject || 'المادة الدراسية'} • {tPay.centerName || 'السنتر'}</p>
                    </div>
                  </div>

                  {tPay.pricePerStudent && (
                    <div className="text-left">
                      <span className="text-[12px] sm:text-[12px] font-bold text-ink-500 block">الاشتراك الشهري</span>
                      <span className="text-xs sm:text-sm font-black text-grade">{tPay.pricePerStudent} ج.م</span>
                    </div>
                  )}
                </div>

                {/* بيانات وسائل التحويل */}
                <div className="space-y-2.5 sm:space-y-3">
                  
                  {/* انستاباي */}
                  <div className="p-2.5 sm:p-3.5 bg-purple-50/50 rounded-xl sm:rounded-xl border border-purple-100 space-y-1 sm:space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-xs font-bold text-purple-950">
                      <span className="flex items-center gap-1 sm:gap-1.5">
                        <span className="text-xs sm:text-sm">⚡</span>
                        <span>انستاباي (InstaPay):</span>
                      </span>
                      {tPay.instapayHandle ? (
                        <button
                          type="button"
                          onClick={() => handleCopy(tPay.instapayHandle, `instapay-${idx}`)}
                          className="text-[12px] sm:text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1 bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-purple-200 shadow-2xs cursor-pointer"
                        >
                          {copiedAccount === `instapay-${idx}` ? (
                            <>
                              <Check className="w-3 h-3 text-grade-700" />
                              <span className="text-grade-700">تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>نسخ الحساب</span>
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                    <div className="font-mono text-xs sm:text-xs font-black text-purple-900 bg-white p-1.5 sm:p-2 rounded-lg sm:rounded-xl border border-purple-100">
                      {tPay.instapayHandle || 'لم يتم تعيين حساب انستاباي من قِبل المعلم'}
                    </div>
                  </div>

                  {/* فودافون كاش */}
                  <div className="p-2.5 sm:p-3.5 bg-pen-100 rounded-xl sm:rounded-xl border border-pen/30 space-y-1 sm:space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-xs font-bold text-red-950">
                      <span className="flex items-center gap-1 sm:gap-1.5">
                        <span className="text-xs sm:text-sm">📱</span>
                        <span>فودافون كاش (Vodafone):</span>
                      </span>
                      {tPay.vodafoneCash ? (
                        <button
                          type="button"
                          onClick={() => handleCopy(tPay.vodafoneCash, `vodafone-${idx}`)}
                          className="text-[12px] sm:text-xs font-bold text-pen hover:text-pen flex items-center gap-1 bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-pen/30 shadow-2xs cursor-pointer"
                        >
                          {copiedAccount === `vodafone-${idx}` ? (
                            <>
                              <Check className="w-3 h-3 text-grade-700" />
                              <span className="text-grade-700">تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>نسخ الرقم</span>
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                    <div className="font-mono text-xs sm:text-xs font-black text-pen bg-white p-1.5 sm:p-2 rounded-lg sm:rounded-xl border border-pen/30">
                      {tPay.vodafoneCash || 'لم يتم تعيين رقم فودافون كاش من قِبل المعلم'}
                    </div>
                  </div>

                  {/* تعليمات المعلم */}
                  {tPay.paymentInstructions && (
                    <div className="p-2.5 bg-paper rounded-xl border border-rule text-[12px] sm:text-xs text-ink-700 font-bold space-y-0.5">
                      <p className="text-[12px] text-ink-500 font-black">تعليمات المعلم عند السداد:</p>
                      <p className="leading-relaxed">{tPay.paymentInstructions}</p>
                    </div>
                  )}

                  {!tPay.instapayHandle && !tPay.vodafoneCash && (
                    <p className="text-xs sm:text-xs text-ink-500 font-bold text-center py-1">
                      تواصل مع المعلم هاتفياً {tPay.phone ? `(${tPay.phone})` : ''} لمعرفة طرق السداد المعتمدة.
                    </p>
                  )}

                </div>

              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
          9. نافذة الشرح بالذكاء الاصطناعي (AI Tutor Modal)
      ======================================================== */}
      {aiModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-xl sm:rounded-sheet p-4 sm:p-6 max-w-lg w-full space-y-3 sm:space-y-4 max-h-[88vh] overflow-y-auto shadow-lift">
            
            <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-rule">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-xl bg-ink text-white flex items-center justify-center shadow-sm">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs sm:text-sm font-black text-ink">المعلم الذكي (AI Tutor)</h3>
                  </div>
                  <p className="text-[12px] sm:text-[12px] text-ink-500 font-medium">
                    تحليل السؤال رقم ({aiModal.data?.questionNumber || ''}) • {aiModal.data?.subject ? `مادة ${aiModal.data?.subject}` : ''} • {aiModal.data?.exam || ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAiModal({ open: false, loading: false, data: null })}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-ink-100 hover:bg-ink-200 text-ink-500 flex items-center justify-center text-xs font-bold transition"
              >
                ✕
              </button>
            </div>

            {aiModal.loading ? (
              <div className="py-10 sm:py-14 text-center space-y-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 border-4 border-grade border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs sm:text-xs font-bold text-ink-600">Google Gemini AI يحلل السؤال ويبني خطوات الشرح المخصصة لك...</p>
              </div>
            ) : (
              <div className="space-y-3 sm:space-y-4 text-xs sm:text-xs">
                
                {/* 1. تحليل الخطأ والفخ */}
                <div className="p-3 sm:p-4 bg-pen-100 border border-red-200/80 rounded-xl sm:rounded-xl space-y-1">
                  <p className="font-bold text-pen flex items-center gap-1">
                    <span>🔍 تحليل الفخ: لماذا خيارك ({aiModal.data?.studentChoice}) كان غير دقيق؟</span>
                  </p>
                  <p className="text-ink-700 leading-relaxed font-medium">{aiModal.data?.analysis}</p>
                </div>

                {/* 2. خطوات الحل النموذجي */}
                <div className="p-3 sm:p-4 bg-grade-50 border border-grade-200 rounded-xl sm:rounded-xl space-y-2">
                  <p className="font-bold text-grade flex items-center gap-1">
                    <span>✅ خطوات الوصول للإجابة النموذجية ({aiModal.data?.correctChoice}):</span>
                  </p>
                  <ul className="space-y-1.5 sm:space-y-2 text-ink-700">
                    {aiModal.data?.steps?.map((step, idx) => (
                      <li key={idx} className="leading-relaxed bg-white/70 p-2 rounded-lg sm:rounded-xl border border-grade-200">
                        {step}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3. القاعدة الذهبية */}
                <div className="p-3 sm:p-3.5 bg-amber-50 border border-amber-200 rounded-xl sm:rounded-xl text-amber-900 font-bold leading-relaxed">
                  {aiModal.data?.goldenRule}
                </div>

                {/* 4. نصيحة الامتحان */}
                <div className="p-3 sm:p-3.5 bg-ink-100 rounded-xl sm:rounded-xl text-ink-700 font-semibold leading-relaxed">
                  {aiModal.data?.examTip}
                </div>

                {/* 5. زر الانتقال للمناقشة والشات مع مستر كَنترول */}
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
                    setAiModal({ open: false, loading: false, data: null });
                    if (onOpenChatWithQuestion) {
                      onOpenChatWithQuestion(ctx);
                    }
                  }}
                  className="w-full bg-ink hover:bg-ink-800 text-white py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-grade-400" />
                  <span>💬 محتاج توضيح أكتر؟ افتح شات مباشر مع مستر كَنترول</span>
                </button>

              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          10. نافذة شهادة التقدير الإلكترونية الرسمية (Honor Certificate)
      ======================================================== */}
      {certificateModal.open && certificateModal.exam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-xl sm:rounded-sheet max-w-xl w-full p-4 sm:p-8 space-y-4 sm:space-y-6 shadow-lift border-4 border-amber-400 relative overflow-hidden text-center max-h-[90vh] overflow-y-auto">
            
            {/* زخرفة خلفية */}
            <div className="absolute top-0 right-0 w-24 sm:w-32 h-24 sm:h-32 bg-amber-100 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-24 sm:w-32 h-24 sm:h-32 bg-grade-100 rounded-full blur-2xl pointer-events-none" />

            <div className="flex items-center justify-between">
              <img src="/logo.png" alt="كَنترول" className="h-7 sm:h-9 w-auto object-contain" />
              <button
                onClick={() => setCertificateModal({ open: false, exam: null })}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-ink-100 hover:bg-ink-200 text-ink-500 flex items-center justify-center text-xs font-bold transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <span className="text-[12px] sm:text-xs font-black text-amber-600 bg-amber-50 border border-amber-300 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full uppercase tracking-widest inline-flex items-center gap-1">
                <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                شهادة تفوق وتقدير رسمية
              </span>
              <h2 className="text-xl sm:text-3xl font-black text-ink">
                لوحة الشرف الأكاديمية 🌟
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-ink-600 leading-relaxed max-w-md mx-auto">
              تتقدّم إدارة المنصة والمعلم بخالص التهاني للطالب المتميز:
            </p>

            <div className="py-2.5 px-4 sm:py-3 sm:px-6 bg-amber-50 border-2 border-amber-300/80 rounded-xl sm:rounded-xl max-w-md mx-auto">
              <p className="text-lg sm:text-2xl font-black text-ink">{student.name}</p>
            </div>

            <p className="text-xs sm:text-xs text-ink-600 max-w-md mx-auto leading-relaxed">
              لحصوله على درجة <strong>{certificateModal.exam.score} من {certificateModal.exam.totalDegree}</strong> بنسبة <strong>({certificateModal.exam.percentage}%)</strong> في امتحان <strong>"{certificateModal.exam.examTitle}"</strong> بتفوق واقتدار.
            </p>

            <div className="flex items-center justify-between pt-3 sm:pt-4 border-t border-rule text-[12px] sm:text-xs font-bold text-ink-500">
              <span>ختم الاعتماد: منصة كَنترول ✓</span>
              <span>التاريخ: {new Date(certificateModal.exam.submittedAt).toLocaleDateString('ar-EG')}</span>
            </div>

            <div className="flex items-center justify-center gap-2.5 sm:gap-3 pt-1 sm:pt-2">
              <button
                onClick={() => window.print()}
                className="bg-ink hover:bg-ink-800 text-white px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl text-sm font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>طباعة الشهادة</span>
              </button>
              <button
                onClick={() => setCertificateModal({ open: false, exam: null })}
                className="bg-ink-100 hover:bg-ink-200 text-ink-700 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl text-sm font-bold transition"
              >
                إغلاق
              </button>
            </div>

          </div>
        </div>
      )}

      {/* مودال تقديم طلب مراجعة وتظلم للمعلم */}
      {appealModal.open && appealModal.item && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-sheet max-w-lg w-full p-5 sm:p-6 shadow-lift border border-rule space-y-4 text-right animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black">
                  📩
                </div>
                <div>
                  <h3 className="text-sm font-black text-ink">طلب إعادة مراجعة وتظلم للمعلم</h3>
                  <p className="text-[12px] text-ink-500">سؤال ({appealModal.item.questionIndex}) • {appealModal.item.examTitle}</p>
                </div>
              </div>
              <button
                onClick={() => setAppealModal({ open: false, item: null, note: '', submitting: false })}
                className="w-7 h-7 rounded-lg bg-ink-100 hover:bg-ink-200 text-ink-600 flex items-center justify-center text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 bg-paper rounded-xl border border-rule space-y-1">
                <span className="text-[12px] font-bold text-ink-500">إجابتك المسجلة:</span>
                <p className="font-bold text-ink">{appealModal.item.studentAnswer || '(فارغ)'}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-700 mb-1">
                  سبب التظلم أو توضيحك للمعلم (اختياري ولكن يفضل كتابته):
                </label>
                <textarea
                  value={appealModal.note}
                  onChange={(e) => setAppealModal(prev => ({ ...prev, note: e.target.value }))}
                  placeholder="مثال: يا مستر أنا جاوبت نفس المعنى المطلوب بس استخدمت مصطلح مرادف، يرجى التكرم بمراجعة الحل..."
                  rows={4}
                  className="w-full p-3 rounded-xl border border-rule text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none resize-none leading-relaxed"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-rule">
              <button
                type="button"
                onClick={() => setAppealModal({ open: false, item: null, note: '', submitting: false })}
                className="px-4 py-2 rounded-xl text-xs font-bold text-ink-600 hover:bg-ink-100 transition"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSubmitAppeal}
                disabled={appealModal.submitting}
                className="px-5 py-2 rounded-xl text-xs font-black bg-amber-500 hover:from-amber-600 hover:to-amber-700 text-white shadow-sm transition disabled:opacity-50"
              >
                {appealModal.submitting ? 'جاري الإرسال...' : 'إرسال التظلم للمعلم ✓'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
