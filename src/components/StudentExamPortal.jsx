import React, { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { answersLabel, marksLabel, minutesLabel, questionsLabel, timesLabel } from '../utils/arabicCount';
import { Camera, Clock, ShieldAlert, WifiOff } from 'lucide-react';
import { examsAPI, BACKEND_URL } from '../services/api';
import AuthLayout, { AuthField, FormError } from './AuthLayout';
import { confirmAction, notify } from './Feedback';
import ExamPaper from './ExamPaper';
import Modal from './Modal';
import MathText, { MathBlock, optionsDir } from './MathText';
import { answersNote } from '../utils/examDates';
import { gradingLabel, useAutoGrading } from '../utils/useAutoGrading';
import { fileToJpeg } from '../utils/image';
import { isLtrText } from '../utils/mathText';
import { countBlanks } from '../utils/extraction';
import { joinBlanks, splitBlanks } from '../utils/answerText';

const LETTERS = ['أ', 'ب', 'ج', 'د'];

// فتح الكاميرا بيخفي الصفحة زي الخروج منها بالظبط. مسموح بيه لو الصفحة اختفت بعد زرار التصوير على طول ورجع بسرعة
const PHOTO_OPEN_MS = 60 * 1000;
const PHOTO_AWAY_MS = 3 * 60 * 1000;
// المتصفح مابيعرفش إن دي مكالمة، فبنحكم بالمدة: غياب قصير مايتحسبش خروج، مرتين بس في الامتحان
const SHORT_AWAY_MS = 60 * 1000;
const SHORT_AWAY_TIMES = 2;
// أقصى انتظار لصورة بتترفع لما الامتحان يتسلّم لوحده
const PHOTO_WAIT_MS = 15 * 1000;
// كل قد إيه نحاول نسلّم تاني لو النت واقف
const RESEND_MS = 15 * 1000;
// قفل الصفحة وفتحها بسرعة refresh عادي. أطول من كده بيتحسب خروج من الامتحان
const RELOAD_MS = 60 * 1000;

const readSaved = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};

// اللي بدأ الامتحان من التاب ده. بعد refresh بيرجع لامتحانه على طول، والوقت مايضيعش في التأكيد
const ENTRY_KEY = 'exam_entry';
const readEntry = (account) => {
  try {
    const entry = JSON.parse(sessionStorage.getItem(ENTRY_KEY));
    const same = entry?.path === window.location.pathname && (entry.guest || entry.studentId === (account.id || null));
    return same ? entry : null;
  } catch { return null; }
};

const EXIT_RULE = 'ماتخرجش من الصفحة وقت الامتحان: مسموحلك مرتين بأقل من دقيقة لو جاتلك مكالمة، وأي خروج غيرهم بيظهر لمدرسك.';

export default function StudentExamPortal({ initialCode = '', onExit }) {
  // شاشات: 'checking' | 'join' | 'confirm' | 'in_exam' | 'submitted'
  const [stage, setStage] = useState(() => {
    const account = readSaved('student_user');
    return initialCode && (account.name || readEntry(account)) ? 'checking' : 'join';
  });
  const [joinAs, setJoinAs] = useState(null); // { code, name, phone, studentId, guest } اللي هيدخل بيه
  const [found, setFound] = useState(null); // رد السيرفر: الاسم المسجل وبيانات الامتحان، قبل ما الوقت يبدأ
  const [notMe, setNotMe] = useState(false); // الحساب اللي على الموبايل مش بتاع اللي هيمتحن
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
  const [autoSubmitReason, setAutoSubmitReason] = useState('');
  const [waitingToSend, setWaitingToSend] = useState(false); // الامتحان خلص والنت واقف: بنحاول لوحدنا لحد ما يوصل
  const autoSubmitRef = useRef(false);
  const submittingRef = useRef(false);
  useAutoGrading(result?.attemptId, result?.autoGrading || 0, setResult);
  const timerRef = useRef(null);
  const endsAtRef = useRef(0); // لحظة نهاية الوقت: العداد مابيقفش لو الجهاز نام
  const joiningRef = useRef(false);
  const tabSwitchCountRef = useRef(0);
  const submitAnswersRef = useRef(null);
  const photoUploadsRef = useRef(new Set()); // صور إجابات لسه بتترفع
  const [mobileTab, setMobileTab] = useState('answers'); // 'paper' | 'answers' على الموبايل
  const [essayImages, setEssayImages] = useState({});
  const [uploadingImageQIds, setUploadingImageQIds] = useState([]);
  const photoRef = useRef(null); // { openedAt, hiddenAt } الطالب داس يصوّر ورقة حله

  // بدء الدخول التلقائي إذا كان الطالب مسجلاً ولديه كود ممرر من لوحة التحكم
  useEffect(() => {
    if (stage !== 'checking') return;
    const u = readSaved('student_user');
    const entry = readEntry(u);
    if (entry) {
      executeJoin(entry);
    } else {
      executeJoin({ code: initialCode, name: u.name, phone: u.parentPhone || u.phone || '', studentId: u.id || null, guest: false }, { preview: true });
    }
  }, [initialCode]);

  // الخروج من الامتحان جوه الموقع بيمسحها، والـ refresh لأ
  useEffect(() => {
    if (stage !== 'in_exam' || !joinAs) return;
    try { sessionStorage.setItem(ENTRY_KEY, JSON.stringify({ ...joinAs, path: window.location.pathname })); } catch {}
    return () => { try { sessionStorage.removeItem(ENTRY_KEY); } catch {} };
  }, [stage, joinAs]);

  const executeJoin = async (who, { preview = false, confirmedName } = {}) => {
    if (joiningRef.current) return;
    joiningRef.current = true;
    setLoading(true);
    setError('');

    try {
      const res = await examsAPI.studentJoin({
        code: who.code,
        studentName: who.name,
        parentPhone: who.phone,
        studentId: who.studentId,
        guest: who.guest,
        preview,
        confirmedName
      });
      setJoinAs(who);
      if (res.data.preview) {
        setFound(res.data);
        setStage('confirm');
        return;
      }

      const { exam, attemptId: newAttemptId, resumed } = res.data;
      const seconds = res.data.secondsLeft ?? exam.durationMins * 60;

      // رجع بعد refresh أو قطع نت: إجاباته محفوظة على جهازه
      const saved = readSaved(`exam_answers_${newAttemptId}`);
      const savedImages = readSaved(`exam_essay_images_${newAttemptId}`);
      const hasSaved = Object.values(saved).some(Boolean) || Object.values(savedImages).some(Boolean);
      if (resumed && seconds <= 0 && !hasSaved) {
        // مابنسلّمش ورقة فاضية من نفسنا: ممكن يكون حلّ من جهاز تاني أو النت قطع عليه
        setStage('join');
        setError('وقتك في الامتحان ده خلص من غير ما تسلّم، ومفيش إجابات محفوظة على الجهاز ده. كلّم مدرسك يفتحهولك تاني.');
        return;
      }

      autoSubmitRef.current = false;
      setExamData(exam);
      setAttemptId(newAttemptId);
      setAnswers(saved);
      setEssayImages(savedImages);
      endsAtRef.current = Date.now() + seconds * 1000;
      setTimeLeft(seconds);
      tabSwitchCountRef.current = res.data.tabSwitchCount || 0;
      setTabSwitchCount(tabSwitchCountRef.current);
      setStage('in_exam');
      if (resumed && seconds > 0) notify('رجعت لامتحانك. إجاباتك اللي على الجهاز ده زي ما هي، والوقت مكمّل.');
    } catch (err) {
      setCode(who.code);
      setStudentName(who.name);
      setParentPhone(who.phone);
      setStage((s) => (s === 'checking' ? 'join' : s));
      setError(err.response
        ? err.response.data?.error || 'الكود غلط أو الامتحان انتهى. راجعه مع مدرسك.'
        : 'مقدرناش نوصل للسيرفر. راجع النت وجرّب تاني.');
    } finally {
      joiningRef.current = false;
      setLoading(false);
    }
  };

  // الانضمام للامتحان يدوياً
  const handleJoin = async (e) => {
    e.preventDefault();
    if (!code || !studentName) {
      setError('اكتب كود الامتحان واسمك');
      return;
    }

    // اسم غير صاحب الحساب اللي على الموبايل: مابندخّلوش بالحساب ده
    const account = readSaved('student_user');
    const guest = notMe || !account.id || studentName.trim() !== account.name?.trim();
    executeJoin({ code, name: studentName, phone: parentPhone, studentId: guest ? null : account.id, guest }, { preview: true });
  };

  const handleNotMe = () => {
    setError('');
    if (!joinAs.guest) {
      setNotMe(true);
      setStudentName('');
      setParentPhone('');
    }
    setCode(joinAs.code);
    setStage('join');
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
          setAutoSubmitReason('الامتحان اتسلّم لوحده لأنك خرجت من الصفحة 3 مرات.');
          setCheatAlert(false);
          submitWithoutAsking();
        }
      } catch (err) {}
    };

    // 1. رصد مغادرة التاب الحقيقية فقط (التبديل لتاب آخر أو تصغير المتصفح)
    // لا يتأثر إطلاقاً بالنقر على الشاشة أو النقر داخل ملف الـ PDF
    // الـ refresh بيخفي الصفحة زي الخروج منها، فمابيتحسبش غير لو طوّل برّه
    const leftKey = `exam_left_${attemptId}`;
    let leaving = false;
    const shortKey = `exam_short_away_${attemptId}`;
    const shortUsed = () => Number(localStorage.getItem(shortKey)) || 0;
    let hiddenAt = 0; // غايب دلوقتي وغيابه لسه مااتحسبش
    let awayTimer = null;
    const countAway = () => {
      clearTimeout(awayTimer);
      hiddenAt = 0;
      localStorage.removeItem(leftKey);
      triggerCheatViolation('TAB_SWITCH', 'مغادرة تاب الامتحان أو التبديل لبرنامج آخر');
    };
    const handlePageHide = () => {
      leaving = true;
      localStorage.setItem(leftKey, String(hiddenAt || Date.now()));
    };
    const handlePageShow = () => { leaving = false; };
    const leftAt = Number(localStorage.getItem(leftKey));
    localStorage.removeItem(leftKey);

    const handleVisibilityChange = () => {
      if (leaving) return;
      const photo = photoRef.current;
      if (document.hidden) {
        if (photo && Date.now() - photo.openedAt < PHOTO_OPEN_MS) {
          photo.hiddenAt = Date.now();
          return;
        }
        hiddenAt = Date.now();
        if (shortUsed() >= SHORT_AWAY_TIMES) {
          countAway();
          return;
        }
        // لو المتصفح قفل الصفحة وهو برّه، بنعرف من هنا إنه غاب قد إيه
        localStorage.setItem(leftKey, String(hiddenAt));
        awayTimer = setTimeout(countAway, SHORT_AWAY_MS);
      } else if (hiddenAt) {
        if (Date.now() - hiddenAt >= SHORT_AWAY_MS) {
          countAway();
          return;
        }
        clearTimeout(awayTimer);
        hiddenAt = 0;
        localStorage.removeItem(leftKey);
        const used = shortUsed() + 1;
        localStorage.setItem(shortKey, String(used));
        notify(used < SHORT_AWAY_TIMES
          ? 'رجعت في أقل من دقيقة، فمااتحسبتش خروج. فاضلك مرة واحدة زي دي.'
          : 'رجعت في أقل من دقيقة، فمااتحسبتش خروج. دي آخر مرة، وأي خروج بعد كده هيتسجل.');
      } else if (photo?.hiddenAt) {
        photoRef.current = null;
        if (Date.now() - photo.hiddenAt > PHOTO_AWAY_MS) {
          triggerCheatViolation('TAB_SWITCH', 'خرج من الامتحان وقت طويل بحجة تصوير الحل');
        }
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

    if (tabSwitchCountRef.current >= 3) {
      setAutoSubmitReason('الامتحان اتسلّم لوحده لأنك خرجت من الصفحة 3 مرات.');
      submitWithoutAsking();
    } else if (leftAt && Date.now() - leftAt > RELOAD_MS && endsAtRef.current > Date.now()) {
      triggerCheatViolation('PAGE_CLOSED', 'قفل صفحة الامتحان ورجع بعد وقت');
    }

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(awayTimer);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [stage, attemptId]);

  // مؤقت الامتحان التنازلي
  useEffect(() => {
    if (stage !== 'in_exam') return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      setTimeLeft(left);
      if (left > 0) return;
      clearInterval(timerRef.current);
      handleAutoSubmit();
    };
    timerRef.current = setInterval(tick, 1000);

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
  const handleUploadEssayImage = (qId, file) => {
    photoRef.current = null;
    if (!file) return;
    const upload = uploadEssayImage(qId, file).finally(() => photoUploadsRef.current.delete(upload));
    photoUploadsRef.current.add(upload);
  };

  const uploadEssayImage = async (qId, file) => {
    setUploadingImageQIds((ids) => [...ids, qId]);
    try {
      const image = await fileToJpeg(file).catch(() => null);
      if (!image) {
        notify('مقدرناش نفتح الصورة. صوّرها تاني.', 'error');
        return;
      }
      const fd = new FormData();
      fd.append('attemptId', attemptId);
      fd.append('image', image);
      const res = await examsAPI.uploadAnswerImage(fd);
      if (res.data?.imageUrl) {
        // على طول، علشان التسليم اللي مستني الصورة يلاقيها
        flushSync(() => setEssayImages(prev => {
          const updated = { ...prev, [qId]: res.data.imageUrl };
          if (attemptId) {
            localStorage.setItem(`exam_essay_images_${attemptId}`, JSON.stringify(updated));
          }
          return updated;
        }));
      }
    } catch (err) {
      notify(err.response?.data?.error || 'الصورة مااترفعتش. جرّب تاني.', 'error');
    } finally {
      setUploadingImageQIds((ids) => ids.filter((id) => id !== qId));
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

  // تسليم من غير تأكيد: الوقت خلص أو الطالب خرج 3 مرات.
  // صورة لسه بتترفع: بنستناها شوية علشان تتسلّم معاه، ومابنعطّلش التسليم لو النت واقف
  const submitWithoutAsking = async () => {
    autoSubmitRef.current = true;
    await Promise.race([Promise.all(photoUploadsRef.current), new Promise((resolve) => setTimeout(resolve, PHOTO_WAIT_MS))]);
    // أحدث نسخة من دالة التسليم حتى لا تُرسل إجابات قديمة من closure المؤقت
    submitAnswersRef.current?.();
  };

  // تسليم تلقائي عند نفاد الوقت
  const handleAutoSubmit = () => {
    setAutoSubmitReason('الوقت خلص، فسلّمنا إجاباتك زي ما هي.');
    submitWithoutAsking();
  };

  // تسليم الامتحان يدوياً
  const submitAnswers = async () => {
    if (!attemptId || !examData || submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);

    try {
      const formattedAnswers = examData.questions.map(q => ({
        questionId: q.id,
        answerGiven: answers[q.id] || '',
        answerImageUrl: essayImages[q.id] || null
      }));

      let submitted;
      try {
        submitted = (await examsAPI.submitAttempt(attemptId, formattedAnswers)).data;
      } catch (err) {
        // النت قطع بعد ما التسليم وصل: السيرفر بيرجّع النتيجة المتسجلة
        submitted = err.response?.data?.result;
        if (!submitted) throw err;
      }
      setWaitingToSend(false);
      setResult(submitted);
      setStage('submitted');

      // احتفال للناجح بس، ومكتبته بتتحمّل وقتها
      if (submitted.totalDegree > 0 && submitted.score / submitted.totalDegree >= 0.5) {
        import('canvas-confetti')
          .then(({ default: confetti }) => confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, disableForReducedMotion: true }))
          .catch(() => {});
      }

      // تنظيف الكاش المحلي
      localStorage.removeItem(`exam_answers_${attemptId}`);
      localStorage.removeItem(`exam_essay_images_${attemptId}`);
      localStorage.removeItem(`exam_left_${attemptId}`);
      localStorage.removeItem(`exam_short_away_${attemptId}`);
    } catch (err) {
      // السيرفر رفض (مثلاً الموعد خلص): الطالب لازم يقرا السبب. أي عطل تاني بنعيد المحاولة
      const retry = autoSubmitRef.current && !(err.response?.status >= 400 && err.response.status < 500);
      setWaitingToSend(retry);
      if (!retry) notify(err.response?.data?.error || 'الامتحان مااتسلّمش. إجاباتك محفوظة، راجع النت واضغط «سلّم» تاني.', 'error');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  submitAnswersRef.current = submitAnswers;

  useEffect(() => {
    if (!waitingToSend) return;
    const send = () => submitAnswersRef.current?.();
    const timer = setInterval(send, RESEND_MS);
    window.addEventListener('online', send);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', send);
    };
  }, [waitingToSend]);

  // الشاشة ماتنامش وقت الامتحان: قفلها كان بيتحسب على الطالب خروج من الصفحة
  useEffect(() => {
    if (stage !== 'in_exam' || !navigator.wakeLock) return;
    let lock = null;
    let done = false;
    const keepOn = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (done) next.release();
        else lock = next;
      } catch { /* البطارية ضعيفة أو المتصفح رافض: الامتحان يكمّل عادي */ }
    };
    keepOn();
    document.addEventListener('visibilitychange', keepOn);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', keepOn);
      lock?.release().catch(() => {});
    };
  }, [stage]);

  // تنسيق وقت المؤقت
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const questions = examData?.questions || [];
  const totalQuestions = questions.length;
  const answeredCount = questions.filter((q) => answers[q.id] || essayImages[q.id]).length;

  // التسليم بيستنى الصورة، علشان ماتضيعش على الطالب
  const uploadingPhoto = uploadingImageQIds.length > 0;

  const askToSubmit = async () => {
    const left = totalQuestions - answeredCount;
    const ok = await confirmAction({
      title: 'تسلّم الامتحان؟',
      body: left > 0 ? `لسه فاضل ${questionsLabel(left)} من غير إجابة. بعد التسليم مش هتقدر تعدّل.` : 'حلّيت كل الأسئلة. بعد التسليم مش هتقدر تعدّل.',
      confirmLabel: 'سلّم الامتحان',
    });
    // أحدث نسخة، علشان أي إجابة وصلت والرسالة مفتوحة تتسلّم
    if (ok) submitAnswersRef.current();
  };

  /* ==================== 1. إدخال الكود وتأكيد الاسم ==================== */
  if (stage === 'checking') {
    return (
      <AuthLayout key="checking" title="ادخل الامتحان">
        <p role="status" className="flex items-center justify-center gap-3 py-10">
          <span className="spinner" aria-hidden="true" />
          بنفتح الامتحان…
        </p>
      </AuthLayout>
    );
  }

  if (stage === 'confirm' && found) {
    return (
      <AuthLayout
        key="confirm"
        title="هتدخل باسم مين؟"
        description={found.resumed ? 'الامتحان ده مفتوح بالاسم ده من قبل كده، ووقته شغال.' : 'اتأكد من الاسم الأول. الوقت لسه مابدأش.'}
      >
        <FormError>{error}</FormError>
        <h2 className="lp-auth-name">{found.studentName}</h2>
        <dl className="lp-auth-facts">
          <div><dt>الامتحان</dt><dd>{found.exam.title}</dd></div>
          <div><dt>الأسئلة</dt><dd>{questionsLabel(found.exam.questionsCount)}</dd></div>
          <div><dt>{found.resumed ? 'الوقت الباقي' : 'الوقت'}</dt><dd>{found.minutes > 0 ? minutesLabel(found.minutes) : 'خلص'}</dd></div>
        </dl>
        <p className="lp-note">{EXIT_RULE}</p>
        <div className="lp-auth-choices">
          <button
            type="button"
            id="exam-start"
            disabled={loading}
            onClick={() => executeJoin(joinAs, { confirmedName: found.studentName })}
            className="btn-primary btn-lg w-full"
          >
            {loading ? 'بندخّلك الامتحان…' : found.resumed ? 'أيوه، كمّل الامتحان' : 'أيوه، ابدأ الامتحان'}
          </button>
          <button type="button" disabled={loading} onClick={handleNotMe} className="btn-outline btn-lg w-full">لأ، ده مش اسمي</button>
        </div>
      </AuthLayout>
    );
  }

  if (stage === 'join') {
    return (
      <AuthLayout
        key="join"
        title="ادخل الامتحان"
        description={notMe ? 'اكتب اسمك والرقم المسجلين عند مدرسك.' : 'اكتب الكود اللي وصلك من مدرسك أو السنتر.'}
      >
        <FormError>{error}</FormError>
        <form onSubmit={handleJoin}>
          <AuthField id="join-code" letter="أ" label="كود الامتحان" done={code.trim() !== ''}>
            <input
              id="join-code"
              type="text"
              placeholder="ABC123"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="field text-center font-semibold tracking-[0.2em] uppercase"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="characters"
              required
            />
          </AuthField>
          <AuthField id="join-name" letter="ب" label="اسمك ثلاثي" done={studentName.trim().split(/\s+/).length > 2}>
            <input
              id="join-name"
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="field"
              autoComplete="name"
              required
            />
          </AuthField>
          <AuthField id="join-parent" letter="ج" label="الموبايل المسجل عند مدرسك" done={parentPhone.trim().length >= 10} hint="رقمك أو رقم ولي الأمر.">
            <input
              id="join-parent"
              type="tel"
              inputMode="tel"
              placeholder="010XXXXXXXX"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              className="field tabular text-left"
              dir="ltr"
              aria-describedby="join-parent-note"
            />
          </AuthField>
          <p className="lp-note">الوقت مش هيبدأ غير لما تأكد اسمك في الخطوة الجاية. وإجاباتك بتتحفظ لوحدها لو النت قطع.</p>
          <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
            {loading ? 'بندوّر على اسمك…' : 'التالي'}
          </button>
        </form>
      </AuthLayout>
    );
  }

  /* ==================== 3. النتيجة ==================== */
  if (stage === 'submitted' && result) {
    const pct = result.totalDegree > 0 ? Math.round((result.score / result.totalDegree) * 100) : 0;
    const pending = result.pendingReview || 0;
    const ungraded = result.ungraded || 0; // من غير درجة، فالمجموع لسه ناقص
    const level = pending > 0 ? 'درجة مبدئية' : pct >= 85 ? 'ممتاز' : pct >= 65 ? 'جيد جداً' : pct >= 50 ? 'ناجح' : 'محتاج مراجعة';
    return (
      <main className="max-w-md mx-auto px-4 py-10 sm:py-16 text-center animate-fade-in">
        <h1 className="text-xl sm:text-2xl font-bold text-ink">{pending > 0 ? 'امتحانك اتسلّم' : 'امتحانك اتسلّم واتصحّح'}</h1>
        <p className="mt-1.5 text-sm text-ink-600">{ungraded > 0 ? 'إجاباتك اتسجلت كلها عند مدرسك.' : 'الدرجة اتسجلت عند مدرسك وفي حسابك.'}</p>
        {result.answersVisibility?.visible === false && <p className="mt-1 text-sm text-ink-600">{answersNote(result.answersVisibility.at)}</p>}

        <div className="my-10 flex justify-center">
          <div
            role="img"
            className={`w-44 h-44 rounded-full border-[3px] flex flex-col items-center justify-center -rotate-6 animate-bubble-fill ${pending > 0 ? 'text-ink border-ink' : pct >= 50 ? 'text-grade-700 border-grade' : 'text-pen border-pen'}`}
            aria-label={ungraded > 0 ? gradingLabel(result) : `درجتك ${result.score} من ${result.totalDegree}، ${level}`}
          >
            {ungraded > 0 ? (
              <>
                {result.autoGrading > 0 ? <span className="spinner" aria-hidden="true" /> : <Clock className="w-6 h-6" />}
                <span className="mt-3 text-base font-bold">{gradingLabel(result)}</span>
              </>
            ) : (
              <>
                <span className="font-bold text-4xl leading-none tabular">{result.score}</span>
                <span className="mt-1 text-base tabular">من {result.totalDegree}</span>
                <span className="mt-2 text-xs font-semibold tabular">{level} {pct}%</span>
              </>
            )}
          </div>
        </div>

        {ungraded > 0 && (
          <p className="note mb-3 text-right" role="status">
            {result.autoGrading > 0
              ? `${answersLabel(ungraded)} لسه بتتصحّح. درجتك هتظهر هنا لوحدها، وتقدر تقفل الصفحة وتلاقيها بعدين في حسابك.`
              : `${answersLabel(ungraded)} مستنية مدرسك يصحّحها، ودرجتك هتظهر في حسابك بعدها.`}
          </p>
        )}
        {pending > 0 && ungraded === 0 && (
          <p className="note mb-3 text-right">{answersLabel(pending)} لسه مدرسك هيراجعها بنفسه، والدرجة ممكن تتغيّر بعدها.</p>
        )}
        {autoSubmitReason && <p className="note note-warn mb-3 text-right">{autoSubmitReason}</p>}
        {result.tabSwitchCount > 0 && (
          <p className="note note-warn mb-6 text-right">
            اتسجّل إنك خرجت من صفحة الامتحان {timesLabel(result.tabSwitchCount)}، وده ظاهر في تقرير المدرس وولي الأمر.
          </p>
        )}

        <div className="grid gap-2">
          {/* الحساب اللي على الموبايل بتاع حد تاني: مانوديهوش على نتايجه */}
          {!(joinAs?.guest && readSaved('student_user').id) && (
            <button
              onClick={() => {
                if (onExit) {
                  onExit();
                } else {
                  window.location.href = '/student/dashboard';
                }
              }}
              className="btn-primary btn-lg"
            >
              روح لحسابي ونتايجي
            </button>
          )}
          {result.attemptId && (
            <a href={`/parent/report/${result.attemptId}`} target="_blank" rel="noopener noreferrer" className="btn-outline btn-lg">
              افتح تقرير النتيجة
            </a>
          )}
          <button
            onClick={() => {
              setStage('join');
              setExamData(null);
              setAnswers({});
              setResult(null);
              setAutoSubmitReason('');
              setTabSwitchCount(0);
              tabSwitchCountRef.current = 0;
              setCode('');
            }}
            className="btn-ghost"
          >
            حل امتحان تاني بكود جديد
          </button>
        </div>
      </main>
    );
  }

  if (stage !== 'in_exam' || !examData) return null;

  /* ==================== 2. الامتحان ==================== */
  const paperPages = examData.paperPages || [];
  const hasPaper = paperPages.length > 0 || Boolean(examData.pdfUrl);

  return (
    <div className="select-none min-h-screen flex flex-col" onContextMenu={(e) => e.preventDefault()}>
      <header className="on-ink sticky top-0 z-30 bg-ink text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-bold text-base truncate">{examData.title}</h1>
            <p className="text-xs text-ink-300 truncate tabular">
              حلّيت {answeredCount} من {totalQuestions}
              {tabSwitchCount > 0 && <span className="text-[#FF9E94]">، خرجت {timesLabel(tabSwitchCount)}</span>}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className={`h-10 px-3 rounded-lg inline-flex items-center gap-2 font-bold text-base tabular ${timeLeft < 300 ? 'bg-pen text-white' : 'bg-white/10'}`}
              role="timer"
              aria-label="الوقت المتبقي"
              dir="ltr"
            >
              <Clock className="w-4 h-4" />
              {formatTime(timeLeft)}
            </div>
            <button onClick={askToSubmit} disabled={loading || uploadingPhoto} className="btn-primary">
              {loading ? 'بنسلّم…' : 'سلّم'}
            </button>
          </div>
        </div>
        <div className="h-1 bg-white/10" aria-hidden="true">
          <div
            className="h-full bg-brand-300 origin-right transition-transform duration-300"
            style={{ transform: `scaleX(${totalQuestions ? answeredCount / totalQuestions : 0})` }}
          />
        </div>
      </header>

      {waitingToSend && (
        <Modal label="إجاباتك لسه ماوصلتش" className="sm:max-w-md">
          <WifiOff className="w-8 h-8 text-pen" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-ink">إجاباتك لسه ماوصلتش</h2>
          <p className="mt-2 text-sm text-ink-700">
            الامتحان خلص بس النت واقف. إجاباتك محفوظة على الجهاز ده. سيب الصفحة مفتوحة، وهنسلّمها لوحدنا أول ما النت يرجع.
          </p>
          <button type="button" onClick={() => submitAnswersRef.current()} disabled={loading} className="btn-primary btn-lg w-full mt-6">
            {loading ? 'بنسلّم…' : 'حاول دلوقتي'}
          </button>
        </Modal>
      )}

      {cheatAlert && !waitingToSend && (
        <Modal label="تحذير: خرجت من صفحة الامتحان" className="sm:max-w-md">
          <ShieldAlert className="w-8 h-8 text-pen" />
          <h2 className="mt-3 text-lg font-bold text-ink">خرجت من صفحة الامتحان</h2>
          <p className="mt-2 text-sm text-ink-700">
            دي المرة رقم <strong className="font-bold text-pen tabular">{tabSwitchCount}</strong>. الخروج ده اتسجل وبيظهر لمدرسك وولي أمرك، وعند المرة التالتة الامتحان بيتسلّم لوحده.
          </p>
          <button type="button" onClick={() => setCheatAlert(false)} className="btn-primary btn-lg w-full mt-6">ارجع للامتحان</button>
        </Modal>
      )}

      {hasPaper && (
        <div className="lg:hidden px-4 pt-4">
          <div role="tablist" aria-label="عرض الامتحان" className="segmented w-full">
            {[
              { id: 'paper', label: 'ورقة الأسئلة' },
              { id: 'answers', label: `الإجابة ${answeredCount}/${totalQuestions}` },
            ].map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={mobileTab === t.id} onClick={() => setMobileTab(t.id)} className="flex-1 tabular">
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className={`w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1 ${hasPaper ? 'max-w-6xl lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-6 items-start' : 'max-w-3xl'}`}>
        {hasPaper && (
          <div className={`lg:sticky lg:top-24 relative sheet overflow-hidden h-[calc(100dvh-11rem)] lg:h-[calc(100dvh-8rem)] ${mobileTab === 'answers' ? 'hidden lg:block' : ''}`}>
            {/* علامة مائية باسم ورقم الطالب علشان محدش يصوّر الورقة ويسرّبها */}
            <Watermark name={studentName || 'طالب كَنترول'} phone={parentPhone || 'حماية كَنترول'} count={9} className="opacity-20" />
            {paperPages.length > 0 ? <ExamPaper pages={paperPages} /> : (
              <iframe
                src={`${BACKEND_URL}${examData.pdfUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                className="w-full h-full border-0"
                title="ورقة الأسئلة"
              />
            )}
          </div>
        )}

        <div className={hasPaper && mobileTab === 'paper' ? 'hidden lg:block' : ''}>
          <div className="relative">
            {!hasPaper && <Watermark name={studentName} phone={parentPhone} count={Math.max(6, totalQuestions * 2)} className="opacity-[0.07]" />}
            <ol className="sheet divide-y divide-rule">
              {questions.map((q) => (
                <Question
                  key={q.id}
                  q={q}
                  value={answers[q.id] || ''}
                  image={essayImages[q.id]}
                  uploading={uploadingImageQIds.includes(q.id)}
                  onAnswer={(v) => handleSelectAnswer(q.id, v)}
                  onPickPhoto={() => { photoRef.current = { openedAt: Date.now() }; }}
                  onUpload={(f) => handleUploadEssayImage(q.id, f)}
                  onRemoveImage={() => handleRemoveEssayImage(q.id)}
                />
              ))}
            </ol>
          </div>
          <button onClick={askToSubmit} disabled={loading || uploadingPhoto} className="btn-primary btn-lg w-full mt-4">
            {loading ? 'بنسلّم وبنصحّح، ممكن ياخد دقيقة…' : uploadingPhoto ? 'بنرفع الصورة…' : 'سلّم الامتحان'}
          </button>
        </div>
      </main>
    </div>
  );
}

/** الاختيارات متخزنة {أ: ...} أو [..., ...] بالترتيب */
function byLetter(options) {
  if (!options || !Object.values(options).some(Boolean)) return null;
  // حرف مش موجود خالص: السؤال فيه اختيارين أو تلاتة. موجود وفاضي: امتحان قديم، والحرف نفسه لسه اختيار
  return Object.fromEntries(LETTERS
    .map((l, i) => [l, options[l] ?? options[i]])
    .filter(([, value]) => value !== undefined)
    .map(([l, value]) => [l, value || `الاختيار ${l}`]));
}

/** نص السؤال متخزن JSON لو المدرس كتبه، ونص عادي لو بابل شيت */
function parseQuestion(q) {
  const base = { type: 'MCQ', title: '', options: null, image: q.imageUrl || q.diagramUrl || null };
  try {
    if (q.text?.startsWith('{')) {
      const p = JSON.parse(q.text);
      return {
        type: p.type || 'MCQ',
        title: p.question || '',
        options: byLetter(p.options),
        image: p.imageUrl || p.diagramUrl || base.image,
      };
    }
  } catch (e) {}
  return base;
}

function Watermark({ name, phone, count, className }) {
  return (
    <div aria-hidden="true" className={`absolute inset-0 z-10 pointer-events-none overflow-hidden flex flex-wrap items-center justify-around gap-12 p-6 ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="-rotate-[25deg] text-center text-sm font-semibold tabular text-ink whitespace-nowrap">
          <p>{name}</p>
          <p className="text-xs">{phone}</p>
          <p className="text-xs">{new Date().toLocaleDateString('ar-EG-u-nu-latn')}</p>
        </div>
      ))}
    </div>
  );
}

function Question({ q, value, image, uploading, onAnswer, onPickPhoto, onUpload, onRemoveImage }) {
  const { type, title, options, image: diagram } = parseQuestion(q);
  const fieldId = `answer-${q.id}`;
  const blankCount = countBlanks(title);

  return (
    <li className="p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-bold text-ink tabular">سؤال {q.questionIndex}</h2>
        <span className="text-xs text-ink-500 tabular">{marksLabel(q.degree || 1)}</span>
      </div>
      {title && <MathBlock className="mt-1.5 text-base font-medium text-ink whitespace-pre-line">{title}</MathBlock>}
      {diagram && (
        <img
          src={diagram.startsWith('http') || diagram.startsWith('data:') ? diagram : `${BACKEND_URL}${diagram}`}
          alt={`رسمة سؤال ${q.questionIndex}`}
          loading="lazy"
          className="mt-3 max-h-64 max-w-full w-auto rounded-lg border border-rule object-contain"
        />
      )}

      {type === 'MCQ' && (options ? (
        <div dir={optionsDir(title, options)} className="mt-3 grid sm:grid-cols-2 gap-2">
          {Object.keys(options).map((opt) => {
            const picked = value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onAnswer(opt)}
                aria-pressed={picked}
                aria-label={`السؤال ${q.questionIndex}: اختيار ${opt}، ${options[opt]}`}
                className={`flex items-center gap-3 rounded-lg border p-2.5 text-start transition-colors ${picked ? 'border-ink bg-paper' : 'border-rule-strong hover:border-ink-400'}`}
              >
                <span className={`bubble w-9 h-9 text-sm shrink-0 ${picked ? 'bubble-filled animate-bubble-fill' : ''}`}>{opt}</span>
                <span className="text-sm text-ink"><MathText>{options[opt]}</MathText></span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-4">
          {LETTERS.map((opt) => {
            const picked = value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onAnswer(opt)}
                aria-pressed={picked}
                aria-label={`السؤال ${q.questionIndex}: اختيار ${opt}`}
                className={`bubble w-11 h-11 text-base transition-colors ${picked ? 'bubble-filled animate-bubble-fill' : 'bg-white hover:border-ink hover:text-ink'}`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      ))}

      {type === 'FILL_BLANK' && (
        <div className="mt-3">
          {blankCount > 1 ? (
            <div className="grid sm:grid-cols-2 gap-3">
              {splitBlanks(value, blankCount).map((part, i, parts) => (
                <div key={i}>
                  <label htmlFor={`${fieldId}-${i}`} className="field-label">الفراغ {i + 1}</label>
                  <input
                    id={`${fieldId}-${i}`}
                    type="text"
                    value={part}
                    onChange={(e) => onAnswer(joinBlanks(parts.map((p, k) => (k === i ? e.target.value : p))))}
                    dir={part ? 'auto' : undefined}
                    className="field text-right"
                    autoComplete="off"
                  />
                </div>
              ))}
            </div>
          ) : (
            <>
              <label htmlFor={fieldId} className="field-label">إجابتك</label>
              <input id={fieldId} type="text" value={value} onChange={(e) => onAnswer(e.target.value)} dir={isLtrText(title) ? 'ltr' : value ? 'auto' : undefined} className="field" autoComplete="off" />
            </>
          )}
        </div>
      )}

      {type === 'ESSAY' && (
        <div className="mt-3">
          <label htmlFor={fieldId} className="field-label">اكتب خطوات الحل والناتج</label>
          <textarea id={fieldId} rows={4} value={value} onChange={(e) => onAnswer(e.target.value)} dir={isLtrText(title) ? 'ltr' : value ? 'auto' : undefined} className="field" />
          {image ? (
            <div className="mt-2 flex items-center gap-3 rounded-lg border border-rule p-2">
              <img src={`${BACKEND_URL}${image}`} alt="ورقة حلك" className="w-12 h-12 rounded-md object-cover" />
              <span className="flex-1 text-sm text-ink">صورة ورقة الحل اترفعت</span>
              <button type="button" onClick={onRemoveImage} className="btn-ghost btn-sm">شيلها</button>
            </div>
          ) : (
            <label className={`btn-outline mt-2 cursor-pointer focus-within:ring-2 focus-within:ring-brand ${uploading ? 'opacity-60' : ''}`}>
              {uploading ? <span className="spinner" aria-hidden="true" /> : <Camera className="w-4 h-4" />}
              {uploading ? 'بنرفع الصورة…' : 'أو صوّر ورقة حلك'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={uploading}
                className="sr-only"
                onClick={onPickPhoto}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  onUpload(f);
                }}
              />
            </label>
          )}
        </div>
      )}
    </li>
  );
}
