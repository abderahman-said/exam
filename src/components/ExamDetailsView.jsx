import React, { useState, useEffect, useRef } from 'react';
import { answersLabel, marksLabel, minutesLabel, questionsLabel, studentsLabel, timesLabel } from '../utils/arabicCount';
import {
  AlertTriangle, ArrowRight, Camera, Check, Copy, CopyPlus, Download, Image as ImageIcon,
  MessageCircleQuestion, MessageSquare, Pencil, Printer, Share2, Shuffle, Sparkles, Trash2,
} from 'lucide-react';
import { examsAPI, BACKEND_URL } from '../services/api';
import { createParentResultWhatsAppLink, createExamShareWhatsAppLink } from '../utils/whatsapp';
import DuplicateExamModal from './DuplicateExamModal';
import AnswerSheet from './AnswerSheet';
import ExamAssistant from './ExamAssistant';
import ExamSchedule from './ExamSchedule';
import MathText, { MathBlock } from './MathText';
import QuestionsEditor from './QuestionsEditor';
import ReviewQueue from './ReviewQueue';
import SendResults, { sortForSending } from './SendResults';
import { fileToSheetImage, fitInRequest } from '../utils/image';
import { answerText } from '../utils/answerText';
import { useSentResults } from '../utils/useSentResults';
import { PageHeader } from './AppShell';
import Modal, { ModalHeader } from './Modal';
import PaperPhotos from './PaperPhotos';
import { confirmAction, notify } from './Feedback';


const MODEL_LABELS = { A: 'أ', B: 'ب', C: 'ج', D: 'د' };

export default function ExamDetailsView({ examId, onBack, onOpenStudent, onOpenEssayGrader }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [showSendResults, setShowSendResults] = useState(false);
  const [sentResults, markSent] = useSentResults(examId);
  const [selectedAttemptForDetails, setSelectedAttemptForDetails] = useState(null);
  // مساعد المدرس: { attempt } لطالب معيّن، أو {} للامتحان كله. لكل واحد محادثته
  const [assistant, setAssistant] = useState(null);
  const [chats, setChats] = useState({});

  // حالات النماذج والموديلات الأربعة
  const [showModels, setShowModels] = useState(false);
  const [copiedModel, setCopiedModel] = useState('');

  // حالة طباعة ورقة البابل شيت A4
  const [showPrintModal, setShowPrintModal] = useState(false);

  // حالات ماسح الكاميرا OMR
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [scannedName, setScannedName] = useState('');
  const [scannedParentPhone, setScannedParentPhone] = useState('');
  const [scanModel, setScanModel] = useState('A');
  const [scanSubmitting, setScanSubmitting] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(null);
  const [uploadedSheetBase64, setUploadedSheetBase64] = useState(null);
  const [scanBreakdown, setScanBreakdown] = useState([]);
  const [scanNameImage, setScanNameImage] = useState(null); // خط الطالب، لما نعرفه من رقم الموبايل
  const [scanReview, setScanReview] = useState(null); // قراءة مشكوك فيها تنتظر مراجعة المعلم
  const [scanPages, setScanPages] = useState([]); // صور صفحات الورقة الحالية، مكان كل صفحة برقمها
  const [printModel, setPrintModel] = useState('A');

  // حالات مراجعة إجابات الطالب بالذكاء الاصطناعي واعتماد درجات المعلم. بمفتاح الإجابة، مش السؤال، علشان نتيجة طالب ماتظهرش عند غيره
  const [aiReviewLoading, setAiReviewLoading] = useState({});
  const [aiReviewResults, setAiReviewResults] = useState({});
  const [gradingDegreeMap, setGradingDegreeMap] = useState({});
  const [savingGradeId, setSavingGradeId] = useState(null);
  const [distributingBonusId, setDistributingBonusId] = useState(null);
  const [gradingPending, setGradingPending] = useState(false);
  const [reopeningId, setReopeningId] = useState(null);
  const [showQuestions, setShowQuestions] = useState(false);
  const [approving, setApproving] = useState(false);
  const autoGradedRef = useRef(null); // الامتحان اللي حاولنا نصحّح الباقي منه لوحدنا

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestRef = useRef(0); // آخر طلب فتح للكاميرا. أي طلب أقدم بيتلغي

  const handleAiReviewQuestion = async (ans) => {
    setAiReviewLoading(prev => ({ ...prev, [ans.id]: true }));
    try {
      const res = await examsAPI.aiGradeEssay({ answerId: ans.id });
      if (res.data.success && res.data.grading) {
        setAiReviewResults(prev => ({ ...prev, [ans.id]: res.data.grading }));
        if (res.data.grading.score !== undefined) {
          setGradingDegreeMap(prev => ({ ...prev, [ans.id]: res.data.grading.score }));
        }
      }
    } catch (err) {
      notify(err.response?.data?.error || 'مقدرناش نراجع الإجابة دلوقتي. جرّب تاني.', 'error');
    } finally {
      setAiReviewLoading(prev => ({ ...prev, [ans.id]: false }));
    }
  };

  const handleUpdateGrade = async (attemptId, answerId, maxDegree, degree) => {
    try {
      setSavingGradeId(answerId);
      const res = await examsAPI.updateAnswerGrade(attemptId, answerId, {
        degreeEarned: degree,
        isCorrect: degree >= (maxDegree * 0.5)
      });
      if (res.data?.newTotalScore !== undefined) {
        setSelectedAttemptForDetails(prev => ({
          ...prev,
          score: res.data.newTotalScore,
          answers: prev.answers.map(a => a.id === answerId ? res.data.updatedAnswer : a)
        }));
        await loadExamDetails();
      }
      notify('الدرجة اتحفظت ومجموع الطالب اتحدّث');
    } catch (err) {
      notify(err.response?.data?.error || 'فشل تحديث الدرجة', 'error');
    } finally {
      setSavingGradeId(null);
    }
  };

  const handleBonusDegree = async (questionId, qIndex) => {
    const ok = await confirmAction({
      title: `تدّي درجة سؤال ${qIndex} لكل الطلبة؟`,
      body: 'الدرجة هتتضاف لكل اللي دخلوا الامتحان، والمجاميع هتتحسب من جديد.',
      confirmLabel: 'ادّي الدرجة للكل',
    });
    if (!ok) return;
    try {
      setDistributingBonusId(questionId);
      const res = await examsAPI.distributeBonusDegree(exam.id, questionId);
      notify(res.data.message || 'الدرجة اتضافت لكل الطلبة');
      await loadExamDetails();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل منح الدرجة', 'error');
    } finally {
      setDistributingBonusId(null);
    }
  };

  const handleResolveReview = async (item, degree) => {
    try {
      setSavingGradeId(item.answerId);
      const raised = degree !== item.degreeEarned;
      await examsAPI.updateAnswerGrade(item.attemptId, item.answerId, {
        degreeEarned: degree,
        isCorrect: degree >= item.maxDegree * 0.5,
        ...(item.appealStatus === 'PENDING' && {
          appealStatus: raised ? 'APPROVED' : 'REJECTED',
          teacherFeedback: raised ? 'المدرس راجع الإجابة وعدّل الدرجة.' : 'المدرس راجع الإجابة وأكّد الدرجة.'
        })
      });
      notify('الدرجة اتحفظت ومجموع الطالب اتحدّث');
      await loadExamDetails();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل حفظ الدرجة', 'error');
    } finally {
      setSavingGradeId(null);
    }
  };

  // السيرفر بيصحّح مجموعة في كل مرة، فبنكمّل لحد ما يخلصوا أو التصحيح يقف
  const handleGradePending = async ({ auto = false } = {}) => {
    setGradingPending(true);
    let graded = 0;
    try {
      let last;
      do {
        last = (await examsAPI.gradePending(examId, auto)).data;
        graded += last.graded;
      } while (last.more);
      // المحاولة اللي من غير ضغطة المدرس مابتزعجوش لو ماكملتش، والزرار لسه موجود
      if (!auto || (graded > 0 && last.remaining === 0)) notify(last.remaining > 0
        ? `التصحيح وقف. اتصحّح ${graded}، وفاضل ${last.remaining}. جرّب تاني بعد شوية.`
        : last.overLimit > 0
          ? `اتصحّح ${graded}. ${answersLabel(last.overLimit)} مقالي زيادة عن حد باقتك، صحّحها بنفسك.`
          : 'كل الإجابات اتصحّحت', last.remaining > 0 ? 'error' : undefined);
    } catch (err) {
      if (!auto) notify(err.response?.data?.error || 'فشل تصحيح الإجابات. جرّب تاني.', 'error');
    } finally {
      setGradingPending(false);
      await loadExamDetails();
    }
  };

  // إجابات التصحيح وقف قبل ما يخلّصها: بنكمّلها أول ما المدرس يفتح الامتحان
  useEffect(() => {
    if (!data?.ungradedCount || String(data.exam?.id) !== String(examId) || autoGradedRef.current === examId) return;
    autoGradedRef.current = examId;
    handleGradePending({ auto: true });
  }, [data, examId]);

  const handleExportExcel = async () => {
    try {
      const { data: file } = await examsAPI.exportExcel(examId);
      const url = URL.createObjectURL(file);
      const link = Object.assign(document.createElement('a'), { href: url, download: `نتائج ${data.exam.title}.xlsx` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      notify('ملف Excel مااتحمّلش. جرّب تاني.', 'error');
    }
  };

  const handleDeleteExam = async () => {
    const taken = data.exam.attempts?.length || 0;
    const ok = await confirmAction({
      title: `تحذف امتحان ${data.exam.title}؟`,
      body: taken > 0 ? `نتايج ${studentsLabel(taken)} هتتمسح معاه، من عندك ومن حساباتهم. الحذف مابيرجعش، فنزّل Excel الأول لو محتاجها.` : 'الحذف مابيرجعش.',
      confirmLabel: 'احذف الامتحان',
      danger: true,
    });
    if (!ok) return;
    try {
      await examsAPI.delete(examId);
      notify('الامتحان اتحذف');
      onBack();
    } catch (err) {
      notify(err.response?.data?.error || 'الامتحان مااتحذفش. جرّب تاني.', 'error');
    }
  };

  const handleReopen = async (item) => {
    const ok = await confirmAction({
      title: `تدّي ${item.studentName} وقته من الأول؟`,
      body: `هيرجع لنفس الامتحان ومعاه ${minutesLabel(data.exam.durationMins)} كاملة.`,
      confirmLabel: 'ادّيله وقت جديد',
    });
    if (!ok) return;
    setReopeningId(item.attemptId);
    try {
      await examsAPI.reopenAttempt(examId, item.attemptId);
      notify(`${item.studentName} يقدر يدخل الامتحان دلوقتي بنفس الكود`);
      await loadExamDetails();
    } catch (err) {
      notify(err.response?.data?.error || 'الوقت ماتجددش. جرّب تاني.', 'error');
    } finally {
      setReopeningId(null);
    }
  };

  // edits: الدرجات اللي المدرس كتبها بإيده ولسه ماحفظهاش، { answerId: 'الدرجة' }
  const handleApproveAll = async (items, edits) => {
    const typed = items.filter((item) => edits[item.answerId] !== undefined && edits[item.answerId] !== String(item.degreeEarned));
    const wrong = typed.find((item) => edits[item.answerId] === '' || !(Number(edits[item.answerId]) >= 0 && Number(edits[item.answerId]) <= item.maxDegree));
    if (wrong) {
      notify(`راجع درجة ${wrong.studentName} في سؤال ${wrong.questionIndex}: لازم تكون من 0 لـ ${wrong.maxDegree}`, 'error');
      return;
    }
    const ok = await confirmAction({
      title: `تعتمد ${answersLabel(items.length)}؟`,
      body: (typed.length > 0 ? `${answersLabel(typed.length)} بالدرجة اللي كتبتها، والباقي بالدرجة المقترحة. ` : 'بدرجاتها المقترحة. ') + 'هتخرج من القائمة، وتقدر تعدّل أي درجة بعدها من «الإجابات».',
      confirmLabel: 'اعتمدها',
    });
    if (!ok) return;
    setApproving(true);
    try {
      for (const item of typed) {
        const degree = Number(edits[item.answerId]);
        await examsAPI.updateAnswerGrade(item.attemptId, item.answerId, { degreeEarned: degree, isCorrect: degree >= item.maxDegree * 0.5 });
      }
      const rest = items.filter((item) => !typed.includes(item)).map((item) => item.answerId);
      const approved = rest.length > 0 ? (await examsAPI.approveSuggested(examId, rest)).data.approved : 0;
      notify(`اتعتمدت ${answersLabel(typed.length + approved)}`);
    } catch (err) {
      notify(err.response?.data?.error || 'جزء من الدرجات مااتعتمدش. راجع اللي فاضل وجرّب تاني.', 'error');
    } finally {
      await loadExamDetails();
      setApproving(false);
    }
  };

  useEffect(() => {
    loadExamDetails();
  }, [examId]);

  const loadExamDetails = async () => {
    try {
      setLoading(true);
      const res = await examsAPI.getById(examId);
      setData(res.data);
    } catch (err) {
      console.error(err);
      notify('مقدرناش نحمّل الامتحان. جرّب تاني.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // نقفل الكاميرا لو المعلم ساب الصفحة وهي شغالة
  useEffect(() => () => {
    cameraRequestRef.current += 1;
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  if (loading && !data) {
    return (
      <div role="status" aria-label="جارٍ تحميل النتائج" className="space-y-6">
        <div className="space-y-3">
          <div className="skeleton h-8 w-64" />
          <div className="skeleton h-4 w-48" />
        </div>
        <div className="skeleton h-24 w-full rounded-sheet" />
        <div className="skeleton h-80 w-full rounded-sheet" />
      </div>
    );
  }

  if (!data || !data.exam) {
    return (
      <div className="sheet px-6 py-14 text-center">
        <h2 className="text-base font-bold">الامتحان مش ظاهر</h2>
        <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button onClick={loadExamDetails} className="btn-primary">حاول تاني</button>
          <button onClick={onBack} className="btn-outline">كل الامتحانات</button>
        </div>
      </div>
    );
  }

  const { exam, analytics, models, triageQueue = [], examAnomalies = [] } = data;
  const attempts = exam.attempts || [];
  const questionsCount = exam.questions?.length || 0;
  const sheetPageSize = data.sheetPageSize || 40;
  const sheetPagesCount = Math.max(1, Math.ceil(questionsCount / sheetPageSize));
  const pageNumbers = Array.from({ length: sheetPagesCount }, (_, i) => i);
  // أول صفحة لسه ماتصورتش، أو -1 لو كلهم جاهزين
  const nextScanPage = pageNumbers.findIndex((i) => !scanPages[i]);
  const rows = attempts.map((att, idx) => ({
    att,
    rank: idx + 1,
    percentage: exam.totalDegree > 0 ? Math.round((att.score / exam.totalDegree) * 100) : 0,
    waLink: createParentResultWhatsAppLink(att, exam),
  }));
  const sending = sortForSending(rows, sentResults);
  // الأسئلة اللي نسبة الغلط فيها عالية جداً + أصعب الأسئلة، في قايمة واحدة من غير تكرار
  const hardQuestions = [
    ...examAnomalies.map((a) => ({
      index: a.questionIndex,
      wrongRate: a.wrongRate,
      correctAnswer: analytics?.hardestQuestions?.find((q) => q.index === a.questionIndex)?.correctAnswer,
      anomaly: a,
    })),
    ...(analytics?.hardestQuestions || []).filter((q) => !examAnomalies.some((a) => a.questionIndex === q.index)),
  ].filter((q) => q.wrongRate > 0).sort((a, b) => b.wrongRate - a.wrongRate);
  const generalCode = exam.accessCodes?.[0]?.code || 'EXAM-CODE';

  const copyCode = () => {
    navigator.clipboard.writeText(generalCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const startCamera = async () => {
    const request = ++cameraRequestRef.current;
    try {
      setCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      // الشاشة اتقفلت والمتصفح لسه بيفتح الكاميرا: من غير كده كانت بتفضل شغالة
      if (request !== cameraRequestRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn('Camera access denied or unavailable, fallback active:', err);
      if (request === cameraRequestRef.current) setCameraActive(false);
    }
  };

  // عنصر الفيديو بيتشال ويرجع لما المعلم يختار صورة، فبنوصّل البث بيه كل مرة
  const attachVideo = (el) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) el.srcObject = streamRef.current;
  };

  const stopCamera = () => {
    cameraRequestRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleOpenScanner = () => {
    setScanSuccess(null);
    setScanReview(null);
    setScanPages([]);
    setShowScannerModal(true);
    startCamera();
  };

  const handleCloseScanner = () => {
    stopCamera();
    setShowScannerModal(false);
  };

  // الصورة المختارة، أو فريم حالي من الكاميرا
  const captureSheetImage = () => {
    if (uploadedSheetBase64) return uploadedSheetBase64;
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.88);
  };

  const handleExecuteScan = async () => {
    const pages = pageNumbers.map((i) => scanPages[i] || null);
    if (nextScanPage !== -1) {
      const image = captureSheetImage();
      if (!image) {
        notify('وجّه الكاميرا على الورقة، أو اختار صورتها من جهازك', 'error');
        return;
      }
      pages[nextScanPage] = image;
    }

    if (sheetPagesCount > 1) {
      setScanSuccess(null);
      setScanPages(pages);
      setUploadedSheetBase64(null);
      if (pages.some((p) => !p)) return; // لسه فيه صفحات
    }

    setScanSubmitting(true);
    try {
      const res = await examsAPI.omrScanSubmit(exam.id, {
        studentName: scannedName.trim(),
        parentPhone: scannedParentPhone.trim(),
        modelCode: scanModel,
        images: await fitInRequest(pages)
      });

      if (res.data.needsConfirmation) {
        setScanSuccess(null);
        setScanReview({ reasons: res.data.reasons, readingId: res.data.readingId, ...res.data.reading });
        return;
      }
      await finishScan(res);
    } catch (err) {
      // نشيل الصفحة اللي فيها المشكلة بس، والباقي يفضل متصور
      const failedPage = err.response?.data?.failedPage;
      if (failedPage) setScanPages((prev) => prev.map((p, i) => (i === failedPage - 1 ? null : p)));
      notify(err.response?.data?.error || 'فشل مسح ورقة البابل شيت. الورقة لم تُسجل.', 'error');
    } finally {
      setScanSubmitting(false);
    }
  };

  // تسجيل القراءة بعد مراجعة المعلم لها، بدون إرسال الصورة مرة تانية
  const handleConfirmReview = async () => {
    setScanSubmitting(true);
    try {
      const { studentName, parentPhone, modelCode, answers, readingId } = scanReview;
      const paper = {
        studentName: studentName.trim(),
        parentPhone: parentPhone.trim(),
        modelCode,
        answers,
        readingId,
        confirmed: true
      };
      let res;
      try {
        res = await examsAPI.omrScanSubmit(exam.id, paper);
      } catch (err) {
        const old = err.response?.data;
        if (!old?.duplicate) throw err;
        const replace = await confirmAction({
          title: `${old.studentName} ليه نتيجة متسجلة`,
          body: `درجته المتسجلة ${old.score} من ${exam.totalDegree}. لو بدّلتها، القديمة هتتمسح. ولو ده طالب تاني بنفس الاسم، ارجع واكتب رقم ولي أمره.`,
          confirmLabel: 'بدّلها بالورقة دي',
          danger: true,
        });
        if (!replace) return;
        res = await examsAPI.omrScanSubmit(exam.id, { ...paper, replace: true });
      }
      await finishScan(res);
    } catch (err) {
      notify(err.response?.data?.error || 'فشل تسجيل الورقة', 'error');
    } finally {
      setScanSubmitting(false);
    }
  };

  const finishScan = async (res) => {
    setScanReview(null);
    setScanSuccess(res.data.attempt);
    setScanBreakdown(res.data.answersBreakdown || []);
    setScanNameImage(res.data.nameImage || null);
    setScannedName('');
    setScannedParentPhone('');
    setUploadedSheetBase64(null);
    setScanPages([]);
    await loadExamDetails();
  };

  const copyModelKey = (modelKey, modelName) => {
    navigator.clipboard.writeText(modelKey);
    setCopiedModel(modelName);
    setTimeout(() => setCopiedModel(''), 2000);
  };

  const handleShareGroupWhatsApp = () => {
    const link = createExamShareWhatsAppLink(
      exam.title,
      generalCode,
      exam.durationMins,
      exam.questions?.length || 0,
      exam.endsAt,
      exam.startsAt
    );
    window.open(link, '_blank');
  };

  const showScanForm = !scanReview && !scanSuccess;

  return (
    <div className="space-y-6 text-right">
      <PageHeader
        meta={
          <button onClick={onBack} className="btn-ghost btn-sm -mr-3">
            <ArrowRight className="w-4 h-4" />
            كل الامتحانات
          </button>
        }
        title={exam.title}
        description={[
          ...(exam.groups || []).map((g) => g.group?.name),
          questionsLabel(questionsCount),
          minutesLabel(exam.durationMins),
          marksLabel(exam.totalDegree),
        ].filter(Boolean).join('، ')}
        stats={analytics && [
          { label: 'سلّموا الامتحان', value: analytics.totalAttempts, unit: 'طالب' },
          { label: 'متوسط الدرجات', value: analytics.avgScore, unit: `من ${exam.totalDegree}`, tone: 'text-grade' },
          { label: 'أعلى درجة', value: analytics.maxScore, hint: `أقل درجة ${analytics.minScore}` },
          { label: 'نسبة النجاح', value: `${analytics.passRate}%`, hint: 'فوق نصف الدرجة' },
        ]}
      >
        <div className="mt-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
          <button onClick={handleOpenScanner} className="btn-primary">
            <Camera className="w-4 h-4" />
            صحّح بالكاميرا
          </button>
          <button onClick={() => onOpenEssayGrader(exam.groups?.[0]?.group?.subject)} className="btn-outline">
            <Sparkles className="w-4 h-4" />
            صحّح مقالي
          </button>
          {attempts.length > 0 && (
            <button type="button" onClick={() => setAssistant({})} className="btn-outline">
              <MessageCircleQuestion className="w-4 h-4" />
              اسأل عن النتايج
            </button>
          )}

          <div className="flex items-center gap-1 h-11 rounded-lg border border-rule bg-white pr-4 pl-1">
            <span className="text-xs text-ink-500">كود الطلاب</span>
            <bdi dir="ltr" className="mx-2 font-bold text-ink tracking-[0.12em] tabular">{generalCode}</bdi>
            <button onClick={copyCode} className="btn-icon w-9 h-9 mr-auto" aria-label="انسخ الكود" title="انسخ الكود">
              {copiedCode ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
            </button>
            <button onClick={handleShareGroupWhatsApp} className="btn-icon w-9 h-9" aria-label="شارك الكود على واتساب" title="شارك الكود على واتساب">
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:mr-auto">
            <button onClick={() => setShowPrintModal(true)} className="btn-outline">
              <Printer className="w-4 h-4" />
              اطبع الورقة
            </button>
            <button type="button" onClick={() => setShowQuestions(true)} className="btn-outline">
              <Pencil className="w-4 h-4" />
              الأسئلة
            </button>
            <button onClick={() => setShowModels(!showModels)} aria-pressed={showModels} className={showModels ? 'btn-ink' : 'btn-outline'}>
              <Shuffle className="w-4 h-4" />
              النماذج
            </button>
            <button type="button" onClick={handleExportExcel} className="btn-outline">
              <Download className="w-4 h-4" />
              Excel
            </button>
            <button onClick={() => setShowDuplicateModal(true)} className="btn-outline" title="انسخ الامتحان لمجموعات تانية بمواعيد جديدة">
              <CopyPlus className="w-4 h-4" />
              كرّر
            </button>
            <button type="button" onClick={handleDeleteExam} className="btn-outline hover:text-pen hover:border-pen">
              <Trash2 className="w-4 h-4" />
              احذف
            </button>
          </div>
        </div>
      </PageHeader>

      {data.answersVisibility && (
        <ExamSchedule
          exam={exam}
          entered={exam.attempts?.length > 0 || data.unfinished?.length > 0}
          visibility={data.answersVisibility}
          onChange={(res) => setData((prev) => ({ ...prev, answersVisibility: res.answersVisibility, exam: { ...prev.exam, ...res.exam } }))}
        />
      )}

      {/* ===== مفاتيح النماذج الأربعة ===== */}
      {showModels && models && (
        <section className="sheet animate-fade-in">
          <SectionHead
            title="مفاتيح النماذج الأربعة"
            description="نفس الأسئلة بترتيب مختلف، علشان الطلبة اللي جنب بعض ماياخدوش نفس الورقة."
          />
          <div className="grid sm:grid-cols-2 border-t border-rule">
            {['modelA', 'modelB', 'modelC', 'modelD'].map((mKey, i) => {
              const m = models[mKey];
              if (!m) return null;
              const isCopied = copiedModel === m.label;
              return (
                <div key={mKey} className={`p-4 sm:p-5 space-y-3 border-rule ${i ? 'border-t' : ''} ${i === 1 ? 'sm:border-t-0' : ''} ${i % 2 ? 'sm:border-r' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-ink">{m.label}</h3>
                    <button onClick={() => copyModelKey(m.key, m.label)} className="btn-outline btn-sm">
                      {isCopied ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
                      {isCopied ? 'اتنسخ' : 'انسخ المفتاح'}
                    </button>
                  </div>
                  <div>
                    <p className="text-xs text-ink-500">مفتاح الحل</p>
                    <p className="text-sm font-medium text-ink break-words select-all">{m.key || 'لسه مفيش إجابات'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-500">رتّب أسئلة الامتحان الأصلي كده</p>
                    <p className="text-sm tabular text-ink-700 break-words">{m.items?.map((it) => it.originalIndex).join('، ')}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ===== الإجابة النموذجية نفسها فيها مشكلة ===== */}
      {data.keyWarnings?.length > 0 && (
        <section className="note note-warn space-y-1.5" aria-label="راجع الإجابات النموذجية">
          <p className="font-semibold">راجع إجابتك النموذجية، ممكن يكون فيها غلط</p>
          {data.keyWarnings.map((w) => <p key={w.questionIndex}>سؤال {w.questionIndex}: {w.problem}</p>)}
          <p>الطلبة اتصحّحوا على إجابتك زي ما هي. لو الغلط صح، عدّل درجاتهم من «الإجابات».</p>
        </section>
      )}

      {/* ===== طلبات المراجعة ===== */}
      {triageQueue.length > 0 && (
        <section className="sheet">
          <SectionHead
            title="إجابات مستنية قرارك"
            count={triageQueue.length}
            description="إجابات التصحيح التلقائي مش متأكد منها، وطلبة طلبوا مراجعة. درجتها الحالية مؤقتة."
          />
          <ReviewQueue
            items={triageQueue}
            ungradedCount={data.ungradedCount || 0}
            essaysOverLimit={data.essaysOverLimit}
            grading={gradingPending}
            savingId={savingGradeId}
            approving={approving}
            onGradePending={() => handleGradePending()}
            onApproveAll={handleApproveAll}
            onResolve={handleResolveReview}
          />
        </section>
      )}

      {/* ===== دخلوا ولسه ماسلّموش ===== */}
      {data.unfinished?.length > 0 && (
        <section className="sheet">
          <SectionHead
            title="دخلوا ولسه ماسلّموش"
            count={data.unfinished.length}
            description="مش محسوبين في النتايج. لو النت أو الموبايل فصل على طالب ووقته خلص، ادّيله وقت جديد."
          />
          <ul className="divide-y divide-rule border-t border-rule">
            {data.unfinished.map((item) => (
              <li key={item.attemptId} className="px-4 sm:px-5 py-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{item.studentName}</p>
                  <p className="text-xs text-ink-500">
                    {item.secondsLeft > 0 ? `بيحل دلوقتي، فاضله ${minutesLabel(Math.ceil(item.secondsLeft / 60))}` : 'وقته خلص من غير ما يسلّم'}
                  </p>
                </div>
                {item.secondsLeft === 0 && (
                  <button type="button" onClick={() => handleReopen(item)} disabled={reopeningId === item.attemptId} className="btn-outline btn-sm shrink-0">
                    ادّيله وقت جديد
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ===== أكتر الأسئلة اللي الطلبة غلطوا فيها ===== */}
      {hardQuestions.length > 0 && (
        <section className="sheet">
          <SectionHead title="أكتر أسئلة الطلبة غلطوا فيها" description="اشرحها تاني، ولو السؤال نفسه فيه مشكلة ادّي درجته للكل." />
          <ul className="divide-y divide-rule border-t border-rule">
            {hardQuestions.map((q) => (
              <li key={q.index} className="px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="w-16 shrink-0 text-sm font-semibold text-ink">سؤال {q.index}</span>
                <div className="flex-1 min-w-[140px] flex items-center gap-3">
                  <span className="relative flex-1 h-2 rounded-full bg-ink-100 overflow-hidden" aria-hidden="true">
                    <span className="absolute inset-y-0 right-0 rounded-full bg-pen" style={{ width: `${Math.min(100, q.wrongRate)}%` }} />
                  </span>
                  <span className="w-20 shrink-0 text-xs text-ink-600 tabular">{q.wrongRate}% غلط</span>
                </div>
                {q.correctAnswer && <span className="text-xs text-ink-500 truncate max-w-[220px]">الصح: <span className="font-semibold text-grade"><MathText>{q.correctAnswer}</MathText></span></span>}
                {q.anomaly && (
                  <button
                    onClick={() => handleBonusDegree(q.anomaly.questionId, q.index)}
                    disabled={distributingBonusId === q.anomaly.questionId}
                    className="btn-outline btn-sm"
                  >
                    {distributingBonusId === q.anomaly.questionId ? 'بنضيف الدرجة…' : `ادّي درجته للكل (${q.anomaly.degree})`}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ===== كشف الدرجات ===== */}
      <section className="sheet overflow-hidden">
        <SectionHead title="كشف الدرجات" count={attempts.length} description={attempts.length ? 'مرتب من أعلى درجة.' : undefined}>
          {rows.some(({ att }) => att.isCompleted) && (
            <button type="button" onClick={() => setShowSendResults(true)} className="btn-outline w-full sm:w-auto">
              <MessageSquare className="w-4 h-4 text-grade" />
              {sending.left.length > 0 && sending.left.length < sending.ready.length
                ? `كمّل إرسال النتايج، باقي ${sending.left.length}`
                : 'ابعت النتايج لأولياء الأمور'}
            </button>
          )}
        </SectionHead>

        {attempts.length === 0 ? (
          <div className="border-t border-rule px-6 py-12 text-center">
            <h3 className="text-base font-bold text-ink">لسه محدش سلّم</h3>
            <p className="mt-1 text-sm text-ink-600">ابعت الكود للطلبة على واتساب، أو صحّح ورقهم بالكاميرا.</p>
            <button onClick={handleShareGroupWhatsApp} className="btn-outline mt-5">
              <Share2 className="w-4 h-4" />
              ابعت الكود على واتساب
            </button>
          </div>
        ) : (
          <>
            <ul className="sm:hidden divide-y divide-rule border-t border-rule">
              {rows.map(({ att, rank, percentage, waLink }) => (
                <li key={att.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="w-6 text-sm text-ink-500 tabular">{rank}</span>
                    <div className="min-w-0 flex-1">
                      <StudentLink att={att} onOpen={onOpenStudent} />
                      {att.parentPhone && <p className="text-xs text-ink-500 tabular">{att.parentPhone}</p>}
                      <TabSwitch count={att.tabSwitchCount} />
                      <LateSubmit att={att} minutes={exam.durationMins} />
                      <PendingReview answers={att.answers} />
                    </div>
                    <p className="text-left tabular shrink-0">
                      <span className="text-lg font-bold text-ink">{att.score}</span>
                      <span className="text-xs text-ink-500"> من {exam.totalDegree}</span>
                      <span className="block"><Percent value={percentage} /></span>
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setSelectedAttemptForDetails(att)} className="btn-outline btn-sm">الإجابات</button>
                    <a href={waLink} target="_blank" rel="noopener noreferrer" onClick={() => markSent(att.id, att.score)} className="btn-outline btn-sm">
                      <MessageSquare className="w-4 h-4 text-grade" />
                      واتساب
                    </a>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden sm:block overflow-x-auto border-t border-rule">
              <table className="table">
                <thead>
                  <tr>
                    <th className="w-12">#</th>
                    <th>الطالب</th>
                    <th>الدرجة</th>
                    <th>النسبة</th>
                    <th>الالتزام</th>
                    <th>وقت التسليم</th>
                    <th><span className="sr-only">إجراءات</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ att, rank, percentage, waLink }) => (
                    <tr key={att.id}>
                      <td className="text-ink-500 tabular">{rank}</td>
                      <td>
                        <StudentLink att={att} onOpen={onOpenStudent} />
                        {att.parentPhone && <span className="block text-xs text-ink-500 tabular">{att.parentPhone}</span>}
                        <PendingReview answers={att.answers} />
                      </td>
                      <td className="whitespace-nowrap tabular">
                        <span className="font-bold text-ink">{att.score}</span>
                        <span className="text-ink-500"> من {exam.totalDegree}</span>
                      </td>
                      <td><Percent value={percentage} /></td>
                      <td><TabSwitch count={att.tabSwitchCount} /><LateSubmit att={att} minutes={exam.durationMins} /></td>
                      <td className="text-ink-600 whitespace-nowrap tabular">
                        {att.submittedAt ? new Date(att.submittedAt).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) : '-'}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => setSelectedAttemptForDetails(att)} className="btn-outline btn-sm">الإجابات</button>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => markSent(att.id, att.score)}
                            className="btn-icon"
                            aria-label={`ابعت تقرير ${att.studentName} لولي الأمر على واتساب`}
                            title="ابعت التقرير لولي الأمر"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {showSendResults && (
        <SendResults exam={exam} rows={rows} sent={sentResults} onMark={markSent} onClose={() => setShowSendResults(false)} />
      )}

      {/* ===== تصحيح الورق بالكاميرا ===== */}
      {showScannerModal && (
        <Modal onClose={handleCloseScanner} label="تصحيح ورقة بالكاميرا" className="sm:max-w-lg space-y-4">
          <ModalHeader title="تصحيح ورقة بالكاميرا" onClose={handleCloseScanner} />

          {!scanSuccess && (
            <>
              <div className={`relative w-full bg-ink rounded-lg overflow-hidden ${scanReview ? 'h-60' : 'h-[52vh]'}`}>
                {uploadedSheetBase64 ? (
                  <img src={uploadedSheetBase64} alt="ورقة الإجابة" className="w-full h-full object-contain" />
                ) : (
                  <video ref={attachVideo} autoPlay playsInline muted className="w-full h-full object-contain" />
                )}
                {!uploadedSheetBase64 && !cameraActive && (
                  <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-ink-200">
                    الكاميرا مش متاحة. اختار صورة الورقة من جهازك.
                  </p>
                )}
              </div>

              {!scanReview && (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-ink-500">خلّي الورقة تملا الصورة، والمربعات السودا الأربعة باينة.</p>
                  {uploadedSheetBase64 ? (
                    <button type="button" onClick={() => setUploadedSheetBase64(null)} className="btn-ghost btn-sm">ارجع للكاميرا</button>
                  ) : (
                    <label className="btn-outline btn-sm cursor-pointer focus-within:ring-2 focus-within:ring-brand">
                      <ImageIcon className="w-4 h-4" />
                      اختار صورة
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) {
                            fileToSheetImage(f)
                              .then(setUploadedSheetBase64)
                              .catch(() => notify('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.', 'error'));
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              )}
            </>
          )}

          {/* صفحات الورقة الواحدة */}
          {sheetPagesCount > 1 && !scanSuccess && (
            <div className="space-y-2">
              <p className="text-sm text-ink-700">ورقة الامتحان ده {sheetPagesCount} صفحات. صوّر صفحات نفس الطالب بالترتيب.</p>
              <div className="flex flex-wrap gap-2">
                {pageNumbers.map((i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={!scanPages[i] || scanSubmitting || Boolean(scanReview)}
                    onClick={() => setScanPages((prev) => prev.map((p, idx) => (idx === i ? null : p)))}
                    aria-label={scanPages[i] ? `صوّر صفحة ${i + 1} تاني` : `صفحة ${i + 1} لسه ماتصورتش`}
                    className={`btn-outline btn-sm ${scanPages[i] ? 'text-grade-700 border-grade-200' : i === nextScanPage ? 'border-ink text-ink disabled:opacity-100' : ''}`}
                  >
                    {scanPages[i] && <Check className="w-4 h-4" />}
                    صفحة {i + 1}{scanPages[i] ? '، صوّرها تاني' : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* الورقة اتسجلت */}
          {scanSuccess && (
            <div className="space-y-4" role="status">
              <div className="note note-grade flex items-center justify-between gap-4">
                <p className="min-w-0">
                  {scanNameImage && <NamePhoto src={scanNameImage} className="mb-2" />}
                  <span className="block font-semibold">{scanSuccess.studentName}</span>
                  <span className="text-xs">الورقة اتصححت واتسجلت</span>
                </p>
                <p className="shrink-0 tabular">
                  <span className="text-xl font-bold">{scanSuccess.score}</span> من {scanSuccess.totalDegree} ({scanSuccess.percentage}%)
                </p>
              </div>

              {scanBreakdown.some((b) => b.onPaper) && (
                <p className="note note-warn">
                  {questionsLabel(scanBreakdown.filter((b) => b.onPaper).length)} إجابتها مكتوبة على الورقة، والماسح بيقرا الدواير بس. حط درجتها من «إجابات مستنية قرارك» علشان المجموع يكمل.
                </p>
              )}

              {scanBreakdown.length > 0 && (
                <div>
                  <p className="text-xs text-ink-500">الإجابات اللي اتقرت من الورقة</p>
                  <ol className="mt-2 grid grid-cols-4 sm:grid-cols-5 gap-2 text-sm">
                    {scanBreakdown.map((b) => (
                      <li key={b.questionIndex} className="flex items-center gap-1.5 tabular" title={b.onPaper ? 'إجابته مكتوبة على الورقة' : b.isCorrect ? 'صح' : `الصح ${b.correctAnswer}`}>
                        <span className="w-5 text-left text-xs text-ink-500">{b.questionIndex}</span>
                        {b.onPaper
                          ? <span className="text-xs font-semibold text-warn-700">صحّحه</span>
                          : <span className={`bubble w-7 h-7 text-xs ${b.isCorrect ? 'bubble-right' : 'bubble-wrong'}`}>{b.studentAnswer || '-'}</span>}
                        {!b.onPaper && !b.isCorrect && <span className="text-xs text-grade-700 font-semibold">{b.correctAnswer}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScanSuccess(null);
                    setScanBreakdown([]);
                  }}
                  className="btn-primary sm:flex-1"
                >
                  <Camera className="w-4 h-4" />
                  الورقة اللي بعدها
                </button>
                {/* مجموعه لسه ناقص: ولي الأمر مايوصلوش درجة هتتغيّر */}
                {scanSuccess.parentPhone && !scanBreakdown.some((b) => b.onPaper) && (
                  <a
                    href={createParentResultWhatsAppLink(scanSuccess, exam)}
                    onClick={() => markSent(scanSuccess.id, scanSuccess.score)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline flex-1"
                  >
                    <MessageSquare className="w-4 h-4" />
                    ابعت النتيجة على واتساب
                  </a>
                )}
              </div>
            </div>
          )}

          {/* مراجعة قراءة مشكوك فيها قبل تسجيل الدرجة */}
          {scanReview && (
            <div className="space-y-4">
              <div className="note note-warn">
                <p className="font-semibold">راجع القراءة قبل التسجيل</p>
                <ul className="mt-1 list-disc pr-5">
                  {scanReview.reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
              {scanReview.nameImage && <NamePhoto src={scanReview.nameImage} />}
              {scanReview.students?.length > 0 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="طلاب موبايلهم آخره نفس الأرقام">
                  {scanReview.students.map((s) => (
                    <button
                      key={`${s.name}-${s.parentPhone}`}
                      type="button"
                      aria-pressed={scanReview.studentName === s.name}
                      onClick={() => setScanReview((r) => ({ ...r, studentName: s.name, parentPhone: s.parentPhone }))}
                      className={`btn-outline btn-sm ${scanReview.studentName === s.name ? 'border-ink text-ink' : ''}`}
                    >
                      {scanReview.studentName === s.name && <Check className="w-4 h-4" />}
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="field-label">
                  اسم الطالب
                  <input
                    type="text"
                    value={scanReview.studentName}
                    onChange={(e) => setScanReview((r) => ({ ...r, studentName: e.target.value }))}
                    className="field mt-1.5"
                  />
                </label>
                <label className="field-label">
                  نموذج الورقة
                  <select
                    value={scanReview.modelCode}
                    onChange={(e) => setScanReview((r) => ({ ...r, modelCode: e.target.value }))}
                    className="field mt-1.5"
                  >
                    {Object.entries(MODEL_LABELS).map(([c, l]) => <option key={c} value={c}>نموذج ({l})</option>)}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto">
                {scanReview.answers.map((ans, i) => (
                  <label key={i} className="flex items-center gap-1.5 text-sm tabular">
                    <span className="w-5 shrink-0 text-ink-500">{i + 1}</span>
                    <select
                      value={ans}
                      aria-label={`إجابة السؤال ${i + 1}`}
                      onChange={(e) => setScanReview((r) => ({
                        ...r,
                        answers: r.answers.map((a, idx) => (idx === i ? e.target.value : a))
                      }))}
                      className={`field px-2 flex-1 min-w-0 ${scanReview.doubts?.includes(i + 1) ? 'border-warn-400 bg-warn-100' : ''}`}
                    >
                      <option value="">فارغ</option>
                      {Object.values(MODEL_LABELS).map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleConfirmReview} disabled={scanSubmitting} className="btn-primary flex-1">
                  سجّل الورقة
                </button>
                <button
                  type="button"
                  onClick={() => { setScanReview(null); setUploadedSheetBase64(null); setScanPages([]); }}
                  className="btn-outline flex-1"
                >
                  صوّرها تاني
                </button>
              </div>
            </div>
          )}

          {/* بيانات الطالب ونموذج الورقة */}
          {showScanForm && (
            <>
              <button onClick={handleExecuteScan} disabled={scanSubmitting} className="btn-primary btn-lg w-full">
                {scanSubmitting ? <span className="spinner" aria-hidden="true" /> : <Camera className="w-5 h-5" />}
                {scanSubmitting
                  ? 'بنقرا الورقة ونصححها…'
                  : sheetPagesCount === 1
                  ? 'صوّر وصحّح'
                  : nextScanPage === -1
                  ? 'صحّح الورقة'
                  : `صوّر صفحة ${nextScanPage + 1} من ${sheetPagesCount}`}
              </button>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="scan-name" className="field-label">اسم الطالب</label>
                  <input id="scan-name" type="text" placeholder="مثال: أحمد محمود علي" value={scannedName} onChange={(e) => setScannedName(e.target.value)} className="field" />
                </div>
                <div>
                  <label htmlFor="scan-phone" className="field-label">واتساب ولي الأمر</label>
                  <input id="scan-phone" type="tel" placeholder="010XXXXXXXX" value={scannedParentPhone} onChange={(e) => setScannedParentPhone(e.target.value)} className="field" />
                </div>
              </div>
              <p className="text-xs text-ink-500">
                لو الطالب مظلل آخر 4 أرقام من موبايله سيب الاسم فاضي، هنعرفه لوحدنا. والنموذج بيتعرف من الشريط الأسود اللي تحت في الورقة.
              </p>
              <ModelPicker label="نموذج الورقة (للورق القديم)" value={scanModel} onChange={setScanModel} />
            </>
          )}
        </Modal>
      )}

      {/* ===== طباعة ورقة الإجابة ===== */}
      {showPrintModal && (
        <Modal onClose={() => setShowPrintModal(false)} label="طباعة ورقة الإجابة" className="sm:max-w-2xl space-y-5">
          <ModalHeader title="ورقة الإجابة (A4)" description="اطبعها ووزعها على الطلبة، وبعدين صحّحها بالكاميرا." onClose={() => setShowPrintModal(false)} />
          <ModelPicker label="اطبع نموذج" value={printModel} onChange={setPrintModel} />
          <AnswerSheet
            sheet={data.answerSheet}
            model={printModel}
            examCode={generalCode}
            modelLabel={MODEL_LABELS[printModel]}
            questionsCount={questionsCount}
            pageSize={sheetPageSize}
          />
          <div className="flex gap-2">
            <button onClick={() => window.print()} className="btn-primary flex-1">
              <Printer className="w-4 h-4" />
              اطبع
            </button>
            <button onClick={() => setShowPrintModal(false)} className="btn-outline">إغلاق</button>
          </div>
        </Modal>
      )}

      {/* ===== إجابات طالب ===== */}
      {showQuestions && (
        <QuestionsEditor
          exam={exam}
          onClose={() => setShowQuestions(false)}
          onSaved={async (open) => {
            // إجابات محتاجة تصحيح تلقائي على الإجابة الجديدة
            if (open > 0) await handleGradePending();
            else await loadExamDetails();
          }}
        />
      )}

      {selectedAttemptForDetails && (
        <Modal onClose={() => setSelectedAttemptForDetails(null)} label="إجابات الطالب" className="sm:max-w-2xl">
          <ModalHeader
            title={selectedAttemptForDetails.studentName}
            description={`${selectedAttemptForDetails.score} من ${exam.totalDegree}${selectedAttemptForDetails.tabSwitchCount ? `، خرج من الشاشة ${selectedAttemptForDetails.tabSwitchCount} مرات` : ''}`}
            onClose={() => setSelectedAttemptForDetails(null)}
          />
          <button
            type="button"
            onClick={() => {
              setAssistant({ attempt: selectedAttemptForDetails });
              setSelectedAttemptForDetails(null);
            }}
            className="btn-outline btn-sm mt-4"
          >
            <MessageCircleQuestion className="w-4 h-4" />
            اسأل عن تصحيحه
          </button>
          <PaperPhotos photos={selectedAttemptForDetails.paperPhotos} studentName={selectedAttemptForDetails.studentName} className="mt-4" />
          <ol className="mt-5 border-t border-rule divide-y divide-rule">
            {exam.questions.map((q) => {
              const ans = selectedAttemptForDetails.answers?.find(a => a.questionId === q.id);
              let qDetails = null;
              try {
                if (q.text && q.text.startsWith('{')) {
                  qDetails = JSON.parse(q.text);
                }
              } catch { /* سؤال نصي عادي */ }

              const qType = qDetails?.type || 'MCQ';
              const isEssay = qType === 'ESSAY';
              const isFill = qType === 'FILL_BLANK';
              const isCorrect = ans ? ans.isCorrect : false;
              const image = qDetails && (qDetails.imageUrl || qDetails.diagramUrl);
              const modelSteps = qDetails?.steps || q.explanation;
              const review = ans && aiReviewResults[ans.id];
              const shownDegree = ans && (gradingDegreeMap[ans.id] !== undefined ? gradingDegreeMap[ans.id] : ans.degreeEarned);
              const validDegree = shownDegree !== '' && Number(shownDegree) >= 0 && Number(shownDegree) <= q.degree;

              return (
                <li key={q.id} className="py-4 flex gap-3">
                  <span className={`bubble w-8 h-8 text-sm shrink-0 ${isCorrect ? 'bubble-right' : 'bubble-wrong'}`}>{q.questionIndex}</span>
                  <div className="min-w-0 flex-1 space-y-2 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <MathBlock as="h3" className="flex-1 min-w-0 font-semibold text-ink whitespace-pre-line">{qDetails?.question || q.text || `السؤال ${q.questionIndex}`}</MathBlock>
                      <span className={`shrink-0 text-xs font-semibold tabular ${isCorrect ? 'text-grade' : 'text-pen'}`}>
                        {ans ? `${ans.degreeEarned ?? 0} من ${q.degree}` : 'لم يجب'}
                      </span>
                    </div>

                    {image && (
                      <img
                        src={image.startsWith('http') || image.startsWith('data:') ? image : `${BACKEND_URL}${image}`}
                        alt="الشكل التوضيحي للسؤال"
                        loading="lazy"
                        className="max-h-40 w-auto rounded-lg border border-rule object-contain"
                      />
                    )}

                    <p>
                      <span className="text-ink-500">إجابة الطالب: </span>
                      <span className="font-medium text-ink"><MathText>{answerText(ans?.answerGiven, ans?.answerImageUrl)}</MathText></span>
                    </p>

                    {ans?.answerImageUrl && (
                      <a href={`${BACKEND_URL}${ans.answerImageUrl}`} target="_blank" rel="noopener noreferrer" className="inline-block" title="افتح الصورة بالحجم الكامل">
                        <img src={`${BACKEND_URL}${ans.answerImageUrl}`} alt="ورقة حل الطالب" loading="lazy" className="max-h-56 w-auto rounded-lg border border-rule object-contain" />
                      </a>
                    )}

                    {q.correctAnswer && !isCorrect && (
                      <p><span className="text-ink-500">الإجابة الصحيحة: </span><span className="font-medium text-grade-700"><MathText>{q.correctAnswer}</MathText></span></p>
                    )}
                    {isEssay && modelSteps && (
                      <p><span className="text-ink-500">خطوات الحل: </span><span className="text-ink-700 whitespace-pre-line"><MathText>{modelSteps}</MathText></span></p>
                    )}
                    {ans?.aiFeedback && !review && (
                      <div>
                        <p className="text-ink-500">التصحيح التلقائي:</p>
                        <p className="text-ink-700 whitespace-pre-line"><MathText>{ans.aiFeedback}</MathText></p>
                      </div>
                    )}

                    {(isEssay || isFill) && (ans?.answerGiven || ans?.answerImageUrl) && (
                      !review ? (
                        <button
                          type="button"
                          disabled={aiReviewLoading[ans.id]}
                          onClick={() => handleAiReviewQuestion(ans)}
                          className="btn-outline btn-sm"
                        >
                          <Sparkles className="w-4 h-4" />
                          {aiReviewLoading[ans.id] ? 'بيراجع الإجابة…' : 'راجعها بالذكاء الاصطناعي'}
                        </button>
                      ) : (
                        <div className="note space-y-1.5">
                          <p className="font-semibold text-ink">
                            الدرجة المقترحة {review.score} من {review.maxDegree} ({review.percentage}%)
                          </p>
                          <p>{review.verdict}</p>
                          {review.needsReview && <p className="font-semibold text-warn-700">{review.reviewReason}. راجعها بنفسك قبل ما تعتمد.</p>}
                          {review.note && <p className="whitespace-pre-line"><MathText>{review.note}</MathText></p>}
                        </div>
                      )
                    )}

                    {(isEssay || isFill) && ans && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label htmlFor={`grade-${ans.id}`} className="text-ink-600">درجتك للسؤال</label>
                        <input
                          id={`grade-${ans.id}`}
                          type="number"
                          min="0"
                          max={q.degree}
                          step="0.25"
                          value={shownDegree}
                          onChange={(e) => setGradingDegreeMap(prev => ({ ...prev, [ans.id]: e.target.value }))}
                          className="field h-9 w-20 px-2 text-center"
                        />
                        <span className="text-ink-500">من {q.degree}</span>
                        <button
                          type="button"
                          disabled={savingGradeId === ans.id || !validDegree}
                          onClick={() => handleUpdateGrade(selectedAttemptForDetails.id, ans.id, q.degree, Number(shownDegree))}
                          className="btn-primary btn-sm"
                        >
                          {savingGradeId === ans.id ? 'بنحفظ…' : 'اعتمد الدرجة'}
                        </button>
                        {review?.score !== undefined && (
                          <button
                            type="button"
                            onClick={() => setGradingDegreeMap(prev => ({ ...prev, [ans.id]: review.score }))}
                            className="btn-ghost btn-sm"
                          >
                            خد الدرجة المقترحة ({review.score})
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </Modal>
      )}

      {assistant && (
        <ExamAssistant
          exam={exam}
          attempt={assistant.attempt}
          messages={chats[assistant.attempt?.id || 'exam'] || []}
          onMessages={(update) => setChats((prev) => {
            const key = assistant.attempt?.id || 'exam';
            return { ...prev, [key]: update(prev[key] || []) };
          })}
          onClose={() => {
            // يرجع لإجابات الطالب اللي كان فاتحها
            if (assistant.attempt) setSelectedAttemptForDetails(assistant.attempt);
            setAssistant(null);
          }}
        />
      )}

      {showDuplicateModal && (
        <DuplicateExamModal
          exam={exam}
          onClose={() => setShowDuplicateModal(false)}
          onSuccess={() => {
            setShowDuplicateModal(false);
            if (onBack) onBack();
          }}
        />
      )}
    </div>
  );
}

function SectionHead({ title, description, count, children }) {
  return (
    <div className="px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-bold text-ink">
          {title}
          {count > 0 && <span className="mr-2 text-sm font-normal text-ink-500 tabular">{count}</span>}
        </h2>
        {description && <p className="text-sm text-ink-600">{description}</p>}
      </div>
      {children}
    </div>
  );
}

// الطالب بيسلّم إجاباته المحفوظة لوحدها أول ما يرجع، فالتأخير بيظهر للمدرس ومابيمنعش التسليم
const LATE_MINUTES = 5;
function LateSubmit({ att, minutes }) {
  if (!att.submittedAt || !att.startedAt) return null;
  const late = Math.floor((new Date(att.submittedAt) - new Date(att.startedAt)) / 60000 - minutes);
  if (late < LATE_MINUTES) return null;
  return <span className="block text-xs text-warn-700">سلّم بعد وقته بـ {late < 120 ? minutesLabel(late) : 'أكتر من ساعتين'}</span>;
}

function PendingReview({ answers = [] }) {
  const count = answers.filter((a) => a.needsReview).length;
  return count > 0 ? <span className="block text-xs text-warn-700">{answersLabel(count)} مستنية قرارك</span> : null;
}

function Percent({ value }) {
  return <span className={`tabular ${value >= 85 ? 'chip-grade' : value >= 50 ? 'chip-warn' : 'chip-pen'}`}>{value}%</span>;
}

function TabSwitch({ count }) {
  return count > 0 ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-pen">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      خرج من الامتحان {timesLabel(count)}
    </span>
  ) : (
    <span className="text-xs text-ink-500">ماخرجش من الامتحان</span>
  );
}

function NamePhoto({ src, className = '' }) {
  return <img src={src} alt="اسم الطالب بخط إيده" className={`block w-full max-w-sm rounded-md border border-rule-strong bg-white ${className}`} />;
}

function ModelPicker({ label, value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="text-sm font-medium text-ink-700">{label}</span>
      <div className="segmented flex-1 sm:flex-none" role="group" aria-label={label}>
        {Object.entries(MODEL_LABELS).map(([code, letter]) => (
          <button key={code} type="button" aria-pressed={value === code} onClick={() => onChange(code)} className="flex-1 sm:min-w-[52px]">
            {letter}
          </button>
        ))}
      </div>
    </div>
  );
}

/** ورقة اتصحّحت من غير ما تتربط بطالب مسجّل مالهاش ملف */
function StudentLink({ att, onOpen }) {
  if (!att.studentId) return <span className="text-sm font-semibold text-ink">{att.studentName}</span>;
  return (
    <button type="button" onClick={() => onOpen(att.studentId)} title="افتح ملف الطالب" className="text-right text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:text-brand-700 hover:decoration-brand">
      {att.studentName}
    </button>
  );
}
