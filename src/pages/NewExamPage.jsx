import React, { useState, useEffect, useRef } from 'react';
import { answersLabel, marksLabel, questionsLabel, studentsLabel } from '../utils/arabicCount';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, ArrowRight, Camera, Check, Copy, FileText, Image as ImageIcon,
  Crop, Minus, Plus, RefreshCw, Share2, Sparkles, Trash2, Upload, X,
} from 'lucide-react';
import ChoiceCard from '../components/ChoiceCard';
import FigureCropper from '../components/FigureCropper';
import FileDrop from '../components/FileDrop';
import MathText from '../components/MathText';
import MathPreview from '../components/MathPreview';
import { confirmAction, notify } from '../components/Feedback';
import Modal from '../components/Modal';
import NumberInput from '../components/NumberInput';
import { examsAPI, groupsAPI, subscriptionAPI } from '../services/api';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';
import { daysFromNow, endOfDayISO, formatDeadline, toDateTimeInput, toDayInput } from '../utils/examDates';
import { forgetRequest, requestIdFor } from '../utils/requestId';
import { clearDraft, draftOwner, loadDraft, saveDraft, saveDraftFiles } from '../utils/examDraft';
import { LETTERS as letters, countBlanks, findProblem, mergePages, namesQuestionNumber, newQuestion } from '../utils/extraction';
import { fileToSheetImage, fitFigures } from '../utils/image';
import { paperToPages, paperToScans } from '../utils/paper';
import useTheme from '../components/useTheme';

const MAX_UPLOAD_BYTES = 4.2 * 1024 * 1024; // السيرفر بيرفض أي طلب أكبر من 4.5 ميجا

const KEY_CHECK_BATCH = 30; // أسئلة كل طلب مراجعة
const DRAFT_DELAY_MS = 500; // المسودة بتتحفظ لما المدرس يقف عن الكتابة
const PAGES_AT_ONCE = 2; // صفحات بتتقري مع بعض

const listOf = (numbers) => numbers.join('، ');

// تعديل الجزء ده من السؤال معناه إن المدرس راجع الملاحظة اللي عليه
const DOUBT_OF = { text: 'text', options: 'options', correctAnswer: 'answer', steps: 'answer', image: 'figure', degree: 'degree' };

export default function NewExamPage() {
  useTheme();
  const navigate = useNavigate();

  // الخطوة الحالية: 1 = الإعدادات والورقة | 2 = محرر الأسئلة ومفتاح الحل | 3 = تم النشر
  const [step, setStep] = useState(1);

  // طريقة إدخال الأسئلة: 'CUSTOM_QUESTIONS' (كتابة وتخصيص الأسئلة) أو 'ANSWER_SHEET' (بابل شيت سريع)
  const [examType, setExamType] = useState('CUSTOM_QUESTIONS');

  // طريقة تقديم ورقة الامتحان: 'UPLOAD' (رفع ملف) | 'CAMERA' (تصوير بالكاميرا) | 'NONE' (بدون ورقة)
  const [paperSource, setPaperSource] = useState('UPLOAD');

  // بيانات المعلم والمجموعات
  const [loadedGroups, setGroups] = useState(null); // null: لسه بتتحمّل
  const [groupsFailed, setGroupsFailed] = useState(false);
  const groups = loadedGroups || [];
  const [selectedGroup, setSelectedGroup] = useState('');

  // حقول الخطوة 1
  const [title, setTitle] = useState('');
  const [files, setFiles] = useState([]); // ملفات الورقة بالترتيب: صور أو PDF
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [pagesCount, setPagesCount] = useState(0); // 0: الورقة لسه بتتجهّز
  // { files, pages: Promise, scans: Promise, read: Map } صفحات الورقة جاهزة للرفع، ونسخة أوضح للقراءة والقص، واللي اتقرا منها
  const paperRef = useRef(null);
  const [addingPage, setAddingPage] = useState(false); // بيصوّر صفحة كمان
  const [durationMins, setDurationMins] = useState(30);
  const [deadlineDate, setDeadlineDate] = useState(() => toDayInput(daysFromNow(7)));
  const [startsAt, setStartsAt] = useState(''); // فاضي: مفتوح من أول النشر
  const [shuffle, setShuffle] = useState(false); // ترتيب أسئلة مختلف لكل طالب
  const [showAnswersSetting, setShowAnswersSetting] = useState('AFTER_DEADLINE');

  // كاميرا تصوير الامتحان
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment'); // 'environment' (خلفية) أو 'user' (أمامية)
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestRef = useRef(0); // أي طلب فتح أقدم من ده بيتلغي
  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);

  // حقول الخطوة 2: الأسئلة المرنة (اختياري، أكمل، مقالي وخطوات حل)
  const [questions, setQuestions] = useState(() => [newQuestion()]);
  const [cropping, setCropping] = useState(null); // { index, pages } السؤال اللي رسمته بتتقص

  // حقول الخطوة 2: نمط بابل شيت سريع
  const [bubbleCount, setBubbleCount] = useState(10);
  const [rawKeyInput, setRawKeyInput] = useState('');
  const [bubbleAnswersKey, setBubbleAnswersKey] = useState({}); // السؤال اللي مالوش إجابة لسه مش موجود هنا
  const [bubbleDegrees, setBubbleDegrees] = useState({});

  // حالات التحميل والأخطاء والنشر
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdExam, setCreatedExam] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // المسودة: بتتحفظ لوحدها على الجهاز لحد ما الامتحان يتنشر
  const [owner] = useState(draftOwner);
  const [foundDraft, setFoundDraft] = useState(null); // مسودة قديمة مستنية قرار المدرس
  const [draftReady, setDraftReady] = useState(false); // مابنكتبش فوق القديمة قبل ما يقرر
  const [draftState, setDraftState] = useState(''); // '' | 'saved' | 'failed'
  const pendingDraftRef = useRef(null); // آخر شغل لسه ماتحفظش

  // حالات الاستخراج التلقائي للأسئلة بالذكاء الاصطناعي (AI Digitizer)
  const [reading, setReading] = useState(null); // { done, total } الصفحات اللي اتقرت لحد دلوقتي
  const [readNotes, setReadNotes] = useState([]); // أول سطر اللي اتقرا، والباقي اللي ناقص

  // المقالي ليه حد شهري: ننبّه المدرس قبل النشر لو الامتحان هيعدّيه
  const [essayPlan, setEssayPlan] = useState(null); // { left, students }
  const essayCount = questions.filter((q) => q.type === 'ESSAY').length;
  const hasEssays = essayCount > 0;
  useEffect(() => {
    if (!hasEssays) return;
    subscriptionAPI.get()
      .then(({ data }) => {
        const { essays, activeStudentsCount } = data.subscription;
        if (essays) setEssayPlan({ left: essays.left, students: activeStudentsCount });
      })
      .catch(() => {}); // تنبيه بس، والامتحان بيتعمل من غيره
  }, [hasEssays]);
  const essaysNeeded = essayPlan ? essayCount * essayPlan.students : 0;

  // مراجعة إجابات المدرس: كل ملاحظة مربوطة بالسؤال نفسه، فبتختفي أول ما يتعدّل
  const [keyIssues, setKeyIssues] = useState([]);
  const [keyUnsure, setKeyUnsure] = useState([]);
  const [keyCheck, setKeyCheck] = useState({ status: 'idle', message: '' }); // idle | checking | clean | issues | failed

  const checkKey = async (list) => {
    setKeyIssues([]);
    setKeyUnsure([]);
    setKeyCheck({ status: 'checking', message: '' });
    const issues = [];
    const unsure = [];
    try {
      for (let from = 0; from < list.length; from += KEY_CHECK_BATCH) {
        const batch = list.slice(from, from + KEY_CHECK_BATCH);
        const payload = batch.map((q) => ({
          type: q.type, text: q.text, options: q.type === 'MCQ' ? q.options : null,
          correctAnswer: q.correctAnswer, steps: q.steps
        }));
        const room = MAX_UPLOAD_BYTES - new Blob([JSON.stringify(payload)]).size - 10_000;
        const images = await fitFigures(batch.map((q) => q.image), room);
        const { data } = await examsAPI.aiCheckKey({
          subject: title, questions: payload.map((q, i) => ({ ...q, imageUrl: images[i] }))
        });
        issues.push(...data.issues.map((issue) => ({ ...issue, question: batch[issue.index] })));
        unsure.push(...(data.unsure || []).map((index) => batch[index]));
        setKeyIssues([...issues]);
        setKeyUnsure([...unsure]);
      }
      const notes = [
        issues.length > 0 && `راجع ${questionsLabel(issues.length)}. الملاحظة مكتوبة تحت السؤال.`,
        unsure.length > 0 && `المراجعة مش متأكدة من ${questionsLabel(unsure.length)}. الملاحظة تحت السؤال، والقرار ليك.`,
      ].filter(Boolean);
      setKeyCheck(notes.length > 0
        ? { status: 'issues', message: notes.join(' ') }
        : { status: 'clean', message: 'راجعنا الإجابات ومالقيناش غلط واضح. المراجعة دي بتساعدك، والقرار ليك.' });
    } catch (err) {
      setKeyCheck({ status: 'failed', message: err.response?.data?.error || 'مقدرناش نراجع كل الإجابات دلوقتي. راجعها بنفسك.' });
    }
  };

  const scansOf = (paper) => {
    paper.scans ||= paperToScans(paper.files).catch((err) => {
      paper.scans = null;
      throw err;
    });
    return paper.scans;
  };

  // كل صفحة بتتقري لوحدها. اللي اتقرا بيفضل محفوظ، فالمحاولة التانية للصفحات اللي ماتقرتش بس
  const readPages = async (paper, scans) => {
    if (paper.read.size === scans.length) paper.read.clear();
    const waiting = scans.map((_, page) => page).filter((page) => !paper.read.has(page));
    const failed = [];
    let firstError = null;
    let blocked = false;
    setReading({ done: paper.read.size, total: scans.length });

    const worker = async () => {
      while (waiting.length > 0 && !blocked) {
        const page = waiting.shift();
        try {
          const { data } = await examsAPI.aiExtractQuestions(scans[page]);
          paper.read.set(page, { page, ...data.data });
        } catch (err) {
          firstError ||= err;
          failed.push(page);
          blocked = [401, 403].includes(err.response?.status); // الباقة أو الدخول: باقي الصفحات هترجع بنفس الرد
        }
        setReading({ done: paper.read.size, total: scans.length });
      }
    };
    await Promise.all(Array.from({ length: PAGES_AT_ONCE }, worker));
    if (paper.read.size === 0) throw firstError;
    return { read: [...paper.read.values()].sort((a, b) => a.page - b.page), failed: failed.sort((a, b) => a - b) };
  };

  const handleAIExtractQuestions = async () => {
    const paper = paperRef.current;
    if (!paper || reading) return;
    if (questions.some((q) => q.text.trim()) && !(await confirmAction({
      title: 'نستبدل الأسئلة المكتوبة؟',
      body: 'الأسئلة اللي هتطلع من الورقة هتيجي مكان الأسئلة الموجودة دلوقتي.',
      confirmLabel: 'استبدلها'
    }))) return;

    setReading({ done: 0, total: 0 });
    setError('');
    setReadNotes([]);
    try {
      const { read, failed } = await readPages(paper, await scansOf(paper));
      if (paperRef.current !== paper) return; // غيّر الورقة وهي بتتقري

      const { examTitle, questions: found, missing, guessedDegrees } = mergePages(read);
      if (found.length === 0) {
        setError(failed.length > 0
          ? `مقدرناش نقرا صفحة ${listOf(failed.map((p) => p + 1))}، والباقي مفيهوش أسئلة. جرّب تاني.`
          : 'مالقيناش أسئلة في الورقة. اتأكد إن الصورة واضحة ومعدولة، وجرّب تاني.');
        return;
      }

      if (!title.trim() && examTitle) setTitle(examTitle);
      setQuestions(found);
      setExamType('CUSTOM_QUESTIONS');
      const figures = found.filter((q) => q.image).length;
      setReadNotes([
        `استخرجنا ${questionsLabel(found.length)}${figures > 0 ? `، منهم ${figures} برسومات` : ''}. راجعهم على الورقة قبل النشر.`,
        failed.length > 0 && `صفحة ${listOf(failed.map((p) => p + 1))} ماتقرتش. ارجع واضغط «استخرج الأسئلة» تاني، وهنقراها هي بس.`,
        missing.length > 0 && `في الورقة سؤال رقم ${listOf(missing)} ومش موجود هنا. راجعه وضيفه.`,
        guessedDegrees && 'الأسئلة اللي درجتها مش مكتوبة في الورقة حطّينا لها درجة، ودرجتين للمقالي. عدّلها لو مختلفة.',
      ].filter(Boolean));
      checkKey(found);
      stopCamera();
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'مقدرناش نقرا الورقة. راجع النت وجرّب تاني.');
    } finally {
      setReading(null);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('teacher_token');
    if (!token) {
      navigate('/teacher/login');
      return;
    }
    loadGroups();

    return () => {
      stopCamera();
    };
  }, []);

  // ==========================================
  // المسودة
  // ==========================================
  useEffect(() => {
    if (!owner) return;
    let left = false;
    loadDraft(owner)
      .then((draft) => {
        if (left) return;
        if (draft) setFoundDraft(draft);
        else setDraftReady(true);
      })
      .catch(() => { if (!left) setDraftState('failed'); }); // متصفح مانع التخزين: الصفحة شغالة عادي
    return () => { left = true; };
  }, [owner]);

  const started = Boolean(title.trim() || files.length > 0 || rawKeyInput.trim() || Object.keys(bubbleAnswersKey).length > 0
    || questions.some((q) => q.text.trim() || q.image || Object.values(q.options).some((o) => o.trim())));

  const flushDraft = () => {
    const form = pendingDraftRef.current;
    pendingDraftRef.current = null;
    if (!form) return;
    saveDraft(owner, form).then(() => setDraftState('saved')).catch(() => setDraftState('failed'));
  };

  useEffect(() => {
    if (!draftReady || !started || step === 3) return;
    pendingDraftRef.current = {
      step, examType, paperSource, title, selectedGroup, durationMins, startsAt, deadlineDate, showAnswersSetting, shuffle,
      questions, bubbleCount, rawKeyInput, bubbleAnswersKey, bubbleDegrees, readNotes
    };
    const timer = setTimeout(flushDraft, DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draftReady, started, step, examType, paperSource, title, selectedGroup, durationMins, startsAt, deadlineDate, showAnswersSetting,
    shuffle, questions, bubbleCount, rawKeyInput, bubbleAnswersKey, bubbleDegrees, readNotes]);

  useEffect(() => {
    if (!draftReady || step === 3) return;
    saveDraftFiles(owner, files).catch(() => setDraftState('failed'));
  }, [draftReady, files]);

  // قفل الصفحة أو الخروج منها قبل ما آخر تعديل يتحفظ
  useEffect(() => {
    const onHide = () => { if (document.hidden) flushDraft(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flushDraft);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flushDraft);
      flushDraft();
    };
  }, []);

  const resumeDraft = () => {
    const { form, files: savedFiles } = foundDraft;
    setExamType(form.examType);
    setPaperSource(form.paperSource);
    setTitle(form.title);
    setSelectedGroup(form.selectedGroup);
    setDurationMins(form.durationMins);
    // المواعيد اللي فاتت والمسودة مركونة بترجع للأصل
    setStartsAt(form.startsAt && new Date(form.startsAt) > new Date() ? form.startsAt : '');
    const deadlinePassed = Boolean(form.deadlineDate) && form.deadlineDate < toDayInput(new Date());
    if (!deadlinePassed) setDeadlineDate(form.deadlineDate);
    setShowAnswersSetting(form.showAnswersSetting);
    setShuffle(form.shuffle);
    setQuestions(form.questions);
    setBubbleCount(form.bubbleCount);
    setRawKeyInput(form.rawKeyInput);
    setBubbleAnswersKey(form.bubbleAnswersKey);
    setBubbleDegrees(form.bubbleDegrees);
    setReadNotes(form.readNotes);
    if (savedFiles.length > 0) choosePaper(savedFiles);
    setStep(deadlinePassed ? 1 : form.step);
    setFoundDraft(null);
    setDraftReady(true);
    if (deadlinePassed) notify('آخر يوم للتسليم اللي كنت حاطه فات، فحطّينا يوم جديد. راجعه.');
  };

  const discardDraft = () => {
    clearDraft(owner).catch(() => {});
    setFoundDraft(null);
    setDraftReady(true);
  };

  const loadGroups = async () => {
    setGroupsFailed(false);
    try {
      const res = await groupsAPI.getAll();
      const loadedGroups = res.data.groups || [];
      setGroups(loadedGroups);
      if (loadedGroups.length > 0) {
        setSelectedGroup((current) => current || loadedGroups[0].id);
      }
    } catch (err) {
      console.error('Failed to load groups:', err);
      setGroupsFailed(true);
      // المسودة محفوظة، فبيرجع لشغله بعد ما يدخل
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('teacher_token');
        navigate('/teacher/login');
      }
    }
  };

  // ==========================================
  // دوال الكاميرا الحية لتصوير ورقة الامتحان
  // ==========================================
  const startCamera = async (facing = cameraFacing) => {
    setCameraError('');
    stopCamera();
    const request = cameraRequestRef.current;

    try {
      setIsCameraActive(true);
      const constraints = {
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      // المدرس قفلها أو ساب الصفحة والمتصفح لسه بيفتح الكاميرا
      if (request !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      if (request !== cameraRequestRef.current) return;
      console.warn('Camera error:', err);
      setIsCameraActive(false);
      setCameraError('الكاميرا مافتحتش من المتصفح. استخدم زرار «كاميرا الموبايل».');
    }
  };

  const stopCamera = () => {
    cameraRequestRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const toggleCameraFacing = () => {
    const newFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(newFacing);
    if (isCameraActive) {
      startCamera(newFacing);
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (blob) {
        const photoFile = new File([blob], `exam-camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        choosePaper([...files, photoFile]);
        stopCamera();
      }
    }, 'image/jpeg', 0.92);
  };

  // الورقة بتتجهّز أول ما تتختار، علشان أي مشكلة فيها تبان هنا مش وقت النشر
  const choosePaper = async (list) => {
    const before = paperRef.current;
    const added = before && before.files.every((f, i) => f === list[i]); // ضاف صفحات على نفس الورقة
    setError('');
    setAddingPage(false);
    setPagesCount(0);
    setFiles(list);
    showPreview(list[0]);

    const paper = { files: list, pages: paperToPages(list), scans: null, read: new Map(added ? before.read : []) };
    paperRef.current = paper;
    try {
      const pages = await paper.pages;
      if (paperRef.current === paper) setPagesCount(pages.length);
    } catch (err) {
      if (paperRef.current !== paper) return; // اختار ورقة تانية خلاص
      notify(err.message, 'error');
      if (!added) {
        handleClearFile();
        return;
      }
      // الصفحة الجديدة مافتحتش: الورقة اللي كانت موجودة تفضل
      paperRef.current = before;
      setFiles(before.files);
      showPreview(before.files[0]);
      setPagesCount((await before.pages).length);
    }
  };

  const showPreview = (first) => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFilePreviewUrl(first?.type.startsWith('image/') ? URL.createObjectURL(first) : null);
  };

  const pickFiles = (e, { add = false } = {}) => {
    const picked = [...e.target.files];
    e.target.value = '';
    if (picked.length > 0) choosePaper(add ? [...files, ...picked] : picked);
  };

  const handleClearFile = () => {
    showPreview(null);
    setFiles([]);
    setAddingPage(false);
    paperRef.current = null;
    stopCamera();
  };

  // ==========================================
  // دوال إدارة الأسئلة المرنة (MCQ, Fill in blank, Essay)
  // ==========================================
  const handleAddQuestion = (defaultType = 'MCQ') => {
    setQuestions(prev => [...prev, newQuestion(defaultType)]);
  };

  const handleRemoveQuestion = (index) => {
    if (questions.length <= 1) return;
    setQuestions(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateQuestion = (index, field, value) => {
    setQuestions(prev => {
      const updated = [...prev];
      const doubts = updated[index].doubts.filter((d) => d.about !== DOUBT_OF[field]);
      updated[index] = { ...updated[index], [field]: value, doubts };
      return updated;
    });
  };

  // القص من نفس الورقة المرفوعة، سواء السؤال اتقرا منها أو اتكتب بالإيد
  const openCropper = async (index) => {
    try {
      const pages = await scansOf(paperRef.current);
      setCropping({ index, pages });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleQuestionTypeChange = (index, newType) => {
    setQuestions(prev => {
      const updated = [...prev];
      const current = updated[index];
      updated[index] = {
        ...current,
        type: newType,
        correctAnswer: newType === 'MCQ' && !letters.includes(current.correctAnswer) ? '' : current.correctAnswer,
        degree: newType === 'ESSAY' ? Math.max(2, current.degree) : current.degree
      };
      return updated;
    });
  };

  const handleUpdateOption = (qIndex, letter, val) => {
    setQuestions(prev => {
      const updated = [...prev];
      updated[qIndex] = {
        ...updated[qIndex],
        doubts: updated[qIndex].doubts.filter((d) => d.about !== 'options'),
        options: {
          ...updated[qIndex].options,
          [letter]: val
        }
      };
      return updated;
    });
  };

  // ==========================================
  // دوال نمط البابل شيت السريع
  // ==========================================
  const changeBubbleCount = (delta) => {
    const newCount = Math.max(1, bubbleCount + delta);
    setBubbleCount(newCount);
  };

  const handleSelectBubbleOption = (qNum, letter) => {
    setBubbleAnswersKey(prev => ({ ...prev, [qNum]: letter }));
  };

  const handleAutoFillBubbleKey = () => {
    if (!rawKeyInput.trim()) return;
    const normalized = rawKeyInput
      .replace(/[0-9\-.:,،]/g, ' ')
      .replace(/[Aaا]/g, 'أ')
      .replace(/[Bb]/g, 'ب')
      .replace(/[Cc]/g, 'ج')
      .replace(/[Dd]/g, 'د');

    const matches = normalized.match(/[أبجد]/g);
    if (!matches || matches.length === 0) {
      notify('مالقيناش حروف إجابات. اكتب مثلاً: أ ب ج د أ ب', 'error');
      return;
    }

    const newKey = {};
    const newDegrees = {};
    matches.forEach((letter, idx) => {
      newKey[idx + 1] = letter;
      newDegrees[idx + 1] = bubbleDegrees[idx + 1] || 1;
    });

    setBubbleCount(matches.length);
    setBubbleAnswersKey(newKey);
    setBubbleDegrees(newDegrees);
  };

  // ==========================================
  // الانتقال للخطوة 2
  // ==========================================
  const handleProceedToStep2 = (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('اكتب عنوان الامتحان الأول');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!deadlineDate && showAnswersSetting === 'AFTER_DEADLINE') {
      setError('حدّد آخر يوم للتسليم، علشان الإجابات تظهر بعده');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (deadlineDate && deadlineDate < toDayInput(new Date())) {
      setError('آخر يوم للتسليم فات. اختار يوم لسه جاي');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const wrongStart = startProblem();
    if (wrongStart) {
      setError(wrongStart);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    stopCamera();
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startProblem = () => (startsAt && deadlineDate && new Date(startsAt) >= new Date(endOfDayISO(deadlineDate))
    ? 'ميعاد فتح الامتحان لازم يكون قبل آخر يوم للتسليم'
    : null);

  // ==========================================
  // حفظ ونشر الامتحان
  // ==========================================
  const goToQuestion = (index) => document.getElementById(`question-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const handlePublish = async (andShareWhatsApp = false) => {
    // من غير القايمة الامتحان كان هيتنشر لكل المجموعات من غير ما المدرس يعرف
    if (!loadedGroups) {
      notify('مجموعاتك لسه ماظهرتش. استنى ثانية وجرّب تاني.', 'error');
      loadGroups();
      return;
    }
    if (examType === 'CUSTOM_QUESTIONS') {
      const problem = findProblem(questions);
      if (problem) {
        notify(problem.message, 'error');
        goToQuestion(problem.index);
        return;
      }
      const onPaper = hidesPaper ? questions.findIndex((q) => q.type === 'MCQ' && !Object.values(q.options).some((o) => o.trim())) : -1;
      if (onPaper >= 0) {
        notify(`اكتب اختيارات سؤال ${onPaper + 1}، لأن الورقة مش هتظهر للطلبة مع الترتيب المختلف`, 'error');
        goToQuestion(onPaper);
        return;
      }
      if (doubtful.length > 0 && !(await confirmAction({
        title: `لسه ماراجعتش ملاحظات ${questionsLabel(doubtful.length)}`,
        body: `راجع سؤال ${listOf(doubtful.map((i) => i + 1))} على الورقة. أي غلط فيهم هيأثر على درجات كل الطلبة.`,
        confirmLabel: 'انشر كده'
      }))) {
        goToQuestion(doubtful[0]);
        return;
      }
    } else {
      const empty = Array.from({ length: bubbleCount }, (_, i) => i + 1).filter((n) => !bubbleAnswersKey[n]);
      if (empty.length > 0) {
        notify(`اختار إجابة سؤال ${listOf(empty.slice(0, 5))}${empty.length > 5 ? ' والباقي' : ''}`, 'error');
        document.getElementById(`bubble-${empty[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('type', examType);
      formData.append('durationMins', durationMins);
      formData.append('showAnswers', showAnswersSetting);
      if (deadlineDate) formData.append('endsAt', endOfDayISO(deadlineDate));
      if (startsAt) formData.append('startsAt', new Date(startsAt).toISOString());

      const groupToAssign = groupId;
      if (groupToAssign) {
        formData.append('groupIds', groupToAssign);
      }

      const pages = paperRef.current && !hidesPaper ? await paperRef.current.pages : [];
      pages.forEach((page) => formData.append('paperPages', page));
      let uploadBytes = pages.reduce((sum, page) => sum + page.size, 0);

      let activeQCount = 0;

      if (examType === 'CUSTOM_QUESTIONS') {
        const questionsPayload = questions.map((q) => ({
          type: q.type,
          text: q.text.trim(),
          options: q.type === 'MCQ' ? q.options : null,
          correctAnswer: q.type === 'MCQ' 
            ? q.correctAnswer
            : (q.correctAnswer || q.steps || ''),
          steps: q.steps || '',
          modelAnswer: q.steps || q.correctAnswer || '',
          degree: parseFloat(q.degree) || 1.0,
          explanation: q.explanation || q.steps || '',
          shuffle: shuffled
        }));
        const room = MAX_UPLOAD_BYTES - uploadBytes - new Blob([JSON.stringify(questionsPayload)]).size - 10_000;
        const images = await fitFigures(questions.map((q) => q.image), room);

        const questionsJson = JSON.stringify(questionsPayload.map((q, i) => ({ ...q, imageUrl: images[i] })));
        uploadBytes += new Blob([questionsJson]).size;
        formData.append('questionsData', questionsJson);
        activeQCount = questions.length;
      } else {
        // ANSWER_SHEET
        const numbers = Array.from({ length: bubbleCount }, (_, i) => i + 1);
        formData.append('quickKey', numbers.map((n) => bubbleAnswersKey[n]).join(' '));
        formData.append('quickDegrees', numbers.map((n) => bubbleDegrees[n] || 1).join(' '));
        activeQCount = bubbleCount;
      }

      if (uploadBytes > MAX_UPLOAD_BYTES) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setError('صور الامتحان ده كتير على رفعة واحدة. شيل شوية رسومات، أو قسّمه على امتحانين.');
        return;
      }

      const publishId = `publish:${owner || ''}`;
      formData.append('requestId', requestIdFor(publishId, formData));
      const res = await examsAPI.create(formData);
      const newExam = res.data.exam;
      forgetRequest(publishId);
      pendingDraftRef.current = null;
      setDraftReady(false);
      if (owner) clearDraft(owner).catch(() => {});

      setCreatedExam({
        ...newExam,
        questionCount: activeQCount
      });

      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (andShareWhatsApp) {
        const waLink = createExamShareWhatsAppLink(
          newExam.title,
          newExam.generalCode || 'DIRECT',
          newExam.durationMins,
          activeQCount,
          newExam.endsAt,
          newExam.startsAt
        );
        window.open(waLink, '_blank');
      }
    } catch (err) {
      console.error(err);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setError(err.response?.data?.error || 'الامتحان مااتنشرش. راجع النت وجرّب تاني، شغلك لسه موجود.');
    } finally {
      setLoading(false);
    }
  };

  // حساب مجموع الدرجات
  const totalDegreesCalculated = examType === 'CUSTOM_QUESTIONS'
    ? questions.reduce((sum, q) => sum + (parseFloat(q.degree) || 1), 0)
    : Array.from({ length: bubbleCount }).reduce((sum, _, i) => sum + (parseFloat(bubbleDegrees[i + 1]) || 1), 0);

  const activeQuestionsTotalCount = examType === 'CUSTOM_QUESTIONS'
    ? questions.length
    : bubbleCount;

  const leave = () => {
    stopCamera();
    navigate('/teacher/dashboard');
  };
  const doubtful = questions.flatMap((q, i) => (q.doubts.length > 0 ? [i] : []));
  const hasPaper = files.length > 0;
  const shuffled = shuffle && examType === 'CUSTOM_QUESTIONS';
  const hidesPaper = shuffled && hasPaper; // ترقيم الورقة هيبقى غير ترقيم الطالب
  const groupId = (groups.find((g) => g.id === selectedGroup) || groups[0])?.id || ''; // مجموعة المسودة ممكن تكون اتحذفت

  return (
    <div className="min-h-screen bg-paper text-right">

      <header className="on-ink bg-ink text-white sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={leave} className="btn-icon -mr-2" aria-label="ارجع للوحة التحكم" title="ارجع للوحة التحكم">
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-bold text-base truncate">{title.trim() || 'امتحان جديد'}</p>
              {step < 3 && started && draftState && (
                <p className="text-xs text-ink-300 truncate">{draftState === 'saved' ? 'محفوظ على الجهاز ده' : 'المسودة مش بتتحفظ'}</p>
              )}
            </div>
          </div>

          <ol className="flex items-center gap-2 shrink-0" aria-label="خطوات إنشاء الامتحان">
            {[
              { n: 1, label: 'الإعدادات' },
              { n: 2, label: 'الأسئلة' },
              { n: 3, label: 'النشر' },
            ].map((s) => {
              const done = step > s.n;
              const current = step === s.n;
              return (
                <li key={s.n} className="flex items-center gap-1.5" aria-current={current ? 'step' : undefined}>
                  <span className={`bubble w-7 h-7 text-xs ${done ? 'bubble-right' : current ? 'bg-white border-white text-ink' : 'border-ink-400 text-ink-300'}`}>
                    {done ? <Check className="w-4 h-4" /> : s.n}
                  </span>
                  <span className={`text-xs ${current ? 'font-semibold hidden min-[400px]:inline' : 'hidden md:inline text-ink-300'}`}>{s.label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </header>

      <main key={step} className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-32 animate-fade-in">

        {error && (
          <p role="alert" className="note note-pen mb-6 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-1" />
            {error}
          </p>
        )}
        {readNotes.length > 0 && step < 3 && (
          <div role="status" className="mb-6 space-y-2">
            {readNotes.map((note, i) => <p key={note} className={`note ${i === 0 ? 'note-grade' : 'note-warn'}`}>{note}</p>)}
          </div>
        )}

        {/* ================= الخطوة 1: الإعدادات ================= */}
        {step === 1 && (
          <>
            <h1 className="text-xl sm:text-2xl font-bold text-ink">إعدادات الامتحان</h1>

            <div className="mt-6 sheet divide-y divide-rule">
              <div className="sheet-pad space-y-6">
                <div>
                  <label htmlFor="exam-title" className="field-label">عنوان الامتحان</label>
                  <input
                    id="exam-title"
                    type="text"
                    placeholder="مثال: فيزياء الباب الأول، قانون أوم"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="field"
                    required
                  />
                </div>

                <fieldset>
                  <legend className="field-label">نوع الامتحان</legend>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <ChoiceCard name="exam-type" checked={examType === 'CUSTOM_QUESTIONS'} onChange={() => setExamType('CUSTOM_QUESTIONS')} title="أسئلة مكتوبة" tag="من صورة">
                      صوّر ورقة الامتحان والأسئلة تتكتب لوحدها، أو اكتبها بنفسك. اختياري وأكمل ومقالي.
                    </ChoiceCard>
                    <ChoiceCard name="exam-type" checked={examType === 'ANSWER_SHEET'} onChange={() => setExamType('ANSWER_SHEET')} title="بابل شيت" tag="الأسرع للسنتر">
                      اكتب المفتاح في سطر واحد، واطبع ورقة إجابة تتصحح بالكاميرا.
                    </ChoiceCard>
                  </div>
                  {examType === 'CUSTOM_QUESTIONS' && (
                    <label className="mt-4 flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} className="mt-1 w-4 h-4 shrink-0" />
                      <span>
                        <span className="block text-sm font-semibold text-ink">رتّب الأسئلة ترتيب مختلف لكل طالب</span>
                        <span className="block text-xs text-ink-600">علشان اللي جنب بعض ماينقلوش. ماتختارهاش لو فيه أسئلة على قطعة أو مبنية على بعض.</span>
                      </span>
                    </label>
                  )}
                </fieldset>
              </div>

              {/* ورقة الأسئلة */}
              <section className="sheet-pad space-y-4" aria-labelledby="paper-title">
                <div>
                  <h2 id="paper-title" className="text-base font-bold text-ink">
                    {examType === 'CUSTOM_QUESTIONS' ? 'صوّر الورقة، والأسئلة تتكتب لوحدها (اختياري)' : 'ورقة الأسئلة (اختياري)'}
                  </h2>
                  {examType === 'CUSTOM_QUESTIONS' && (
                    <p className="mt-1 text-sm text-ink-700">
                      ضيف الورقة واضغط «استخرج الأسئلة». بتطلع بإجاباتها، وأي سؤال مش متأكدين منه بيبقى عليه ملاحظة تراجعه.
                    </p>
                  )}
                  <p className="mt-1 text-sm text-ink-600">
                    {shuffled ? 'هتستخرج منها الأسئلة بس، ومش هتظهر للطلبة لأن ترتيب كل طالب مختلف.' : 'الورقة نفسها هتظهر للطلبة وهم بيحلوا.'}
                  </p>
                </div>

                <div className="segmented w-full sm:w-auto" role="group" aria-label="طريقة إضافة الورقة">
                  <button
                    type="button"
                    aria-pressed={paperSource === 'UPLOAD'}
                    onClick={() => {
                      stopCamera();
                      setPaperSource('UPLOAD');
                    }}
                    className="grow"
                  >
                    ارفع ملف
                  </button>
                  <button
                    type="button"
                    aria-pressed={paperSource === 'CAMERA'}
                    onClick={() => {
                      setPaperSource('CAMERA');
                      startCamera();
                    }}
                    className="grow"
                  >
                    صوّرها
                  </button>
                  <button
                    type="button"
                    aria-pressed={paperSource === 'NONE'}
                    onClick={() => {
                      stopCamera();
                      handleClearFile();
                      setPaperSource('NONE');
                    }}
                    className="grow"
                  >
                    من غير ورقة
                  </button>
                </div>

                {paperSource === 'NONE' ? (
                  <p className="text-sm text-ink-600">هتكتب الأسئلة في الخطوة الجاية، وتظهر للطلبة على الشاشة.</p>
                ) : hasPaper && !addingPage ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 rounded-lg border border-rule p-3">
                      {filePreviewUrl ? (
                        <img src={filePreviewUrl} alt="ورقة الأسئلة" className="w-14 h-14 object-cover rounded-md" />
                      ) : (
                        <FileText className="w-6 h-6 mx-2 text-ink-500 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink truncate">{files.length > 1 ? 'ورقة الأسئلة' : paperSource === 'CAMERA' ? 'صورة الورقة' : files[0].name}</p>
                        <p role="status" className="text-xs text-ink-500 tabular">
                          {pagesCount === 0 ? 'بنجهّز الورقة…' : pagesCount === 1 ? 'صفحة واحدة، جاهزة' : pagesCount === 2 ? 'صفحتين، جاهزين' : `${pagesCount} ${pagesCount > 10 ? 'صفحة' : 'صفحات'}، جاهزة`}
                        </p>
                      </div>
                      {paperSource === 'CAMERA' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingPage(true);
                            startCamera();
                          }}
                          className="btn-outline btn-sm shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                          صفحة
                        </button>
                      ) : (
                        <label className="btn-outline btn-sm shrink-0 cursor-pointer focus-within:ring-2 focus-within:ring-brand">
                          <Plus className="w-4 h-4" />
                          صفحة
                          <input ref={fileInputRef} type="file" accept=".pdf,image/*" multiple className="sr-only" onChange={(e) => pickFiles(e, { add: true })} />
                        </label>
                      )}
                      <button type="button" onClick={handleClearFile} className="btn-icon hover:text-pen" aria-label="شيل الورقة" title="شيل الورقة">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="rounded-lg bg-paper p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-ink-700">
                        الذكاء الاصطناعي ينقل الأسئلة برسوماتها ويعلّم على الإجابة الصح، وانت تراجعها قبل النشر.
                      </p>
                      <button type="button" disabled={Boolean(reading) || pagesCount === 0} onClick={handleAIExtractQuestions} className={`${examType === 'CUSTOM_QUESTIONS' ? 'btn-primary' : 'btn-outline'} shrink-0`}>
                        {reading ? <span className="spinner" aria-hidden="true" /> : <Sparkles className="w-4 h-4" />}
                        {!reading ? 'استخرج الأسئلة' : reading.total > 1 ? `اتقرا ${reading.done} من ${reading.total}…` : 'بيقرا الورقة…'}
                      </button>
                    </div>
                  </div>
                ) : paperSource === 'UPLOAD' ? (
                  <FileDrop
                    icon={Upload}
                    inputRef={fileInputRef}
                    accept=".pdf,image/*"
                    title="اختار ملف الورقة"
                    hint="صورة أو أكتر، أو PDF لحد 20 صفحة"
                    multiple
                    onChange={pickFiles}
                  />
                ) : (
                  <div className="space-y-3">
                    <div className="relative w-full h-64 sm:h-80 bg-ink rounded-lg overflow-hidden flex items-center justify-center">
                      {isCameraActive ? (
                        <>
                          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                          <div className="absolute inset-4 border-2 border-white/60 rounded-md pointer-events-none" aria-hidden="true" />
                        </>
                      ) : (
                        <button type="button" onClick={() => startCamera()} className="btn-primary">
                          <Camera className="w-4 h-4" />
                          شغّل الكاميرا
                        </button>
                      )}
                    </div>
                    {cameraError && <p role="alert" className="note note-warn">{cameraError}</p>}
                    <div className="flex flex-wrap items-center gap-2">
                      {isCameraActive && (
                        <button type="button" onClick={capturePhoto} className="btn-primary">
                          <Camera className="w-4 h-4" />
                          صوّر الورقة
                        </button>
                      )}
                      {isCameraActive && (
                        <button type="button" onClick={toggleCameraFacing} className="btn-outline">
                          <RefreshCw className="w-4 h-4" />
                          بدّل الكاميرا
                        </button>
                      )}
                      <label className="btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-brand">
                        كاميرا الموبايل
                        <input ref={mobileCameraInputRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pickFiles(e, { add: true })} />
                      </label>
                      {addingPage && (
                        <button
                          type="button"
                          onClick={() => {
                            stopCamera();
                            setAddingPage(false);
                          }}
                          className="btn-ghost"
                        >
                          كفاية كده
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* المجموعة والوقت */}
              <section className="sheet-pad grid sm:grid-cols-2 gap-x-4 gap-y-5" aria-label="المجموعة والوقت">
                <div>
                  <label htmlFor="exam-group" className="field-label">المجموعة</label>
                  <select id="exam-group" value={groupId} onChange={(e) => setSelectedGroup(e.target.value)} className="field">
                    {groups.length === 0 && <option value="">{loadedGroups ? 'من غير مجموعة (كود عام)' : groupsFailed ? 'مجموعاتك مااتحمّلتش' : 'مجموعاتك بتتحمّل…'}</option>}
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({studentsLabel(g._count?.students || 0)})
                      </option>
                    ))}
                  </select>
                  {groupsFailed && (
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-pen" role="alert">
                      راجع النت وحمّلها تاني.
                      <button type="button" onClick={loadGroups} className="btn-outline btn-sm">حمّل المجموعات</button>
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="exam-mins" className="field-label">المدة بالدقايق</label>
                  <NumberInput id="exam-mins" inputMode="numeric" min={5} max={300} value={durationMins} onChange={(n) => setDurationMins(Math.round(n))} className="field" />
                  <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="مدد سريعة">
                    {[15, 30, 45, 60].map((mins) => (
                      <button key={mins} type="button" aria-pressed={durationMins === mins} onClick={() => setDurationMins(mins)} className={`${durationMins === mins ? 'btn-ink' : 'btn-outline'} btn-sm px-0`}>
                        {mins}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="min-w-0">
                  <label htmlFor="exam-start" className="field-label">يفتح للطلبة (اختياري)</label>
                  <input id="exam-start" type="datetime-local" min={toDateTimeInput(new Date())} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="field px-2" />
                  <span className="field-hint">{startsAt ? 'قبل الميعاد ده محدش يقدر يدخل أو يشوف الأسئلة.' : 'من غير ميعاد، بيفتح أول ما تنشره.'}</span>
                </div>
                <div className="min-w-0">
                  <label htmlFor="exam-deadline" className="field-label">آخر يوم للتسليم</label>
                  <input id="exam-deadline" type="date" min={toDayInput(new Date())} value={deadlineDate} onChange={(e) => setDeadlineDate(e.target.value)} className="field" />
                  <span className="field-hint">{deadlineDate ? 'الامتحان بيقفل 12 بالليل في آخر اليوم ده.' : 'من غير يوم، الامتحان بيفضل مفتوح.'}</span>
                </div>
              </section>

              <fieldset className="sheet-pad">
                <legend className="sr-only">الطالب يشوف الإجابات الصح إمتى</legend>
                <h2 className="text-base font-bold text-ink">الطالب يشوف الإجابات الصح إمتى؟</h2>
                <p className="text-sm text-ink-600">درجته بتظهرله أول ما يسلّم في كل الحالات.</p>
                <div className="mt-4 grid sm:grid-cols-3 gap-3">
                  <ChoiceCard name="show-answers" checked={showAnswersSetting === 'AFTER_DEADLINE'} onChange={() => setShowAnswersSetting('AFTER_DEADLINE')} title="بعد ما الموعد يخلص" tag="الأفضل">
                    محدش يصوّر الإجابات لحد لسه ماحلّش.
                  </ChoiceCard>
                  <ChoiceCard name="show-answers" checked={showAnswersSetting === 'INSTANT'} onChange={() => setShowAnswersSetting('INSTANT')} title="أول ما يسلّم">
                    الإجابات وخطوات الحل بتظهر على طول.
                  </ChoiceCard>
                  <ChoiceCard name="show-answers" checked={showAnswersSetting === 'MANUAL'} onChange={() => setShowAnswersSetting('MANUAL')} title="لما أنا أقرر">
                    بتفضل مخفية لحد ما تظهرها من صفحة الامتحان.
                  </ChoiceCard>
                </div>
              </fieldset>
            </div>

            <ActionBar>
              <button type="button" onClick={leave} className="btn-outline">إلغاء</button>
              <button type="button" onClick={handleProceedToStep2} className="btn-primary flex-1 sm:flex-none">
                {examType === 'CUSTOM_QUESTIONS' ? 'التالي: الأسئلة' : 'التالي: مفتاح الإجابة'}
                <ArrowLeft className="w-4 h-4" />
              </button>
            </ActionBar>
          </>
        )}

        {/* ================= الخطوة 2: الأسئلة أو المفتاح ================= */}
        {step === 2 && (
          <>
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-ink">{examType === 'CUSTOM_QUESTIONS' ? 'الأسئلة' : 'مفتاح الإجابة'}</h1>
                <p className="text-sm text-ink-600 tabular">{questionsLabel(activeQuestionsTotalCount)}، المجموع {marksLabel(totalDegreesCalculated)}</p>
              </div>
              <button type="button" onClick={() => setStep(1)} className="btn-ghost btn-sm">عدّل الإعدادات</button>
            </div>

            {/* ---- أسئلة مكتوبة ---- */}
            {examType === 'CUSTOM_QUESTIONS' && (
              <div className="mt-6 space-y-4">
                {doubtful.length > 0 && (
                  <div className="note note-warn" role="status">
                    <p className="font-semibold">راجع {questionsLabel(doubtful.length)} على الورقة</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {doubtful.map((i) => (
                        <button key={i} type="button" onClick={() => goToQuestion(i)} className="btn-outline btn-sm tabular">سؤال {i + 1}</button>
                      ))}
                    </div>
                  </div>
                )}
                {shuffled && questions.some((q) => namesQuestionNumber(q.text)) && (
                  <p className="note note-warn" role="status">
                    سؤال {questions.findIndex((q) => namesQuestionNumber(q.text)) + 1} مذكور فيه رقم سؤال تاني، فالترتيب هيفضل واحد لكل الطلبة. شيل الرقم لو عايزه يختلف.
                  </p>
                )}
                {questions.map((q, qIndex) => {
                  const issue = keyIssues.find((item) => item.question === q);
                  const unsure = keyUnsure.includes(q) && !q.doubts.some((d) => d.about === 'answer');
                  return (
                    <section key={qIndex} id={`question-${qIndex}`} className="sheet sheet-pad space-y-4 scroll-mt-20" aria-label={`سؤال ${qIndex + 1}`}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
                        <h2 className="text-base font-bold text-ink">سؤال {qIndex + 1}</h2>
                        <div className="segmented order-last sm:order-none w-full sm:w-auto" role="group" aria-label="نوع السؤال">
                          {[['MCQ', 'اختياري'], ['FILL_BLANK', 'أكمل'], ['ESSAY', 'مقالي أو مسألة']].map(([type, label]) => (
                            <button key={type} type="button" aria-pressed={q.type === type} onClick={() => handleQuestionTypeChange(qIndex, type)} className="flex-1 whitespace-nowrap">
                              {label}
                            </button>
                          ))}
                        </div>
                        <div className="mr-auto flex items-center gap-2">
                          <label className="flex items-center gap-2 text-sm text-ink-600">
                            الدرجة
                            <NumberInput
                              inputMode="decimal"
                              min={0.25}
                              max={100}
                              step="0.25"
                              value={q.degree}
                              onChange={(n) => handleUpdateQuestion(qIndex, 'degree', n)}
                              className="field h-9 w-16 px-2 text-center"
                            />
                          </label>
                          {questions.length > 1 && (
                            <button type="button" onClick={() => handleRemoveQuestion(qIndex)} className="btn-icon hover:text-pen hover:bg-pen-100" aria-label={`احذف سؤال ${qIndex + 1}`} title="احذف السؤال">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {q.doubts.length > 0 && (
                        <div className="note note-warn flex flex-col sm:flex-row sm:items-center gap-3">
                          <ul className="flex-1 space-y-1">
                            {q.doubts.map((d) => <li key={d.message}>{d.message}</li>)}
                          </ul>
                          <button
                            type="button"
                            onClick={() => setQuestions((prev) => prev.map((item) => (item === q ? { ...item, doubts: [] } : item)))}
                            className="btn-outline btn-sm shrink-0 self-start sm:self-auto"
                          >
                            <Check className="w-4 h-4" />
                            راجعته
                          </button>
                        </div>
                      )}

                      <div>
                        <label htmlFor={`q-text-${qIndex}`} className="field-label">نص السؤال</label>
                        <textarea
                          id={`q-text-${qIndex}`}
                          rows={Math.min(8, Math.max(2, q.text.split('\n').length + Math.floor(q.text.length / 90)))}
                          value={q.text}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'text', e.target.value)}
                          dir={q.text ? 'auto' : undefined}
                          placeholder={
                            q.type === 'MCQ'
                              ? 'مثال: ما هي وحدة قياس شدة التيار الكهربائي؟'
                              : q.type === 'FILL_BLANK'
                              ? 'مثال: وحدة قياس المقاومة الكهربائية هي ......'
                              : 'مثال: احسب المقاومة المكافئة للدائرة وشدة التيار الكلي، ووضّح خطوات الحل'
                          }
                          className="field"
                          required
                        />
                        <MathPreview question={q} />
                        {q.image && (
                          <img src={q.image} alt={`رسمة سؤال ${qIndex + 1}`} className="mt-3 max-h-64 max-w-full w-auto rounded-lg border border-rule object-contain" />
                        )}
                        <div className="mt-1 -mr-3 flex flex-wrap items-center">
                          {hasPaper && (
                            <button type="button" onClick={() => openCropper(qIndex)} className="btn-ghost btn-sm">
                              <Crop className="w-4 h-4" />
                              {q.image ? 'عدّل القص' : 'قص رسمة من الورقة'}
                            </button>
                          )}
                          <label className="btn-ghost btn-sm cursor-pointer focus-within:ring-2 focus-within:ring-brand">
                            <ImageIcon className="w-4 h-4" />
                            {q.image ? 'غيّر الصورة' : hasPaper ? 'ارفع صورة' : 'ضيف رسمة أو صورة'}
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const selected = e.target.files?.[0];
                                e.target.value = '';
                                if (!selected) return;
                                fileToSheetImage(selected, 1400, 0.85)
                                  .then((image) => handleUpdateQuestion(qIndex, 'image', image))
                                  .catch(() => notify('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.', 'error'));
                              }}
                            />
                          </label>
                          {q.image && (
                            <button type="button" onClick={() => handleUpdateQuestion(qIndex, 'image', null)} className="btn-ghost btn-sm">شيل الرسمة</button>
                          )}
                        </div>
                      </div>

                      {q.type === 'MCQ' && (
                        <fieldset>
                          <legend className="field-label">الاختيارات. اضغط على حرف الإجابة الصح</legend>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {letters.map((letter) => {
                              const isCorrect = q.correctAnswer === letter;
                              return (
                                <div key={letter} className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateQuestion(qIndex, 'correctAnswer', letter)}
                                    aria-pressed={isCorrect}
                                    aria-label={`الإجابة الصح ${letter}`}
                                    title={`خلّي (${letter}) هي الإجابة الصح`}
                                    className={`bubble w-10 h-10 text-sm shrink-0 transition-colors ${isCorrect ? 'bubble-right' : 'bg-white hover:border-ink'}`}
                                  >
                                    {letter}
                                  </button>
                                  <input
                                    type="text"
                                    value={q.options[letter] || ''}
                                    onChange={(e) => handleUpdateOption(qIndex, letter, e.target.value)}
                                    placeholder={`الاختيار ${letter}`}
                                    aria-label={`نص الاختيار ${letter}`}
                                    dir="auto"
                                    className="field flex-1 min-w-0 text-right"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </fieldset>
                      )}

                      {q.type === 'FILL_BLANK' && (
                        <div>
                          <label htmlFor={`q-fill-${qIndex}`} className="field-label">الإجابة الصح</label>
                          <input
                            id={`q-fill-${qIndex}`}
                            type="text"
                            value={q.correctAnswer}
                            onChange={(e) => handleUpdateQuestion(qIndex, 'correctAnswer', e.target.value)}
                            placeholder="مثال: أوم أو Ohm"
                            dir={q.correctAnswer ? 'auto' : undefined}
                            className="field text-right"
                            required
                          />
                          <span className="field-hint">
                            {countBlanks(q.text) > 1
                              ? `السؤال فيه ${countBlanks(q.text)} فراغات. اكتب إجابة كل فراغ بالترتيب وبينهم فاصلة. الدرجة بتتقسم عليهم بالتساوي.`
                              : 'لو أكتر من إجابة تنفع، اكتب بينهم «أو». ولو مطلوبين كلهم مع بعض، افصلهم بفاصلة. لو الوحدة مهمة اكتبها.'}
                          </span>
                        </div>
                      )}

                      {q.type === 'ESSAY' && (
                        <div>
                          <label htmlFor={`q-steps-${qIndex}`} className="field-label">خطوات الحل النموذجية</label>
                          <textarea
                            id={`q-steps-${qIndex}`}
                            rows={3}
                            value={q.steps}
                            onChange={(e) => {
                              handleUpdateQuestion(qIndex, 'steps', e.target.value);
                              handleUpdateQuestion(qIndex, 'correctAnswer', e.target.value);
                            }}
                            placeholder={'القانون (درجة)\nالتعويض بالأرقام (درجة)\nالناتج ووحدة القياس (درجة)'}
                            className="field"
                            required
                          />
                          <span className="field-hint">اكتب كل النقط المطلوبة، ودرجة كل نقطة لو حابب. التصحيح بيمشي عليها مع كل الطلبة.</span>
                        </div>
                      )}

                      {unsure && <p className="note note-warn">المراجعة مش متأكدة من إجابة السؤال ده. بص عليها بنفسك.</p>}
                      {issue && (
                        <div className="note note-warn space-y-1" role="status">
                          <p className="font-semibold">راجع إجابة السؤال ده</p>
                          <p><MathText>{issue.reason}</MathText></p>
                          {q.type !== 'ESSAY' && <p>الإجابة المقترحة: <span className="font-semibold"><MathText>{issue.suggestedAnswer}</MathText></span></p>}
                          {(q.type === 'FILL_BLANK' || letters.includes(issue.suggestedAnswer)) && q.type !== 'ESSAY' && (
                            <button type="button" onClick={() => handleUpdateQuestion(qIndex, 'correctAnswer', issue.suggestedAnswer)} className="btn-outline btn-sm">
                              استخدم الإجابة دي
                            </button>
                          )}
                        </div>
                      )}

                      <div>
                        <label htmlFor={`q-note-${qIndex}`} className="field-label">توضيح للطالب (اختياري)</label>
                        <input
                          id={`q-note-${qIndex}`}
                          type="text"
                          value={q.explanation}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'explanation', e.target.value)}
                          placeholder="بيظهرله وهو بيراجع نتيجته"
                          className="field"
                        />
                      </div>
                    </section>
                  );
                })}

                <div className="rounded-sheet border border-dashed border-ink-400 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <p className="text-sm font-semibold text-ink-700">ضيف سؤال</p>
                  <div className="grid grid-cols-3 sm:flex gap-2">
                    <button type="button" onClick={() => handleAddQuestion('MCQ')} className="btn-outline px-2 sm:px-4"><Plus className="w-4 h-4" />اختياري</button>
                    <button type="button" onClick={() => handleAddQuestion('FILL_BLANK')} className="btn-outline px-2 sm:px-4"><Plus className="w-4 h-4" />أكمل</button>
                    <button type="button" onClick={() => handleAddQuestion('ESSAY')} className="btn-outline px-2 sm:px-4"><Plus className="w-4 h-4" />مقالي</button>
                  </div>
                </div>

                {hasEssays && essaysNeeded > essayPlan?.left && (
                  <p className="note note-warn" role="status">
                    {essayPlan.left === 0
                      ? 'إجابات المقالي في الامتحان ده هتصحّحها بنفسك، لأن مفيش رصيد تصحيح مقالي في باقتك دلوقتي.'
                      : `لو كل طلابك سلّموا، المقالي هيوصل لـ ${answersLabel(essaysNeeded)}، وفاضل في باقتك ${answersLabel(essayPlan.left)} الشهر ده. الزيادة هتصحّحها بنفسك.`}
                  </p>
                )}

                <div className="sheet p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 text-sm">
                    <p className="font-semibold text-ink">راجع إجاباتك قبل النشر</p>
                    <p role="status" className={keyCheck.status === 'issues' ? 'text-warn-700' : 'text-ink-600'}>
                      {keyCheck.message || 'الذكاء الاصطناعي بيحل الامتحان لوحده، وينبّهك لو إجابة شكلها غلط.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={keyCheck.status === 'checking' || questions.some((q) => !q.text.trim())}
                    onClick={() => checkKey(questions)}
                    className="btn-outline shrink-0"
                  >
                    {keyCheck.status === 'checking' ? <span className="spinner" aria-hidden="true" /> : <Sparkles className="w-4 h-4" />}
                    {keyCheck.status === 'checking' ? 'بيراجع الإجابات…' : 'راجع الإجابات'}
                  </button>
                </div>
              </div>
            )}

            {/* ---- بابل شيت ---- */}
            {examType === 'ANSWER_SHEET' && (
              <div className="mt-6 sheet divide-y divide-rule">
                <div className="sheet-pad">
                  <label htmlFor="quick-key" className="field-label">اكتب المفتاح كله في سطر واحد</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="quick-key"
                      type="text"
                      value={rawKeyInput}
                      onChange={(e) => setRawKeyInput(e.target.value)}
                      placeholder="أ ب ج د أ ب ج د"
                      className="field sm:flex-1 tracking-[0.1em]"
                    />
                    <button type="button" onClick={handleAutoFillBubbleKey} className="btn-ink">املأ الورقة</button>
                  </div>
                  <span className="field-hint">عدد الأسئلة بيتظبط لوحده على عدد الحروف. وينفع كمان a b c d أو 1-أ 2-ب.</span>
                </div>

                <div className="sheet-pad flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-ink">عدد الأسئلة</h2>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => changeBubbleCount(-1)} className="btn-outline w-11 px-0" aria-label="شيل سؤال"><Minus className="w-4 h-4" /></button>
                    <span className="w-10 text-center text-lg font-bold tabular" aria-live="polite">{bubbleCount}</span>
                    <button type="button" onClick={() => changeBubbleCount(1)} className="btn-outline w-11 px-0" aria-label="ضيف سؤال"><Plus className="w-4 h-4" /></button>
                    <button type="button" onClick={() => changeBubbleCount(5)} className="btn-outline">+5</button>
                  </div>
                </div>

                <ol className="px-4 sm:px-6 py-2 grid sm:grid-cols-2 gap-x-10">
                  {Array.from({ length: bubbleCount }, (_, index) => {
                    const qNum = index + 1;
                    const currentAnswer = bubbleAnswersKey[qNum];
                    return (
                      <li key={qNum} id={`bubble-${qNum}`} className="flex items-center justify-between gap-2 py-2.5 border-b border-rule">
                        <span className="w-7 text-sm font-semibold text-ink tabular">{qNum}</span>
                        <div className="flex items-center gap-1.5 sm:gap-2" role="group" aria-label={`إجابة سؤال ${qNum}`}>
                          {letters.map((letter) => (
                            <button
                              key={letter}
                              type="button"
                              aria-pressed={currentAnswer === letter}
                              onClick={() => handleSelectBubbleOption(qNum, letter)}
                              className={`bubble w-9 h-9 text-sm transition-colors ${currentAnswer === letter ? 'bubble-filled' : 'bg-white hover:border-ink'}`}
                            >
                              {letter}
                            </button>
                          ))}
                        </div>
                        <label className="flex items-center gap-1.5 text-xs text-ink-500">
                          الدرجة
                          <NumberInput
                            inputMode="decimal"
                            min={0.25}
                            max={100}
                            step="0.25"
                            value={bubbleDegrees[qNum] || 1}
                            onChange={(n) => setBubbleDegrees(prev => ({ ...prev, [qNum]: n }))}
                            className="field h-9 w-14 px-1 text-center"
                          />
                        </label>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            <ActionBar>
              <button type="button" onClick={() => setStep(1)} className="btn-outline">رجوع</button>
              <button type="button" disabled={loading} onClick={() => handlePublish(true)} className="btn-outline sm:mr-auto" title="انشر وابعت الكود على واتساب">
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">انشر وابعت على</span> واتساب
              </button>
              <button type="button" disabled={loading} onClick={() => handlePublish(false)} className="btn-primary flex-1 sm:flex-none">
                {loading ? 'بننشر الامتحان…' : 'انشر الامتحان'}
              </button>
            </ActionBar>
          </>
        )}

        {/* ================= الخطوة 3: اتنشر ================= */}
        {step === 3 && createdExam && (
          <div className="max-w-md mx-auto py-6 text-center">
            <span className="bubble bubble-right w-14 h-14 mx-auto animate-bubble-fill"><Check className="w-7 h-7" /></span>
            <h1 className="mt-5 text-xl sm:text-2xl font-bold text-ink">الامتحان اتنشر</h1>
            <p className="mt-1 text-sm text-ink-600">
              {createdExam.title}، {questionsLabel(createdExam.questionCount || activeQuestionsTotalCount)}، المجموع {marksLabel(createdExam.totalDegree || totalDegreesCalculated)}
            </p>
            {createdExam.startsAt && new Date(createdExam.startsAt) > new Date() && <p className="mt-1 text-sm font-semibold text-ink">هيفتح للطلبة {formatDeadline(createdExam.startsAt)}</p>}
            {createdExam.endsAt && <p className="mt-1 text-sm text-ink-600">آخر موعد للتسليم {formatDeadline(createdExam.endsAt)}</p>}

            <div className="sheet mt-7 p-5">
              <p className="text-sm text-ink-600">كود دخول الطلاب</p>
              <p className="mt-1 text-3xl font-bold text-ink tracking-[0.12em] tabular" dir="ltr">{createdExam.generalCode || 'DIRECT'}</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdExam.generalCode || '');
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="btn-outline"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
                  {copiedCode ? 'اتنسخ' : 'انسخ الكود'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const studentUrl = `${window.location.origin}/student/exam/${createdExam.generalCode || ''}`;
                    navigator.clipboard.writeText(studentUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="btn-outline"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
                  {copiedLink ? 'اتنسخ' : 'انسخ الرابط'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-2">
              <button
                type="button"
                onClick={() => {
                  const waLink = createExamShareWhatsAppLink(
                    createdExam.title,
                    createdExam.generalCode || 'DIRECT',
                    createdExam.durationMins,
                    createdExam.questionCount || activeQuestionsTotalCount,
                    createdExam.endsAt,
                    createdExam.startsAt
                  );
                  window.open(waLink, '_blank');
                }}
                className="btn-primary btn-lg"
              >
                <Share2 className="w-4 h-4" />
                ابعته للطلبة على واتساب
              </button>
              <button type="button" onClick={() => navigate('/teacher/dashboard')} className="btn-ghost">روح للوحة التحكم</button>
            </div>
          </div>
        )}
      </main>

      {foundDraft && (
        <Modal label="امتحان ماكملتوش" className="sm:max-w-md">
          <h2 className="text-lg font-bold text-ink">عندك امتحان ماكملتوش</h2>
          <p className="mt-2 text-sm text-ink-700">
            «{foundDraft.form.title.trim() || 'من غير عنوان'}»، آخر تعديل {formatDeadline(foundDraft.form.savedAt)}.
          </p>
          <p className="mt-1 text-sm text-ink-600">لو بدأت من جديد، المسودة دي هتتمسح.</p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={resumeDraft} className="btn-primary flex-1">كمّل عليه</button>
            <button type="button" onClick={discardDraft} className="btn-outline">ابدأ من جديد</button>
          </div>
        </Modal>
      )}

      {cropping && (
        <FigureCropper
          pages={cropping.pages}
          spot={questions[cropping.index].figureSpot}
          questionNumber={cropping.index + 1}
          onClose={() => setCropping(null)}
          onCrop={(image, figureSpot) => {
            handleUpdateQuestion(cropping.index, 'image', image);
            handleUpdateQuestion(cropping.index, 'figureSpot', figureSpot);
            setCropping(null);
          }}
        />
      )}
    </div>
  );
}

/* شريط الإجراءات: ثابت تحت على كل الشاشات */
function ActionBar({ children }) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-30 bg-white shadow-bar pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 sm:justify-between">{children}</div>
    </div>
  );
}
