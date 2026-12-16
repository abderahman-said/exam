import React, { useState, useEffect, useRef } from 'react';
import { 
  Clock, ShieldAlert, CheckCircle2, AlertTriangle, ArrowLeft, 
  Send, HelpCircle, FileText, CheckCircle, Award, LayoutDashboard, ExternalLink,
  Camera, Trash2, Loader2, Eye
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { examsAPI, BACKEND_URL } from '../services/api';
import Logo from './Logo';

export default function StudentExamPortal({ initialCode = '', onExit }) {
  // شاشات: 'join' | 'in_exam' | 'submitted'
  const [stage, setStage] = useState('join');
  const [code, setCode] = useState(initialCode);
  const [studentName, setStudentName] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem('student_user') || '{}');
      return u.name || '';
    } catch (e) { return ''; }
  });
  const [parentPhone, setParentPhone] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem('student_user') || '{}');
      return u.parentPhone || u.phone || '';
    } catch (e) { return ''; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // حالة الامتحان النشط — كانت مستخدمة دون تعريف، ما كان يكسر صفحة الامتحان بالكامل (ReferenceError)
  const [examData, setExamData] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [cheatAlert, setCheatAlert] = useState(false);
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);
  const tabSwitchCountRef = useRef(0);
  const submitAnswersRef = useRef(null);
  const [mobileTab, setMobileTab] = useState('answers'); // 'paper' | 'answers' для мобильных экранов
  const [essayImages, setEssayImages] = useState({});
  const [uploadingImageQId, setUploadingImageQId] = useState(null);

  // بدء الدخول التلقائي إذا كان الطالب مسجلاً ولديه كود ممرر من لوحة التحكم
  useEffect(() => {
    if (initialCode && stage === 'join') {
      try {
        const u = JSON.parse(localStorage.getItem('student_user') || '{}');
        if (u && u.name) {
          executeJoin(initialCode, u.name, u.parentPhone || u.phone || '', u.id);
        }
      } catch (e) {}
    }
  }, [initialCode]);

  const executeJoin = async (targetCode, targetName, targetPhone, targetStudentId) => {
    setLoading(true);
    setError('');

    try {
      const res = await examsAPI.studentJoin({
        code: targetCode,
        studentName: targetName,
        parentPhone: targetPhone,
        studentId: targetStudentId
      });

      const { exam, attemptId: newAttemptId } = res.data;
      setExamData(exam);
      setAttemptId(newAttemptId);
      setTimeLeft(exam.durationMins * 60);

      // استعادة إجابات مخزنة مؤقتاً لو النت قطع
      const saved = localStorage.getItem(`exam_answers_${newAttemptId}`);
      if (saved) {
        try { setAnswers(JSON.parse(saved)); } catch (err) {}
      }
      const savedImgs = localStorage.getItem(`exam_essay_images_${newAttemptId}`);
      if (savedImgs) {
        try { setEssayImages(JSON.parse(savedImgs)); } catch (err) {}
      }

      setStage('in_exam');
    } catch (err) {
      setError(err.response?.data?.error || 'كود الامتحان غير صحيح أو انتهى وقته');
    } finally {
      setLoading(false);
    }
  };

  // الانضمام للامتحان يدوياً
  const handleJoin = async (e) => {
    e.preventDefault();
    if (!code || !studentName) {
      setError('يرجى كتابة كود الامتحان واسم الطالب');
      return;
    }

    let sId = null;
    try {
      const u = JSON.parse(localStorage.getItem('student_user') || '{}');
      sId = u.id || null;
    } catch (e) {}

    executeJoin(code, studentName, parentPhone, sId);
  };

  // محرك مكافحة الغش المحصن (Anti-Cheat Hardened Engine)
  const lastCheatTriggerRef = useRef(0);

  useEffect(() => {
    if (stage !== 'in_exam' || !attemptId) return;

    // دالة تسجيل مخالفة الغش مع حماية Debounce لمنع التكرار اللحظي
    const triggerCheatViolation = async (reason, description) => {
      const now = Date.now();
      if (now - lastCheatTriggerRef.current < 2000) {
        return; // حظر تكرار الإنذار في أقل من ثانيتين
      }
      lastCheatTriggerRef.current = now;
      // عدّاد في ref حتى لا يظل ثابتاً على قيمة أول render داخل هذا الـ effect
      const nextCount = tabSwitchCountRef.current + 1;
      tabSwitchCountRef.current = nextCount;
      setTabSwitchCount(nextCount);
      setCheatAlert(true);
      try {
        const res = await examsAPI.logCheatEvent(attemptId, reason);
        if (res?.data?.shouldAutoSubmit || nextCount >= 3) {
          alert('⚠️ إنذار أمني حاسم: لقد تجاوزت الحد الأقصى المسموح لمغادرة شاشة الامتحان (3 مرات). سيتم قفل الامتحان وتسليم إجاباتك الحالية تلقائياً لحفظ النزاهة الأكاديمية.');
          submitAnswersRef.current?.();
        }
      } catch (err) {}
    };

    // 1. رصد مغادرة التاب الحقيقية فقط (التبديل لتاب آخر أو تصغير المتصفح)
    // لا يتأثر إطلاقاً بالنقر على الشاشة أو النقر داخل ملف الـ PDF
    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerCheatViolation('TAB_SWITCH', 'مغادرة تاب الامتحان أو التبديل لبرنامج آخر');
      }
    };

    // 2. حظر اختصارات لوحة المفاتيح المخصصة للتصوير والغش وأدوات المطورين
    const handleKeyDown = (e) => {
      // حظر F12
      if (e.key === 'F12') {
        e.preventDefault();
        triggerCheatViolation('DEVTOOLS', 'محاولة فتح أدوات فحص المطورين (F12)');
      }
      // حظر Ctrl+Shift+I / Ctrl+Shift+J / Ctrl+Shift+C / Ctrl+U
      if (e.ctrlKey && (e.shiftKey && ['I', 'J', 'C', 'i', 'j', 'c'].includes(e.key) || ['u', 'U'].includes(e.key))) {
        e.preventDefault();
        triggerCheatViolation('DEVTOOLS', 'محاولة فحص عناصر الصفحة أو سورس الامتحان');
      }
      // حظر نسخ أو قص نصوص الامتحان
      if (e.ctrlKey && ['c', 'v', 'a', 'C', 'V', 'A'].includes(e.key)) {
        e.preventDefault();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [stage, attemptId]);

  // مؤقت الامتحان التنازلي
  useEffect(() => {
    if (stage !== 'in_exam' || timeLeft <= 0) return;

    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [stage]);

  // حفظ الإجابات محلياً واختيار إجابة
  const handleSelectAnswer = (qId, option) => {
    const updated = { ...answers, [qId]: option };
    setAnswers(updated);
    if (attemptId) {
      localStorage.setItem(`exam_answers_${attemptId}`, JSON.stringify(updated));
    }
  };

  // رفع صورة ورقة الحل باليد للمسائل المقالية
  const handleUploadEssayImage = async (qId, file) => {
    if (!file) return;
    try {
      setUploadingImageQId(qId);
      const fd = new FormData();
      fd.append('image', file);
      const res = await examsAPI.uploadAnswerImage(fd);
      if (res.data?.imageUrl) {
        setEssayImages(prev => {
          const updated = { ...prev, [qId]: res.data.imageUrl };
          if (attemptId) {
            localStorage.setItem(`exam_essay_images_${attemptId}`, JSON.stringify(updated));
          }
          return updated;
        });
      }
    } catch (err) {
      alert(err.response?.data?.error || 'فشل رفع صورة ورقة الحل، يرجى المحاولة مرة أخرى');
    } finally {
      setUploadingImageQId(null);
    }
  };

  const handleRemoveEssayImage = (qId) => {
    setEssayImages(prev => {
      const updated = { ...prev };
      delete updated[qId];
      if (attemptId) {
        localStorage.setItem(`exam_essay_images_${attemptId}`, JSON.stringify(updated));
      }
      return updated;
    });
  };

  // تسليم تلقائي عند نفاد الوقت
  const handleAutoSubmit = () => {
    alert('⏱️ انتهى وقت الامتحان! سيتم تسليم إجاباتك تلقائياً الآن.');
    // أحدث نسخة من دالة التسليم حتى لا تُرسل إجابات قديمة من closure المؤقت
    submitAnswersRef.current?.();
  };

  // تسليم الامتحان يدوياً
  const submitAnswers = async () => {
    if (!attemptId || !examData) return;
    setLoading(true);

    try {
      const formattedAnswers = examData.questions.map(q => ({
        questionId: q.id,
        answerGiven: answers[q.id] || '',
        answerImageUrl: essayImages[q.id] || null
      }));

      const res = await examsAPI.submitAttempt(attemptId, formattedAnswers);
      setResult(res.data);
      setStage('submitted');

      // إطلاق احتفال Confetti
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {}

      // تنظيف الكاش المحلي
      localStorage.removeItem(`exam_answers_${attemptId}`);
      localStorage.removeItem(`exam_essay_images_${attemptId}`);
    } catch (err) {
      alert(err.response?.data?.error || 'حدث خطأ أثناء تسليم الامتحان');
    } finally {
      setLoading(false);
    }
  };

  submitAnswersRef.current = submitAnswers;

  // تنسيق وقت المؤقت
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const answeredCount = Object.keys(answers).length;
  const totalQuestions = examData?.questions?.length || 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 text-right">

      {/* ==================== 1. شاشة إدخال الكود ==================== */}
      {stage === 'join' && (
        <div className="max-w-md mx-auto pt-6 sm:pt-12">
          <div className="mb-8">
            <Logo size="sm" />
          </div>

          <h1 className="font-display font-bold text-[28px] leading-tight text-ink">ادخل الامتحان</h1>
          <p className="mt-2 text-[15px] text-ink-600">اكتب الكود اللي وصلك من مدرسك أو السنتر.</p>

          {studentName && (
            <p className="mt-5 chip-grade">
              <CheckCircle2 className="w-3.5 h-3.5" />
              داخل بحساب {studentName}
            </p>
          )}

          {error && (
            <div role="alert" className="mt-5 px-4 py-3 rounded-xl bg-pen-100 text-pen text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleJoin} className="mt-8 space-y-5">
            <div>
              <label htmlFor="join-code" className="field-label">كود الامتحان</label>
              <input
                id="join-code"
                type="text"
                placeholder="ABC123"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="field h-14 text-center text-xl font-mono font-semibold tracking-[0.25em] uppercase"
                dir="ltr"
                autoComplete="off"
                required
              />
            </div>

            <div>
              <label htmlFor="join-name" className="field-label">اسمك ثلاثي</label>
              <input
                id="join-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="field"
                autoComplete="name"
                required
              />
            </div>

            <div>
              <label htmlFor="join-parent" className="field-label">
                موبايل ولي الأمر <span className="font-normal text-ink-500">(اختياري)</span>
              </label>
              <input
                id="join-parent"
                type="tel"
                inputMode="tel"
                placeholder="010XXXXXXXX"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="field font-mono text-left"
                dir="ltr"
              />
              <span className="field-hint">علشان تقرير النتيجة يوصل لولي الأمر على واتساب.</span>
            </div>

            <button type="submit" disabled={loading} className="btn-ink btn-lg w-full">
              {loading ? 'جارٍ التحقق…' : 'ابدأ الامتحان'}
            </button>
          </form>
        </div>
      )}

      {/* ==================== 2. شاشة الامتحان النشط (Split View) ==================== */}
      {stage === 'in_exam' && examData && (
        <div 
          className="space-y-4 select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          
          {/* Header Bar */}
          <div className="sheet shadow-xs sticky top-3 z-20 overflow-hidden">
            <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="font-display font-semibold text-[15px] sm:text-base text-ink truncate">{examData.title}</h2>
                  {tabSwitchCount > 0 && (
                    <span className="chip-pen shrink-0">
                      <ShieldAlert className="w-3 h-3" />
                      مغادرة {tabSwitchCount}
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-500 mt-0.5 truncate">
                  {studentName} · حلّيت {answeredCount} من {totalQuestions}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div
                  className={`h-10 px-3 rounded-xl inline-flex items-center gap-2 font-display font-semibold text-base tabular ${
                    timeLeft < 300 ? 'bg-pen-100 text-pen' : 'bg-paper text-ink'
                  }`}
                  role="timer"
                  aria-label="الوقت المتبقي"
                  dir="ltr"
                >
                  <Clock className="w-4 h-4" />
                  {formatTime(timeLeft)}
                </div>

                <button
                  onClick={() => {
                    if (confirm('هل تريد تسليم إجاباتك وإنهاء الامتحان؟')) {
                      submitAnswers();
                    }
                  }}
                  disabled={loading}
                  className="btn-primary"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">سلّم الامتحان</span>
                  <span className="sm:hidden">سلّم</span>
                </button>
              </div>
            </div>
            {/* شريط التقدم */}
            <div className="h-1 bg-ink-100" aria-hidden="true">
              <div
                className="h-full bg-grade transition-all duration-300"
                style={{ width: `${totalQuestions ? (answeredCount / totalQuestions) * 100 : 0}%` }}
              />
            </div>
          </div>

          {/* تنبيه مكافحة الغش الصارم (ظاهر بالكامل كـ Modal أعلى كل عناصر الشاشة بـ z-50) */}
          {cheatAlert && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-xs p-4">
              <div className="bg-pen text-white rounded-sheet p-6 max-w-md w-full shadow-lift border-2 border-red-400 space-y-4 text-right animate-in fade-in zoom-in-95 duration-150">
                
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0 shadow-inner">
                    <ShieldAlert className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base">تحذير أمني: لقد غادرت صفحة الامتحان!</h3>
                    <p className="text-xs text-red-100 mt-0.5">
                      تم رصد مغادرة التاب أو الانتقال لبرنامج آخر
                    </p>
                  </div>
                </div>

                <div className="bg-black/25 p-4 rounded-xl text-xs space-y-1.5 border border-white/10">
                  <p className="font-black text-amber-200 text-xs flex items-center gap-1.5">
                    ⚠️ تم تسجيل هذه الحركة ({tabSwitchCount} مرات حتى الآن):
                  </p>
                  <p className="text-red-100 text-xs leading-relaxed">
                    يتم تسجيل عدد مرات مغادرة الشاشة وإرسالها فوراً لتقرير كشف الغش للمدرس، وستصل لولي الأمر عبر رسالة واتساب مع شهادة النتيجة.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setCheatAlert(false)}
                  className="w-full py-3 bg-white hover:bg-pen-100 active:bg-pen-100 text-pen font-black rounded-xl text-sm transition shadow-xs flex items-center justify-center gap-2"
                >
                  <span>فهمت، العودة للحل والتركيز الآن</span>
                </button>
              </div>
            </div>
          )}

          {/* التبديل بين ورقة الأسئلة وورقة الإجابة (موبايل) */}
          <div role="tablist" aria-label="عرض الامتحان" className="lg:hidden flex p-1 bg-white border border-rule rounded-xl">
            {[
              { id: 'paper', label: 'ورقة الأسئلة', icon: FileText },
              { id: 'answers', label: `ورقة الإجابة ${answeredCount}/${totalQuestions}`, icon: CheckCircle2 },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={mobileTab === t.id}
                onClick={() => setMobileTab(t.id)}
                className={`flex-1 h-9 rounded-lg text-[13px] font-semibold transition-colors inline-flex items-center justify-center gap-1.5 tabular ${
                  mobileTab === t.id ? 'bg-ink text-white' : 'text-ink-600'
                }`}
              >
                <t.icon className="w-4 h-4" />
                {t.label}
              </button>
            ))}
          </div>

          {/* Dual / Split View: ورقة الأسئلة + البابل شيت */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            
            {/* الجانب الأيمن: عارض ورقة الأسئلة (PDF أو صور) */}
            <div className={`lg:col-span-7 bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-4 shadow-xs min-h-[55vh] sm:min-h-[500px] flex-col ${
              mobileTab === 'answers' ? 'hidden lg:flex' : 'flex'
            }`}>
              <div className="flex items-center justify-between pb-3 border-b border-rule mb-3">
                <span className="text-xs font-bold text-ink-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-brand-600" />
                  ورقة الأسئلة
                </span>
                <span className="text-xs text-ink-500">اقرأ السؤال وظلل الحرف المقابل في ورقة الإجابة</span>
              </div>

              {examData.pdfUrl ? (
                <div className="flex-1 w-full bg-ink-100 rounded-xl overflow-hidden min-h-[55vh] sm:min-h-[500px] relative select-none">
                  {/* علامة مائية ديناميكية مكررة باسم ورقم الطالب لمنع تصوير الشاشة وتسريب مذكرات المعلم */}
                  <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden flex flex-wrap items-center justify-around gap-12 p-6 select-none opacity-20">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="rotate-[-25deg] text-center font-bold font-mono text-ink text-xs sm:text-sm whitespace-nowrap">
                        <p>{studentName || 'طالب كَنترول'}</p>
                        <p className="text-[12px] tracking-wider">{parentPhone || 'حماية كَنترول'}</p>
                        <p className="text-[12px] text-ink-500">{new Date().toLocaleDateString('ar-EG')}</p>
                      </div>
                    ))}
                  </div>

                  <iframe
                    src={`${BACKEND_URL}${examData.pdfUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                    className="w-full h-full min-h-[55vh] sm:min-h-[550px] border-0"
                    title="Exam Questions PDF"
                  />
                </div>
              ) : (
                <div className="flex-1 flex flex-col p-4 space-y-3 overflow-y-auto max-h-[600px] relative">
                  {/* علامة مائية احتياطية */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden flex flex-wrap items-center justify-around gap-12 p-6 opacity-10">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div key={idx} className="rotate-[-25deg] text-center font-bold font-mono text-ink-700 text-xs">
                        <p>{studentName}</p>
                        <p className="text-[12px]">{parentPhone}</p>
                      </div>
                    ))}
                  </div>

                  <div className="bg-paper border border-rule rounded-xl p-4 mb-2">
                    <p className="text-xs font-bold text-ink-700">📝 كشف نصوص أسئلة الاختبار:</p>
                    <p className="text-xs text-ink-500">اقرأ السؤال وأجب عليه في ورقة الإجابة المقابلة على اليسار</p>
                  </div>

                  {examData.questions && examData.questions.length > 0 ? (
                    examData.questions.map((q) => {
                      let questionTitle = q.text || `السؤال رقم ${q.questionIndex}`;
                      let qType = 'MCQ';
                      let customOptions = null;
                      let diagramImg = q.imageUrl || q.diagramUrl || null;
                      try {
                        if (q.text && q.text.startsWith('{')) {
                          const parsed = JSON.parse(q.text);
                          if (parsed.question) questionTitle = parsed.question;
                          if (parsed.type) qType = parsed.type;
                          if (parsed.options) customOptions = parsed.options;
                          if (parsed.imageUrl || parsed.diagramUrl) diagramImg = parsed.imageUrl || parsed.diagramUrl;
                        }
                      } catch (e) {}

                      return (
                        <div key={q.id} className="p-4 bg-paper/70 border border-rule rounded-xl text-right space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-ink text-white text-xs font-black inline-flex items-center justify-center">
                                #{q.questionIndex}
                              </span>
                              <span className={`text-[12px] font-black px-2 py-0.5 rounded-full ${
                                qType === 'MCQ'
                                  ? 'bg-grade-100 text-grade'
                                  : qType === 'FILL_BLANK'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-purple-100 text-purple-700'
                              }`}>
                                {qType === 'MCQ' ? 'اختياري' : qType === 'FILL_BLANK' ? 'أكمل الفراغ' : 'مسألة خطوات / مقالي'}
                              </span>
                            </div>
                            <span className="text-[12px] font-bold text-ink-500 bg-white px-2 py-0.5 rounded-lg border border-rule">
                              {q.degree || 1} درجة
                            </span>
                          </div>

                          <p className="text-xs font-black text-ink leading-relaxed">
                            {questionTitle}
                          </p>

                          {/* عرض الرسم البياني أو الشكل الهندسي للسؤال إن وجد */}
                          {diagramImg && (
                            <div className="my-2 p-2 bg-white rounded-xl border border-rule inline-block max-w-sm shadow-2xs">
                              <img
                                src={
                                  diagramImg.startsWith('http') || diagramImg.startsWith('data:')
                                    ? diagramImg
                                    : `${BACKEND_URL}${diagramImg}`
                                }
                                alt={`شكل توضيحي للسؤال ${q.questionIndex}`}
                                className="max-h-56 w-auto rounded-lg object-contain mx-auto border border-rule"
                              />
                              <span className="text-[12px] text-ink-500 font-bold block mt-1 text-center">
                                📐 الشكل التوضيحي للسؤال
                              </span>
                            </div>
                          )}

                          {qType === 'MCQ' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink-700">
                              {['أ', 'ب', 'ج', 'د'].map((letter) => {
                                const optionText = customOptions ? (customOptions[letter] || '') : '';
                                return (
                                  <div key={letter} className="p-2.5 bg-white rounded-xl border border-rule flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-grade-50 text-grade font-black inline-flex items-center justify-center shrink-0">
                                      {letter}
                                    </span>
                                    <span className="font-bold text-ink">
                                      {optionText || `الخيار (${letter})`}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {qType === 'FILL_BLANK' && (
                            <p className="text-xs text-blue-700 font-bold bg-blue-50/60 p-2.5 rounded-xl border border-blue-200">
                              💡 اكتب الكلمة أو الرقم المطلوب في ورقة الإجابة على اليسار.
                            </p>
                          )}

                          {qType === 'ESSAY' && (
                            <p className="text-xs text-purple-800 font-bold bg-purple-50/60 p-2.5 rounded-xl border border-purple-200">
                              💡 اكتب خطوات الحل الرياضي والقوانين المستخدمة بالتفصيل في ورقة الإجابة المقابلة.
                            </p>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-8 text-center text-ink-500">
                      <FileText className="w-12 h-12 text-ink-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-ink-600">ورقة الأسئلة وزعت ورقياً في السنتر</p>
                      <p className="text-xs">أجب على ورقة الإجابة على اليسار.</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* الجانب الأيسر: شريط ورقة الإجابة التفاعلية (Bubble Sheet) */}
            <div className={`lg:col-span-5 bg-white rounded-xl sm:rounded-sheet border border-rule p-4 sm:p-5 shadow-xs ${
              mobileTab === 'paper' ? 'hidden lg:block' : 'block'
            }`}>
              <div className="flex items-center justify-between pb-3 border-b border-rule mb-4">
                <span className="font-display font-semibold text-[15px] text-ink">ورقة الإجابة</span>
                <span className="chip-ink tabular">{answeredCount} من {totalQuestions}</span>
              </div>

              {/* شبكة الأسئلة والإجابات */}
              <div className="space-y-3.5 max-h-[550px] overflow-y-auto pr-1">
                {examData.questions.map((q) => {
                  let qType = 'MCQ';
                  try {
                    if (q.text && q.text.startsWith('{')) {
                      const parsed = JSON.parse(q.text);
                      if (parsed.type) qType = parsed.type;
                    }
                  } catch (e) {}

                  const currentSelected = answers[q.id] || '';

                  return (
                    <div
                      key={q.id}
                      className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                        currentSelected ? 'border-ink-300 bg-white' : 'bg-white border-rule'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-semibold text-sm text-ink tabular">سؤال {q.questionIndex}</span>
                          {qType !== 'MCQ' && (
                            <span className={qType === 'FILL_BLANK' ? 'chip-ink' : 'chip-violet'}>
                              {qType === 'FILL_BLANK' ? 'أكمل' : 'مقالي / خطوات'}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-ink-500 tabular">{q.degree} درجة</span>
                      </div>

                      {/* 1. سؤال الاختيار من متعدد */}
                      {qType === 'MCQ' && (
                        <div className="flex items-center justify-center gap-3">
                          {['أ', 'ب', 'ج', 'د'].map((opt) => {
                            const isPicked = currentSelected === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleSelectAnswer(q.id, opt)}
                                aria-pressed={isPicked}
                                aria-label={`السؤال ${q.questionIndex}: اختيار ${opt}`}
                                className={`bubble w-10 h-10 text-sm transition-colors ${
                                  isPicked
                                    ? 'bubble-filled animate-bubble-fill'
                                    : 'bg-white hover:border-ink hover:text-ink'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* 2. سؤال أكمل الفراغ */}
                      {qType === 'FILL_BLANK' && (
                        <div className="pt-1">
                          <input
                            type="text"
                            value={currentSelected}
                            onChange={(e) => handleSelectAnswer(q.id, e.target.value)}
                            placeholder="اكتب إجابتك هنا..."
                            className="w-full bg-white border border-rule-strong focus:border-blue-600 rounded-xl px-3 py-2 text-xs font-bold text-ink focus:outline-none"
                          />
                        </div>
                      )}

                      {/* 3. سؤال مقالي / مسألة رياضيات بخطوات */}
                      {qType === 'ESSAY' && (
                        <div className="pt-1 space-y-2">
                          <textarea
                            rows={3}
                            value={currentSelected}
                            onChange={(e) => handleSelectAnswer(q.id, e.target.value)}
                            placeholder="اكتب خطوات الحل بالتفصيل، القوانين المستخدمة، والناتج النهائي..."
                            className="w-full bg-white border border-purple-200 focus:border-purple-600 rounded-xl p-2.5 text-xs font-bold text-ink focus:outline-none leading-relaxed"
                          />

                          {/* تصوير ورفع ورقة الحل باليد */}
                          <div className="space-y-2">
                            {essayImages[q.id] ? (
                              <div className="p-2.5 bg-grade-50/70 border border-grade-200 rounded-xl flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 overflow-hidden">
                                  <img 
                                    src={`${BACKEND_URL}${essayImages[q.id]}`} 
                                    alt="ورقة الحل" 
                                    className="w-12 h-12 rounded-lg object-cover border border-grade-200 shadow-2xs shrink-0" 
                                  />
                                  <div className="truncate">
                                    <span className="text-xs font-bold text-grade-700 block flex items-center gap-1">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-grade-700 shrink-0" />
                                      <span>تم رفع صورة ورقة الحل باليد ✓</span>
                                    </span>
                                    <span className="text-[12px] text-ink-500 font-medium">جاهزة لمراجعة وتدقيق المعلم والذكاء الاصطناعي</span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveEssayImage(q.id)}
                                  className="text-[12px] text-pen hover:text-pen bg-pen-100 hover:bg-pen-100 border border-pen/30 px-2 py-1 rounded-lg font-bold flex items-center gap-1 shrink-0 transition"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between">
                                <label className="text-[12px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1.5 transition">
                                  {uploadingImageQId === q.id ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                                      <span>جاري رفع صورة الورقة...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Camera className="w-3.5 h-3.5 text-purple-600" />
                                      <span>📷 تصوير ورقة حلك بالكاميرا (اختياري)</span>
                                    </>
                                  )}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    disabled={uploadingImageQId === q.id}
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleUploadEssayImage(q.id, f);
                                    }}
                                  />
                                </label>
                                <span className="text-[12px] text-ink-500 font-medium">
                                  يدعم تصوير الخط اليدوي والمسائل
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>

              {/* زر التسليم في أسفل القائمة */}
              <div className="mt-5 pt-4 border-t border-rule">
                <button
                  onClick={() => {
                    if (confirm('هل أنت متأكد من تسليم الإجابات الآن؟')) {
                      submitAnswers();
                    }
                  }}
                  disabled={loading}
                  className="w-full bg-ink hover:bg-ink-800 text-white py-3.5 rounded-xl text-sm font-black shadow-xs transition flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4 text-grade" />
                  <span>تأكيد وتسليم الامتحان النهائي</span>
                </button>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* ==================== 3. شاشة النتيجة ==================== */}
      {stage === 'submitted' && result && (() => {
        const pct = result.totalDegree > 0 ? Math.round((result.score / result.totalDegree) * 100) : 0;
        const level = pct >= 85 ? 'ممتاز' : pct >= 65 ? 'جيد جداً' : pct >= 50 ? 'ناجح' : 'محتاج مراجعة';
        const tone = pct >= 50 ? 'text-grade-700 border-grade' : 'text-pen border-pen';
        return (
          <div className="max-w-md mx-auto pt-6 sm:pt-12 text-center">
            <p className="text-sm font-semibold text-grade-700">تم التسليم والتصحيح</p>
            <h2 className="mt-2 font-display font-bold text-[28px] leading-tight text-ink">نتيجتك وصلت</h2>
            <p className="mt-2 text-[15px] text-ink-600">الدرجة اتسجلت في حسابك، والتقرير اتبعت لولي الأمر.</p>

            {/* ختم الدرجة */}
            <div className="my-10 flex justify-center">
              <div
                className={`w-44 h-44 rounded-full border-[3px] ${tone} flex flex-col items-center justify-center -rotate-6 animate-bubble-fill`}
                aria-label={`درجتك ${result.score} من ${result.totalDegree}`}
              >
                <span className="font-display font-bold text-5xl leading-none tabular">{result.score}</span>
                <span className="mt-1 font-display text-lg tabular opacity-80">من {result.totalDegree}</span>
                <span className="mt-2 text-sm font-semibold">{level} · {pct}%</span>
              </div>
            </div>

            {result.tabSwitchCount > 0 && (
              <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 text-amber-900 text-sm text-right flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>اتسجّل إنك غادرت صفحة الامتحان {result.tabSwitchCount} مرات، وده ظاهر في تقرير المدرس وولي الأمر.</span>
              </div>
            )}

            <div className="space-y-2">
              <button
                onClick={() => {
                  if (onExit) {
                    onExit();
                  } else {
                    window.location.href = '/student/dashboard';
                  }
                }}
                className="btn-ink btn-lg w-full"
              >
                <LayoutDashboard className="w-4 h-4" />
                روح لحسابي ونتايجي
              </button>

              {result.attemptId && (
                <a
                  href={`/parent/report/${result.attemptId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline btn-lg w-full"
                >
                  <ExternalLink className="w-4 h-4" />
                  اعرض تقرير النتيجة
                </a>
              )}

              <button
                onClick={() => {
                  setStage('join');
                  setExamData(null);
                  setAnswers({});
                  setResult(null);
                  setTabSwitchCount(0);
                  tabSwitchCountRef.current = 0;
                  setCode('');
                }}
                className="btn-ghost w-full"
              >
                حل امتحان تاني بكود جديد
              </button>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
