import React, { useState, useEffect, useRef } from 'react';
import { answersLabel, marksLabel, questionsLabel, studentsLabel } from '../utils/arabicCount';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, ArrowRight, Camera, Check, Copy, FileText, Image as ImageIcon,
  Minus, Plus, RefreshCw, Share2, Sparkles, Trash2, Upload, X,
} from 'lucide-react';
import ChoiceCard from '../components/ChoiceCard';
import FileDrop from '../components/FileDrop';
import { notify } from '../components/Feedback';
import { examsAPI, groupsAPI, subscriptionAPI, BACKEND_URL } from '../services/api';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';
import { daysFromNow, endOfDayISO, formatDeadline, toDayInput } from '../utils/examDates';
import { fileToSheetImage } from '../utils/image';
import { paperToPages } from '../utils/paper';

const MAX_UPLOAD_BYTES = 4.2 * 1024 * 1024; // السيرفر بيرفض أي طلب أكبر من 4.5 ميجا

// رسمة السؤال بتتبعت جوه بيانات السؤال، فلازم تكون صغيرة
async function shrinkDiagram(image) {
  if (!image?.startsWith('data:') || image.length < 150_000) return image;
  return fileToSheetImage(await (await fetch(image)).blob(), 1000, 0.75);
}

const MAX_AI_IMAGE_BYTES = 2.8 * 1024 * 1024;
const MAX_AI_IMAGE_EDGE = 2400;
const MIN_AI_IMAGE_EDGE = 1200;

async function prepareImageForAI(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('استخراج الأسئلة التلقائي يدعم الصور فقط، وليس ملفات PDF.');
  }

  const imageUrl = URL.createObjectURL(file);
  const image = new Image();

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('تعذر فتح الصورة، يرجى اختيار صورة أخرى.'));
      image.src = imageUrl;
    });

    const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
    if (!longestEdge) {
      throw new Error('تعذر قراءة أبعاد الصورة، يرجى اختيار صورة أخرى.');
    }

    let scale = Math.min(1, MAX_AI_IMAGE_EDGE / longestEdge);

    while (true) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('تعذر تجهيز الصورة للاستخراج، يرجى المحاولة مرة أخرى.');
      }

      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (let quality = 0.9; quality >= 0.65; quality -= 0.1) {
        const blob = await new Promise((resolve) => {
          canvas.toBlob(resolve, 'image/jpeg', quality);
        });

        if (!blob) {
          throw new Error('تعذر ضغط الصورة، يرجى اختيار صورة أخرى.');
        }
        if (blob.size <= MAX_AI_IMAGE_BYTES) {
          return blob;
        }
      }

      if (Math.max(canvas.width, canvas.height) <= MIN_AI_IMAGE_EDGE) {
        throw new Error('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر أو أقل دقة.');
      }

      scale = Math.max(scale * 0.8, MIN_AI_IMAGE_EDGE / longestEdge);
    }
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export default function NewExamPage() {
  const navigate = useNavigate();

  // الخطوة الحالية: 1 = الإعدادات والورقة | 2 = محرر الأسئلة ومفتاح الحل | 3 = تم النشر
  const [step, setStep] = useState(1);

  // طريقة إدخال الأسئلة: 'CUSTOM_QUESTIONS' (كتابة وتخصيص الأسئلة) أو 'ANSWER_SHEET' (بابل شيت سريع)
  const [examType, setExamType] = useState('CUSTOM_QUESTIONS');

  // طريقة تقديم ورقة الامتحان: 'UPLOAD' (رفع ملف) | 'CAMERA' (تصوير بالكاميرا) | 'NONE' (بدون ورقة)
  const [paperSource, setPaperSource] = useState('UPLOAD');

  // بيانات المعلم والمجموعات
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState('');

  // حقول الخطوة 1
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [pagesCount, setPagesCount] = useState(0); // 0: الورقة لسه بتتجهّز
  const paperRef = useRef(null); // { file, pages: Promise } صفحات الورقة صور جاهزة للرفع
  const [durationMins, setDurationMins] = useState(30);
  const [deadlineDate, setDeadlineDate] = useState(() => toDayInput(daysFromNow(7)));
  const [showAnswersSetting, setShowAnswersSetting] = useState('AFTER_DEADLINE');

  // كاميرا تصوير الامتحان
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment'); // 'environment' (خلفية) أو 'user' (أمامية)
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);

  // حقول الخطوة 2: الأسئلة المرنة (اختياري، أكمل، مقالي وخطوات حل)
  const [questions, setQuestions] = useState([
    {
      type: 'MCQ', // 'MCQ' | 'FILL_BLANK' | 'ESSAY'
      text: '',
      options: { 'أ': '', 'ب': '', 'ج': '', 'د': '' },
      correctAnswer: 'أ',
      steps: '',
      degree: 1,
      explanation: ''
    }
  ]);

  // حقول الخطوة 2: نمط بابل شيت سريع
  const [bubbleCount, setBubbleCount] = useState(10);
  const [rawKeyInput, setRawKeyInput] = useState('');
  const [bubbleAnswersKey, setBubbleAnswersKey] = useState({
    1: 'أ', 2: 'ب', 3: 'ج', 4: 'د', 5: 'أ',
    6: 'ب', 7: 'ج', 8: 'د', 9: 'أ', 10: 'ب'
  });
  const [bubbleDegrees, setBubbleDegrees] = useState({
    1: 1, 2: 1, 3: 1, 4: 1, 5: 1,
    6: 1, 7: 1, 8: 1, 9: 1, 10: 1
  });

  // حالات التحميل والأخطاء والنشر
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdExam, setCreatedExam] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // حالات الاستخراج التلقائي للأسئلة بالذكاء الاصطناعي (AI Digitizer)
  const [isExtractingAI, setIsExtractingAI] = useState(false);
  const [aiSuccessMsg, setAiSuccessMsg] = useState('');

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
  const [keyCheck, setKeyCheck] = useState({ status: 'idle', message: '' }); // idle | checking | clean | issues | failed

  const checkKey = async (list) => {
    setKeyIssues([]);
    setKeyCheck({ status: 'checking', message: '' });
    try {
      const payload = await Promise.all(list.map(async (q) => ({
        type: q.type, text: q.text, options: q.type === 'MCQ' ? q.options : null,
        correctAnswer: q.correctAnswer, steps: q.steps,
        imageUrl: await shrinkDiagram(q.diagramBase64 || q.imageUrl || q.diagramUrl || null)
      })));
      // رسومات كتير على طلب واحد: نراجع من غيرها
      const tooBig = new Blob([JSON.stringify(payload)]).size > MAX_UPLOAD_BYTES;
      const { data } = await examsAPI.aiCheckKey({
        subject: title, questions: tooBig ? payload.map((q) => ({ ...q, imageUrl: null })) : payload
      });
      setKeyIssues(data.issues.map((issue) => ({ ...issue, question: list[issue.index] })));
      setKeyCheck(data.issues.length > 0
        ? { status: 'issues', message: `راجع ${questionsLabel(data.issues.length)}. الملاحظة مكتوبة تحت السؤال.` }
        : { status: 'clean', message: 'راجعنا الإجابات ومالقيناش غلط واضح. المراجعة دي بتساعدك، والقرار ليك.' });
    } catch (err) {
      setKeyCheck({ status: 'failed', message: err.response?.data?.error || 'مقدرناش نراجع الإجابات دلوقتي. راجعها بنفسك.' });
    }
  };

  const handleAIExtractQuestions = async () => {
    if (!file) {
      setError('يرجى اختيار ملف ورقة الامتحان أو تصويرها بالكاميرا أولاً للبدء بالاستخراج');
      return;
    }

    setIsExtractingAI(true);
    setError('');
    setAiSuccessMsg('');

    try {
      const compressedImage = await prepareImageForAI(file);
      const reader = new FileReader();
      const base64Promise = new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
      });
      reader.readAsDataURL(compressedImage);
      const dataUrl = await base64Promise;

      const res = await examsAPI.aiExtractQuestions({
        imageBase64: dataUrl,
        imageMimeType: 'image/jpeg'
      });

      if (res.data.success && res.data.data) {
        const extracted = res.data.data;
        if (!title.trim() && extracted.examTitle) {
          setTitle(extracted.examTitle);
        }

        if (extracted.questions && extracted.questions.length > 0) {
          const mappedQuestions = extracted.questions.map(q => ({
            type: q.type || 'MCQ',
            text: q.text || '',
            options: q.type === 'MCQ' ? (q.options || { 'أ': '', 'ب': '', 'ج': '', 'د': '' }) : { 'أ': '', 'ب': '', 'ج': '', 'د': '' },
            correctAnswer: q.correctAnswer || (q.type === 'MCQ' ? 'أ' : ''),
            steps: q.steps || '',
            degree: parseFloat(q.degree) || (q.type === 'MCQ' ? 1 : 2),
            explanation: q.explanation || '',
            imageUrl: q.imageUrl || q.diagramUrl || null,
            diagramUrl: q.diagramUrl || q.imageUrl || null,
            diagramBase64: q.diagramBase64 || null
          }));

          setQuestions(mappedQuestions);
          setExamType('CUSTOM_QUESTIONS');
          checkKey(mappedQuestions);
          setAiSuccessMsg(`استخرجنا ${questionsLabel(mappedQuestions.length)} بإجاباتهم. راجعهم قبل النشر.`);

          setTimeout(() => {
            stopCamera();
            setStep(2);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 800);
        } else {
          setError('لم نتمكن من رصد أسئلة واضحة بالورقة، تأكد من جودة ووضوح الصورة.');
        }
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'حدث خطأ أثناء استخراج الأسئلة بالذكاء الاصطناعي، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsExtractingAI(false);
    }
  };

  // حروف الاختيارات
  const letters = ['أ', 'ب', 'ج', 'د'];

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

  const loadGroups = async () => {
    try {
      const res = await groupsAPI.getAll();
      const loadedGroups = res.data.groups || [];
      setGroups(loadedGroups);
      if (loadedGroups.length > 0) {
        setSelectedGroup(loadedGroups[0].id);
      }
    } catch (err) {
      console.error('Failed to load groups:', err);
    }
  };

  // ==========================================
  // دوال الكاميرا الحية لتصوير ورقة الامتحان
  // ==========================================
  const startCamera = async (facing = cameraFacing) => {
    setCameraError('');
    stopCamera();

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
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.warn('Camera error:', err);
      setIsCameraActive(false);
      setCameraError('الكاميرا مافتحتش من المتصفح. استخدم زرار «كاميرا الموبايل».');
    }
  };

  const stopCamera = () => {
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
        choosePaper(photoFile);
        stopCamera();
      }
    }, 'image/jpeg', 0.92);
  };

  // الورقة بتتجهّز أول ما تتختار، علشان أي مشكلة فيها تبان هنا مش وقت النشر
  const choosePaper = async (selected) => {
    setError('');
    setFile(selected);
    setPagesCount(0);
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFilePreviewUrl(selected.type.startsWith('image/') ? URL.createObjectURL(selected) : null);

    const paper = { file: selected, pages: paperToPages(selected) };
    paperRef.current = paper;
    try {
      const pages = await paper.pages;
      if (paperRef.current === paper) setPagesCount(pages.length);
    } catch (err) {
      if (paperRef.current !== paper) return; // اختار ورقة تانية خلاص
      handleClearFile();
      notify(err.message, 'error');
    }
  };

  const handleDeviceFileChange = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (selected) choosePaper(selected);
  };

  const handleClearFile = () => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFile(null);
    setFilePreviewUrl(null);
    paperRef.current = null;
    stopCamera();
  };

  // ==========================================
  // دوال إدارة الأسئلة المرنة (MCQ, Fill in blank, Essay)
  // ==========================================
  const handleAddQuestion = (defaultType = 'MCQ') => {
    setQuestions(prev => [
      ...prev,
      {
        type: defaultType,
        text: '',
        options: { 'أ': '', 'ب': '', 'ج': '', 'د': '' },
        correctAnswer: defaultType === 'MCQ' ? 'أ' : '',
        steps: '',
        degree: defaultType === 'ESSAY' ? 2 : 1,
        explanation: ''
      }
    ]);
  };

  const handleRemoveQuestion = (index) => {
    if (questions.length <= 1) return;
    setQuestions(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateQuestion = (index, field, value) => {
    setQuestions(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleQuestionTypeChange = (index, newType) => {
    setQuestions(prev => {
      const updated = [...prev];
      const current = updated[index];
      updated[index] = {
        ...current,
        type: newType,
        correctAnswer: newType === 'MCQ' ? (current.correctAnswer && ['أ', 'ب', 'ج', 'د'].includes(current.correctAnswer) ? current.correctAnswer : 'أ') : '',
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
    const newKey = { ...bubbleAnswersKey };
    const newDegrees = { ...bubbleDegrees };
    for (let i = 1; i <= newCount; i++) {
      if (!newKey[i]) newKey[i] = 'أ';
      if (!newDegrees[i]) newDegrees[i] = 1;
    }
    setBubbleAnswersKey(newKey);
    setBubbleDegrees(newDegrees);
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

    stopCamera();
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ==========================================
  // حفظ ونشر الامتحان
  // ==========================================
  const handlePublish = async (andShareWhatsApp = false) => {
    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('type', examType);
      formData.append('durationMins', durationMins);
      formData.append('showAnswers', showAnswersSetting);
      if (deadlineDate) formData.append('endsAt', endOfDayISO(deadlineDate));

      const groupToAssign = selectedGroup || (groups[0]?.id || '');
      if (groupToAssign) {
        formData.append('groupIds', groupToAssign);
      }

      const pages = paperRef.current ? await paperRef.current.pages : [];
      pages.forEach((page) => formData.append('paperPages', page));
      let uploadBytes = pages.reduce((sum, page) => sum + page.size, 0);

      let activeQCount = 0;

      if (examType === 'CUSTOM_QUESTIONS') {
        const emptyIndex = questions.findIndex(q => !q.text.trim());
        if (emptyIndex !== -1) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setError(`اكتب نص سؤال ${emptyIndex + 1} قبل النشر`);
          setLoading(false);
          return;
        }

        const noAnswer = questions.findIndex(q => q.type !== 'MCQ' && !(q.correctAnswer || q.steps || '').trim());
        if (noAnswer !== -1) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setError(`اكتب الإجابة الصح لسؤال ${noAnswer + 1}، علشان الطلبة يتصحّحوا عليها`);
          setLoading(false);
          return;
        }

        const questionsPayload = await Promise.all(questions.map(async (q) => ({
          type: q.type,
          text: q.text.trim(),
          options: q.type === 'MCQ' ? q.options : null,
          correctAnswer: q.type === 'MCQ' 
            ? (q.correctAnswer || 'أ') 
            : (q.correctAnswer || q.steps || ''),
          steps: q.steps || '',
          modelAnswer: q.steps || q.correctAnswer || '',
          degree: parseFloat(q.degree) || 1.0,
          explanation: q.explanation || q.steps || '',
          imageUrl: await shrinkDiagram(q.diagramBase64 || q.imageUrl || q.diagramUrl || null)
        })));

        const questionsJson = JSON.stringify(questionsPayload);
        uploadBytes += new Blob([questionsJson]).size;
        formData.append('questionsData', questionsJson);
        const keyString = questions.map(q => q.correctAnswer || 'أ').join(' ');
        formData.append('quickKey', keyString);
        activeQCount = questions.length;
      } else {
        // ANSWER_SHEET
        const keyString = Array.from({ length: bubbleCount }, (_, i) => bubbleAnswersKey[i + 1] || 'أ').join(' ');
        formData.append('quickKey', keyString);
        activeQCount = bubbleCount;
      }

      if (uploadBytes > MAX_UPLOAD_BYTES) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setError('صور الامتحان ده كتير على رفعة واحدة. شيل شوية رسومات، أو قسّمه على امتحانين.');
        return;
      }

      const res = await examsAPI.create(formData);
      const newExam = res.data.exam;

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
          newExam.endsAt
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
  const isImage = Boolean(file?.type.startsWith('image/'));

  return (
    <div className="min-h-screen bg-paper text-right">

      <header className="on-ink bg-ink text-white sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={leave} className="btn-icon -mr-2" aria-label="ارجع للوحة التحكم" title="ارجع للوحة التحكم">
              <ArrowRight className="w-5 h-5" />
            </button>
            <p className="font-bold text-base truncate">{title.trim() || 'امتحان جديد'}</p>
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
        {aiSuccessMsg && step < 3 && <p role="status" className="note note-grade mb-6">{aiSuccessMsg}</p>}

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
                    <ChoiceCard name="exam-type" checked={examType === 'CUSTOM_QUESTIONS'} onChange={() => setExamType('CUSTOM_QUESTIONS')} title="أسئلة مكتوبة">
                      اختياري وأكمل ومقالي، والطالب يشوف السؤال ويجاوب عليه من موبايله.
                    </ChoiceCard>
                    <ChoiceCard name="exam-type" checked={examType === 'ANSWER_SHEET'} onChange={() => setExamType('ANSWER_SHEET')} title="بابل شيت" tag="الأسرع للسنتر">
                      اكتب المفتاح في سطر واحد، واطبع ورقة إجابة تتصحح بالكاميرا.
                    </ChoiceCard>
                  </div>
                </fieldset>
              </div>

              {/* ورقة الأسئلة */}
              <section className="sheet-pad space-y-4" aria-labelledby="paper-title">
                <div>
                  <h2 id="paper-title" className="text-base font-bold text-ink">ورقة الأسئلة (اختياري)</h2>
                  <p className="text-sm text-ink-600">الطلبة هيشوفوها وهم بيحلوا.</p>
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
                ) : file ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 rounded-lg border border-rule p-3">
                      {filePreviewUrl ? (
                        <img src={filePreviewUrl} alt="ورقة الأسئلة" className="w-14 h-14 object-cover rounded-md" />
                      ) : (
                        <FileText className="w-6 h-6 mx-2 text-ink-500 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink truncate">{paperSource === 'CAMERA' ? 'صورة الورقة' : file.name}</p>
                        <p role="status" className="text-xs text-ink-500 tabular">
                          {pagesCount === 0 ? 'بنجهّز الورقة…' : pagesCount === 1 ? 'صفحة واحدة، جاهزة' : `${pagesCount} صفحات، جاهزة`}
                        </p>
                      </div>
                      {paperSource === 'CAMERA' ? (
                        <button
                          type="button"
                          onClick={() => {
                            handleClearFile();
                            startCamera();
                          }}
                          className="btn-outline btn-sm"
                        >
                          صوّر تاني
                        </button>
                      ) : (
                        <label className="btn-outline btn-sm cursor-pointer focus-within:ring-2 focus-within:ring-grade">
                          غيّر
                          <input ref={fileInputRef} type="file" accept=".pdf,image/*" className="sr-only" onChange={handleDeviceFileChange} />
                        </label>
                      )}
                      <button type="button" onClick={handleClearFile} className="btn-icon hover:text-pen" aria-label="شيل الورقة" title="شيل الورقة">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="rounded-lg bg-paper p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-ink-700">
                        {isImage
                          ? 'مش عايز تكتب الأسئلة بإيدك؟ الذكاء الاصطناعي يقراها من الصورة، وتراجعها قبل النشر.'
                          : 'استخراج الأسئلة لوحده بيشتغل على الصور بس. ارفع صورة الورقة بدل PDF لو محتاجه.'}
                      </p>
                      {isImage && (
                        <button type="button" disabled={isExtractingAI} onClick={handleAIExtractQuestions} className="btn-outline">
                          {isExtractingAI ? <span className="spinner" aria-hidden="true" /> : <Sparkles className="w-4 h-4" />}
                          {isExtractingAI ? 'بيقرا الورقة…' : 'استخرج الأسئلة'}
                        </button>
                      )}
                    </div>
                  </div>
                ) : paperSource === 'UPLOAD' ? (
                  <FileDrop
                    icon={Upload}
                    inputRef={fileInputRef}
                    accept=".pdf,image/*"
                    title="اختار ملف الورقة"
                    hint="صورة، أو PDF لحد 20 صفحة"
                    onChange={handleDeviceFileChange}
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
                      <label className="btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-grade">
                        كاميرا الموبايل
                        <input ref={mobileCameraInputRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={handleDeviceFileChange} />
                      </label>
                    </div>
                  </div>
                )}
              </section>

              {/* المجموعة والوقت */}
              <section className="sheet-pad grid sm:grid-cols-3 gap-4" aria-label="المجموعة والوقت">
                <div>
                  <label htmlFor="exam-group" className="field-label">المجموعة</label>
                  <select id="exam-group" value={selectedGroup} onChange={(e) => setSelectedGroup(e.target.value)} className="field">
                    {groups.length === 0 && <option value="">من غير مجموعة (كود عام)</option>}
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({studentsLabel(g._count?.students || 0)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="exam-mins" className="field-label">المدة بالدقايق</label>
                  <input id="exam-mins" type="number" min="5" max="300" value={durationMins} onChange={(e) => setDurationMins(parseInt(e.target.value) || 30)} className="field" />
                  <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="مدد سريعة">
                    {[15, 30, 45, 60].map((mins) => (
                      <button key={mins} type="button" aria-pressed={durationMins === mins} onClick={() => setDurationMins(mins)} className={`${durationMins === mins ? 'btn-ink' : 'btn-outline'} btn-sm px-0`}>
                        {mins}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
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
                {questions.map((q, qIndex) => {
                  const diagram = q.diagramUrl || q.imageUrl || q.diagramBase64;
                  const issue = keyIssues.find((item) => item.question === q);
                  return (
                    <section key={qIndex} className="sheet sheet-pad space-y-4" aria-label={`سؤال ${qIndex + 1}`}>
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
                            <input
                              type="number"
                              min="0.5"
                              step="0.5"
                              value={q.degree}
                              onChange={(e) => handleUpdateQuestion(qIndex, 'degree', parseFloat(e.target.value) || 1)}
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

                      <div>
                        <label htmlFor={`q-text-${qIndex}`} className="field-label">نص السؤال</label>
                        <textarea
                          id={`q-text-${qIndex}`}
                          rows={2}
                          value={q.text}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'text', e.target.value)}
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
                        {diagram ? (
                          <div className="mt-3 flex items-end gap-3">
                            <img
                              src={
                                q.diagramBase64 ||
                                (q.diagramUrl?.startsWith('http') || q.diagramUrl?.startsWith('data:')
                                  ? q.diagramUrl
                                  : `${BACKEND_URL}${q.diagramUrl || q.imageUrl}`)
                              }
                              alt={`رسمة سؤال ${qIndex + 1}`}
                              className="max-h-52 max-w-full w-auto rounded-lg border border-rule object-contain"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateQuestion(qIndex, 'diagramUrl', null);
                                handleUpdateQuestion(qIndex, 'imageUrl', null);
                                handleUpdateQuestion(qIndex, 'diagramBase64', null);
                              }}
                              className="btn-ghost btn-sm"
                            >
                              شيل الرسمة
                            </button>
                          </div>
                        ) : (
                          <label className="btn-ghost btn-sm mt-1 -mr-3 cursor-pointer focus-within:ring-2 focus-within:ring-grade">
                            <ImageIcon className="w-4 h-4" />
                            ضيف رسمة أو صورة
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const selected = e.target.files?.[0];
                                e.target.value = '';
                                if (!selected) return;
                                fileToSheetImage(selected, 1000, 0.75)
                                  .then((image) => {
                                    handleUpdateQuestion(qIndex, 'diagramBase64', image);
                                    handleUpdateQuestion(qIndex, 'imageUrl', image);
                                  })
                                  .catch(() => notify('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.', 'error'));
                              }}
                            />
                          </label>
                        )}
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
                                    className="field flex-1 min-w-0"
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
                            placeholder="مثال: أوم، Ohm"
                            className="field"
                            required
                          />
                          <span className="field-hint">لو فيه أكتر من إجابة مقبولة افصلهم بفاصلة. المسافات والهمزات وشكل الأرقام مابتفرقش. لو الوحدة مهمة اكتبها.</span>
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

                      {issue && (
                        <div className="note note-warn space-y-1" role="status">
                          <p className="font-semibold">راجع إجابة السؤال ده</p>
                          <p>{issue.reason}</p>
                          {q.type !== 'ESSAY' && <p>الإجابة المقترحة: <span className="font-semibold">{issue.suggestedAnswer}</span></p>}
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
                    const currentAnswer = bubbleAnswersKey[qNum] || 'أ';
                    return (
                      <li key={qNum} className="flex items-center justify-between gap-2 py-2.5 border-b border-rule">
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
                          <input
                            type="number"
                            min="0.5"
                            step="0.5"
                            value={bubbleDegrees[qNum] || 1}
                            onChange={(e) => setBubbleDegrees(prev => ({ ...prev, [qNum]: parseFloat(e.target.value) || 1 }))}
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
                    createdExam.endsAt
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
