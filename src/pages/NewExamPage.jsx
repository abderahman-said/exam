import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowRight, Check, CheckCircle2, Plus, Minus, Trash2, 
  Upload, FileText, X, AlertCircle, Share2, Sparkles, 
  BookOpen, Clock, Calendar, Copy, Camera, RefreshCw, 
  Layers, HelpCircle, AlignLeft, CheckSquare, Edit3,
  Users, ShieldCheck, Settings, Image as ImageIcon
} from 'lucide-react';
import Logo from '../components/Logo';
import { examsAPI, groupsAPI, BACKEND_URL } from '../services/api';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';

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
  const [durationMins, setDurationMins] = useState(30);
  const [deadlineDate, setDeadlineDate] = useState(new Date().toISOString().split('T')[0]);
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
          setAiSuccessMsg(`تم استخراج (${mappedQuestions.length}) أسئلة بنجاح مع مفاتيح الحل ونماذج الخطوات! 🎉`);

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
      setCameraError('تعذر فتح الكاميرا الحية مباشرة. يمكنك استخدام زر "كاميرا الموبايل" للالتقاط بدقة الكاميرا الأصلية.');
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
        setFile(photoFile);
        if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
        setFilePreviewUrl(URL.createObjectURL(blob));
        stopCamera();
      }
    }, 'image/jpeg', 0.92);
  };

  const handleDeviceFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
      if (selected.type.startsWith('image/')) {
        setFilePreviewUrl(URL.createObjectURL(selected));
      } else {
        setFilePreviewUrl(null);
      }
    }
  };

  const handleClearFile = () => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFile(null);
    setFilePreviewUrl(null);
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
      alert('لم يتم العثور على حروف صالحة. اكتب مثلاً: أ ب ج د أ ب');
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
      setError('يرجى إدخال عنوان الاختبار أولاً');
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

      const groupToAssign = selectedGroup || (groups[0]?.id || '');
      if (groupToAssign) {
        formData.append('groupIds', groupToAssign);
      }

      if (file) {
        formData.append('pdfFile', file);
      }

      let activeQCount = 0;

      if (examType === 'CUSTOM_QUESTIONS') {
        const emptyIndex = questions.findIndex(q => !q.text.trim());
        if (emptyIndex !== -1) {
          setError(`يرجى كتابة نص السؤال رقم (${emptyIndex + 1}) قبل النشر`);
          setLoading(false);
          return;
        }

        const questionsPayload = questions.map(q => ({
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
          imageUrl: q.diagramBase64 || q.imageUrl || q.diagramUrl || null
        }));

        formData.append('questionsData', JSON.stringify(questionsPayload));
        const keyString = questions.map(q => q.correctAnswer || 'أ').join(' ');
        formData.append('quickKey', keyString);
        activeQCount = questions.length;
      } else {
        // ANSWER_SHEET
        const keyString = Array.from({ length: bubbleCount }, (_, i) => bubbleAnswersKey[i + 1] || 'أ').join(' ');
        formData.append('quickKey', keyString);
        activeQCount = bubbleCount;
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
          activeQCount
        );
        window.open(waLink, '_blank');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'حدث خطأ أثناء حفظ ونشر الاختبار');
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-cairo text-right selection:bg-[#02936C] selection:text-white pb-20">
      
      {/* ========================================================
          الهيدر العلوي المطور
      ======================================================== */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40 shadow-xs">
        <div className="  px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                stopCamera();
                navigate('/teacher/dashboard');
              }}
              className="flex items-center gap-1.5 text-xs font-black text-slate-600 hover:text-[#02936C] bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 hover:border-emerald-200 px-2.5 sm:px-3 py-1.5 rounded-xl transition"
            >
              <ArrowRight className="w-4 h-4 text-[#02936C] shrink-0" />
              <span className="hidden xs:inline">العودة للوحة التحكم</span>
              <span className="xs:hidden">الرئيسية</span>
            </button>

            <span className="text-slate-300 hidden sm:inline">|</span>

            <div className="hidden sm:flex items-center gap-2">
              <Logo size="xs" />
              <span className="text-xs font-black text-[#03243F]">
                إنشاء اختبار جديد
              </span>
            </div>
          </div>

          {/* Stepper للديسكتوب */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-black">
            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-xl transition ${
              step === 1 ? 'bg-[#03243F] text-white shadow-xs' : 'bg-slate-100 text-slate-500'
            }`}>
              <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                step === 1 ? 'bg-emerald-500 text-white' : 'bg-slate-300 text-slate-600'
              }`}>1</span>
              <span>الإعدادات والورقة</span>
            </div>

            <span className="text-slate-300">←</span>

            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-xl transition ${
              step === 2 ? 'bg-[#03243F] text-white shadow-xs' : 'bg-slate-100 text-slate-500'
            }`}>
              <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                step === 2 ? 'bg-emerald-500 text-white' : 'bg-slate-300 text-slate-600'
              }`}>2</span>
              <span>الأسئلة والحل</span>
            </div>

            <span className="text-slate-300">←</span>

            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-xl transition ${
              step === 3 ? 'bg-[#02936C] text-white shadow-xs' : 'bg-slate-100 text-slate-500'
            }`}>
              <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                step === 3 ? 'bg-white text-[#02936C]' : 'bg-slate-300 text-slate-600'
              }`}>3</span>
              <span>النشر</span>
            </div>
          </div>

          {/* مؤشر الخطوة المدمج للموبايل لمنع أي overflow */}
          <div className="sm:hidden flex items-center gap-1.5 bg-slate-100 text-[#03243F] px-2.5 py-1 rounded-xl text-xs font-black border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-[#02936C] animate-pulse"></span>
            <span>خطوة {step} من 3</span>
          </div>

        </div>
      </header>

      {/* شريط خطوات متجاوب بعرض كامل لشاشات الموبايل */}
      <div className="sm:hidden bg-white border-b border-slate-200/90 px-4 py-2">
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className={`py-1.5 px-1 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1 ${
            step === 1 ? 'bg-[#03243F] text-white shadow-2xs' : step > 1 ? 'bg-emerald-50 text-[#02936C]' : 'bg-slate-100 text-slate-400'
          }`}>
            <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
              step === 1 ? 'bg-emerald-500 text-white' : step > 1 ? 'bg-[#02936C] text-white' : 'bg-slate-300 text-slate-600'
            }`}>{step > 1 ? '✓' : '1'}</span>
            <span className="truncate">الإعدادات</span>
          </div>

          <div className={`py-1.5 px-1 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1 ${
            step === 2 ? 'bg-[#03243F] text-white shadow-2xs' : step > 2 ? 'bg-emerald-50 text-[#02936C]' : 'bg-slate-100 text-slate-400'
          }`}>
            <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
              step === 2 ? 'bg-emerald-500 text-white' : step > 2 ? 'bg-[#02936C] text-white' : 'bg-slate-300 text-slate-600'
            }`}>{step > 2 ? '✓' : '2'}</span>
            <span className="truncate">الأسئلة</span>
          </div>

          <div className={`py-1.5 px-1 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1 ${
            step === 3 ? 'bg-[#02936C] text-white shadow-2xs' : 'bg-slate-100 text-slate-400'
          }`}>
            <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
              step === 3 ? 'bg-white text-[#02936C]' : 'bg-slate-300 text-slate-600'
            }`}>3</span>
            <span className="truncate">النشر</span>
          </div>
        </div>
      </div>

      {/* ========================================================
          المحتوى الرئيسي
      ======================================================== */}
      <main className="teacher-readable new-exam-readable flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-28 sm:pb-12">
        
        {/* شريط الترحيب والتعريف بالخطوة */}
        {step === 1 && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/70 via-teal-50/40 to-slate-50 border border-emerald-200/70 p-4 sm:p-5 rounded-3xl shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#02936C] text-white flex items-center justify-center font-bold shadow-md shadow-[#02936C]/20 shrink-0">
                <Edit3 className="w-5 h-5" />
              </div>
              <div className="min-w-0 break-words">
                <h1 className="text-sm sm:text-lg font-black text-[#03243F] flex items-center gap-2">
                  <span>إعداد وتصميم اختبار جديد</span>
                  <span className="text-[9px] font-black bg-emerald-100 text-[#02936C] px-2 py-0.5 rounded-full border border-emerald-200">
                    الخطوة 1 من 3
                  </span>
                </h1>
                <p className="text-xs text-slate-500 font-bold mt-0.5">
                  حدد عنوان الامتحان، طريقة إعداد الأسئلة، ورقة الامتحان، وإعدادات مكافحة الغش
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 self-start sm:self-center bg-white/80 px-3 py-1.5 rounded-xl border border-slate-200/60">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>جاهز للسنتر وأونلاين</span>
            </div>
          </div>
        )}

        {/* شريط الأخطاء */}
        {error && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-black flex items-center gap-2.5 shadow-xs">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* إشعار نجاح استخراج الأسئلة بالذكاء الاصطناعي */}
        {aiSuccessMsg && (
          <div className="mb-6 p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl text-emerald-900 text-xs font-black flex items-center gap-2.5 shadow-xs">
            <Check className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{aiSuccessMsg}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* الخطوة 1: الإعدادات وورقة الامتحان (رفع أو تصوير بالكاميرا) */}
        {/* ========================================================================= */}
        {step === 1 && (
          <div className="space-y-6">
            
            {/* بطاقة 1: البيانات الأساسية ونظام الأسئلة */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-3.5 sm:p-7 shadow-xs space-y-5 sm:space-y-6">
              
              {/* عنوان الاختبار */}
              <div className="min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                  <label className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#02936C] shrink-0" />
                    <span>عنوان الاختبار أو الامتحان *</span>
                  </label>
                  <span className="text-[11px] text-slate-400 font-bold">اسم مميز يظهر للطلاب في كشف الدرجات</span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="مثال: اختبار فيزياء - الباب الأول: قانون أوم وتوصيل المقاومات"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full text-xs h-12 border-2 border-slate-200/90 rounded-2xl px-4 text-base sm:text-xs font-bold text-[#03243F] placeholder:text-slate-400 focus:border-[#02936C] focus:ring-4 focus:ring-[#02936C]/10 focus:outline-none transition bg-slate-50/30 focus:bg-white"
                    required
                  />
                </div>
              </div>

              {/* طريقة إعداد الأسئلة ونظام التصحيح */}
              <div className="space-y-2.5">
                <label className="block text-xs font-black text-slate-800">
                  طريقة إعداد الأسئلة ونظام التصحيح *
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  
                  {/* خيار 1: كتابة وتخصيص الأسئلة */}
                  <div
                    onClick={() => setExamType('CUSTOM_QUESTIONS')}
                    className={`cursor-pointer rounded-2xl p-4 sm:p-5 border-2 text-right transition-all relative ${
                      examType === 'CUSTOM_QUESTIONS'
                        ? 'border-[#02936C] bg-gradient-to-b from-emerald-50/50 to-white text-[#03243F] shadow-sm ring-2 ring-[#02936C]/15'
                        : 'border-slate-200/90 hover:border-slate-300 bg-white text-slate-600 hover:shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2.5 sm:mb-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-100/70 text-[#02936C] flex items-center justify-center text-lg border border-emerald-200 shadow-2xs shrink-0">
                        ✍️
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black bg-[#02936C] text-white px-2.5 py-1 rounded-full shadow-2xs">
                          شامل ومرن 🌟
                        </span>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          examType === 'CUSTOM_QUESTIONS' ? 'border-[#02936C] bg-[#02936C]' : 'border-slate-300'
                        }`}>
                          {examType === 'CUSTOM_QUESTIONS' && <Check className="w-3 h-3 text-white stroke-[3]" />}
                        </div>
                      </div>
                    </div>

                    <h3 className="text-xs sm:text-sm font-black text-[#03243F]">كتابة وتخصيص الأسئلة الرقمية</h3>
                    <p className="text-[11px] text-slate-500 font-bold mt-1 leading-relaxed">
                      يدعم الاختياري (MCQ) • أكمل الفراغ • مسائل رياضيات ومقالي بالخطوات مع مراجعة الذكاء الاصطناعي
                    </p>
                  </div>

                  {/* خيار 2: بابل شيت ومفتاح الحل السريع */}
                  <div
                    onClick={() => setExamType('ANSWER_SHEET')}
                    className={`cursor-pointer rounded-2xl p-4 sm:p-5 border-2 text-right transition-all relative ${
                      examType === 'ANSWER_SHEET'
                        ? 'border-[#03243F] bg-gradient-to-b from-slate-50/70 to-white text-[#03243F] shadow-sm ring-2 ring-slate-900/10'
                        : 'border-slate-200/90 hover:border-slate-300 bg-white text-slate-600 hover:shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2.5 sm:mb-3">
                      <div className="w-10 h-10 rounded-2xl bg-slate-100 text-[#03243F] flex items-center justify-center text-lg border border-slate-200 shadow-2xs shrink-0">
                        📋
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black bg-[#03243F] text-white px-2.5 py-1 rounded-full shadow-2xs">
                          الأسرع للسناتر ⚡
                        </span>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          examType === 'ANSWER_SHEET' ? 'border-[#03243F] bg-[#03243F]' : 'border-slate-300'
                        }`}>
                          {examType === 'ANSWER_SHEET' && <Check className="w-3 h-3 text-white stroke-[3]" />}
                        </div>
                      </div>
                    </div>

                    <h3 className="text-xs sm:text-sm font-black text-[#03243F]">بابل شيت ومفتاح الحل السريع</h3>
                    <p className="text-[11px] text-slate-500 font-bold mt-1 leading-relaxed">
                      إدخال مفتاح الإجابات بسطر سريع (أ ب ج د) وتصحيح فوري بالكاميرا خلال 0.5 ثانية للأوراق المطبوعة
                    </p>
                  </div>

                </div>
              </div>

            </div>

            {/* بطاقة 2: ورقة الامتحان أو المذكرة المرفقة */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-3.5 sm:p-7 shadow-xs space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#02936C]" />
                    <span>ورقة الامتحان أو المذكرة (اختياري)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold mt-0.5">
                    اختر رفع ملف الأسئلة أو تصويره بكاميرا الموبايل ليظهر للطلاب أثناء الحل
                  </p>
                </div>
                <span className="text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl self-start sm:self-auto">
                  تظهر للطلاب في شاشة الامتحان ✓
                </span>
              </div>

              {/* التبديل بين طرق التقديم: رفع ملف | تصوير | بدون ورقة */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 p-1.5 bg-slate-100/80 rounded-2xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setPaperSource('UPLOAD');
                  }}
                  className={`min-h-[44px] py-2 sm:py-2.5 px-1 sm:px-3 rounded-xl text-[11px] sm:text-xs font-black transition flex items-center justify-center gap-1.5 ${
                    paperSource === 'UPLOAD'
                      ? 'bg-white text-[#03243F] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Upload className="w-4 h-4 text-[#02936C] shrink-0" />
                  <span>رفع ملف</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPaperSource('CAMERA');
                    startCamera();
                  }}
                  className={`min-h-[44px] py-2 sm:py-2.5 px-1 sm:px-3 rounded-xl text-[11px] sm:text-xs font-black transition flex items-center justify-center gap-1.5 ${
                    paperSource === 'CAMERA'
                      ? 'bg-white text-[#03243F] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Camera className="w-4 h-4 text-[#02936C] shrink-0" />
                  <span className="hidden xs:inline">تصوير بالكاميرا</span>
                  <span className="xs:hidden">كاميرا</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    handleClearFile();
                    setPaperSource('NONE');
                  }}
                  className={`min-h-[44px] py-2 sm:py-2.5 px-1 sm:px-3 rounded-xl text-[11px] sm:text-xs font-black transition flex items-center justify-center gap-1.5 ${
                    paperSource === 'NONE'
                      ? 'bg-white text-[#03243F] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <AlignLeft className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>بدون ورقة</span>
                </button>
              </div>

              {/* محتوى اختيار رفع الملف */}
              {paperSource === 'UPLOAD' && (
                <div>
                  {!file ? (
                    <label className="border-2 border-dashed border-emerald-300/80 hover:border-[#02936C] rounded-3xl p-8 flex flex-col items-center justify-center cursor-pointer transition bg-emerald-50/20 hover:bg-emerald-50/40 group text-center space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-white border border-emerald-200 group-hover:border-[#02936C] flex items-center justify-center shadow-xs group-hover:scale-105 transition">
                        <Upload className="w-7 h-7 text-[#02936C]" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-black text-[#03243F]">
                          اضغط هنا لاختيار ملف ورقة الامتحان (PDF أو صور)
                        </p>
                        <p className="text-[11px] text-slate-500 font-bold mt-1">
                          يدعم مستندات PDF وصور المذكرات بجودة عالية (PNG, JPG) حتى 50MB
                        </p>
                      </div>
                      <span className="text-xs font-black bg-white hover:bg-emerald-50 text-[#02936C] border border-emerald-300 px-4 py-2 rounded-xl transition shadow-2xs">
                        تصفح الملفات من جهازك 📂
                      </span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={handleDeviceFileChange}
                      />
                    </label>
                  ) : (
                    <>
                      <div className="p-3 sm:p-4 bg-emerald-50/80 border-2 border-emerald-300 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {filePreviewUrl ? (
                            <img src={filePreviewUrl} alt="Preview" className="w-14 h-14 object-cover rounded-xl border border-emerald-300 shadow-2xs" />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-white text-[#02936C] flex items-center justify-center border border-emerald-200 shadow-2xs">
                              <FileText className="w-6 h-6" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#03243F] break-all">{file.name}</p>
                            <p className="text-[11px] text-emerald-800 font-bold mt-0.5">
                              {(file.size / (1024 * 1024)).toFixed(2)} MB • الملف جاهز للعرض للطلاب أثناء الحل ✓
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3.5 py-1.5 text-xs font-black text-[#03243F] bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition shadow-2xs"
                          >
                            تغيير الملف
                          </button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,image/*"
                            className="hidden"
                            onChange={handleDeviceFileChange}
                          />
                          <button
                            type="button"
                            onClick={handleClearFile}
                            className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-white transition"
                            title="حذف الملف"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* زر وبانر الاستخراج السحري بالذكاء الاصطناعي */}
                      <div className="mt-3.5 p-4 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-emerald-50/50 border-2 border-purple-200/90 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-md shadow-purple-600/20 shrink-0">
                            <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-purple-950 flex items-center gap-2">
                              <span>استخراج الأسئلة ومفاتيح الحل بالـ AI تلقائياً</span>
                              <span className="text-[10px] bg-purple-600 text-white font-bold px-2 py-0.5 rounded-full">
                                بدون كتابة يدوية ✨
                              </span>
                            </p>
                            <p className="text-[11px] text-purple-900/80 font-bold mt-0.5">
                              سيفحص Gemini الورقة ويستخرج الاختياري، أكمل، ومسائل الخطوات ونماذج إجاباتها في ثوانٍ!
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isExtractingAI}
                          onClick={handleAIExtractQuestions}
                          className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white px-5 py-2.5 rounded-xl text-xs font-black shadow-md shadow-purple-600/25 transition flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 shrink-0"
                        >
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          <span>{isExtractingAI ? 'جاري قراءة الورقة بالذكاء الاصطناعي...' : 'استخرج الأسئلة والمفتاح بالـ AI ⚡'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* محتوى تصوير الكاميرا الحية */}
              {paperSource === 'CAMERA' && (
                <div>
                  {!file ? (
                    <div className="border-2 border-slate-300 rounded-3xl p-5 bg-slate-900 text-white space-y-4 overflow-hidden">
                      <div className="relative w-full h-64 sm:h-80 bg-black rounded-2xl overflow-hidden flex items-center justify-center border border-white/10">
                        {isCameraActive ? (
                          <>
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-4 border-2 border-dashed border-emerald-400/70 rounded-xl pointer-events-none flex flex-col justify-between p-3">
                              <div className="flex justify-between items-center text-[10px] font-bold text-emerald-300 bg-black/60 px-2 py-0.5 rounded">
                                <span>كاميرا ورقة الامتحان</span>
                                <span>ضع الورقة بالكامل داخل الإطار</span>
                              </div>
                              <div className="text-center text-[11px] font-bold text-white bg-black/60 py-1 px-3 rounded-full mx-auto">
                                اضغط على زر التقاط الصورة بالأسفل 📸
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="text-center space-y-2 p-6">
                            <Camera className="w-12 h-12 text-slate-400 mx-auto" />
                            <p className="text-xs font-bold text-slate-300">الكاميرا متوقفة حالياً</p>
                            <button
                              type="button"
                              onClick={() => startCamera()}
                              className="bg-[#02936C] hover:bg-[#027d5c] text-white px-5 py-2.5 rounded-xl text-xs font-black transition shadow-md"
                            >
                              تشغيل الكاميرا الآن
                            </button>
                          </div>
                        )}
                      </div>

                      {cameraError && (
                        <div className="p-3 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-200 text-xs font-bold flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{cameraError}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          {isCameraActive && (
                            <button
                              type="button"
                              onClick={toggleCameraFacing}
                              className="bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>تبديل الكاميرا</span>
                            </button>
                          )}

                          <label className="bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer">
                            <Camera className="w-3.5 h-3.5 text-emerald-300" />
                            <span>كاميرا الموبايل بدقة عالية 📱</span>
                            <input
                              ref={mobileCameraInputRef}
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={handleDeviceFileChange}
                            />
                          </label>
                        </div>

                        {isCameraActive && (
                          <button
                            type="button"
                            onClick={capturePhoto}
                            className="bg-[#02936C] hover:bg-[#027d5c] text-white px-6 py-2.5 rounded-xl text-xs font-black shadow-lg shadow-[#02936C]/30 transition flex items-center gap-2 hover:scale-105 active:scale-95"
                          >
                            <Camera className="w-4 h-4" />
                            <span>التقاط صورة الورقة 📸</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="p-3 sm:p-4 bg-emerald-50/80 border-2 border-emerald-300 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {filePreviewUrl ? (
                            <img src={filePreviewUrl} alt="Captured Exam" className="w-16 h-16 object-cover rounded-xl border border-emerald-300 shadow-2xs" />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-white text-[#02936C] flex items-center justify-center border border-emerald-200">
                              <Camera className="w-7 h-7" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#03243F]">تم تصوير ورقة الامتحان بنجاح! 📸</p>
                            <p className="text-[11px] text-emerald-800 font-bold mt-0.5">
                              تم حفظ الصورة وستظهر للطلاب كمرجع أثناء الحل.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              handleClearFile();
                              startCamera();
                            }}
                            className="px-3.5 py-2 text-xs font-black text-[#02936C] bg-white border border-emerald-200 hover:bg-emerald-50 rounded-xl transition shadow-2xs flex items-center gap-1.5"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>إعادة التصوير</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleClearFile}
                            className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-white transition"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* زر وبانر الاستخراج السحري بالذكاء الاصطناعي */}
                      <div className="mt-3.5 p-4 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-emerald-50/50 border-2 border-purple-200/90 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-md shadow-purple-600/20 shrink-0">
                            <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                          </div>
                          <div>
                            <p className="text-xs font-black text-purple-950 flex items-center gap-2">
                              <span>استخراج الأسئلة ومفاتيح الحل بالـ AI تلقائياً</span>
                              <span className="text-[10px] bg-purple-600 text-white font-bold px-2 py-0.5 rounded-full">
                                بدون كتابة يدوية ✨
                              </span>
                            </p>
                            <p className="text-[11px] text-purple-900/80 font-bold mt-0.5">
                              سيفحص Gemini الورقة ويستخرج الاختياري، أكمل، ومسائل الخطوات ونماذج إجاباتها في ثوانٍ!
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isExtractingAI}
                          onClick={handleAIExtractQuestions}
                          className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white px-5 py-2.5 rounded-xl text-xs font-black shadow-md shadow-purple-600/25 transition flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 shrink-0"
                        >
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          <span>{isExtractingAI ? 'جاري قراءة الورقة بالذكاء الاصطناعي...' : 'استخرج الأسئلة والمفتاح بالـ AI ⚡'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* خيار بدون ورقة */}
              {paperSource === 'NONE' && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center gap-3 text-xs text-slate-700 font-bold">
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-base shrink-0 shadow-2xs">
                    ✍️
                  </div>
                  <span>
                    ستكتب نصوص الأسئلة والخيارات والمسائل الرياضية مباشرة في الخطوة التالية، وستظهر للطلاب على الشاشة دون الحاجة لملف ورقي.
                  </span>
                </div>
              )}

            </div>

            {/* بطاقة 3: إعدادات الفصل والمدة ومكافحة الغش */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-7 shadow-xs space-y-5 sm:space-y-6">
              
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#02936C] shrink-0" />
                  <span>إعدادات المجموعة، التوقيت، ومكافحة الغش</span>
                </h3>
              </div>

              {/* 3 حقول: المجموعة، المدة، وتاريخ الانتهاء */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
                
                {/* 1. المجموعة المستهدفة */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>المجموعة أو الفصل المستهدف *</span>
                  </label>
                  <select
                    value={selectedGroup}
                    onChange={(e) => setSelectedGroup(e.target.value)}
                    className="w-full h-12 border-2 text-xs border-slate-200/90 rounded-2xl px-3.5 text-base sm:text-xs font-bold focus:border-[#02936C] focus:ring-4 focus:ring-[#02936C]/10 focus:outline-none bg-white transition"
                  >
                    {groups.length === 0 && <option value="">لا توجد مجموعات حالياً (كود عام)</option>}
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g._count?.students || 0} طالب)
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. مدة الاختبار */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>مدة الاختبار (بالدقائق)</span>
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="300"
                    value={durationMins}
                    onChange={(e) => setDurationMins(parseInt(e.target.value) || 30)}
                    className="w-full h-12 border-2 border-slate-200/90 rounded-2xl px-3.5 text-base sm:text-xs font-black focus:border-[#02936C] focus:ring-4 focus:ring-[#02936C]/10 focus:outline-none bg-white transition"
                  />
                  {/* أزرار سريعة لاختيار المدة */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {[15, 30, 45, 60].map(mins => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDurationMins(mins)}
                        className={`h-9 min-w-[42px] px-2 text-xs font-black rounded-xl border transition ${
                          durationMins === mins
                            ? 'bg-[#02936C] text-white border-[#02936C] shadow-2xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {mins} د
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. تاريخ انتهاء الموعد */}
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>تاريخ انتهاء الموعد</span>
                  </label>
                  <input
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="w-full h-12 border-2 border-slate-200/90 rounded-2xl px-3.5 text-base sm:text-xs font-black focus:border-[#02936C] focus:ring-4 focus:ring-[#02936C]/10 focus:outline-none bg-white transition"
                  />
                </div>

              </div>

              {/* نظام مكافحة الغش وموعد ظهور الإجابات */}
              <div className="space-y-2 pt-1 sm:pt-2">
                <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#02936C] shrink-0" />
                  <span>نظام حماية الامتحان وموعد ظهور الإجابات النموذجية للطلاب:</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  
                  {/* الخيار 1: بعد انتهاء الموعد (الموصى به) */}
                  <div
                    onClick={() => setShowAnswersSetting('AFTER_DEADLINE')}
                    className={`cursor-pointer rounded-2xl p-3.5 sm:p-4 border-2 text-right transition ${
                      showAnswersSetting === 'AFTER_DEADLINE'
                        ? 'border-[#02936C] bg-emerald-50/50 shadow-2xs ring-1 ring-[#02936C]/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-[#03243F]">🔒 بعد انتهاء الموعد</span>
                      <span className="text-[9px] font-black bg-emerald-100 text-[#02936C] px-1.5 py-0.5 rounded">
                        موصى به
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-bold leading-relaxed">
                      تظهر الدرجة فوراً للطالب، وتُحجب الإجابات الصحيحة لحين انتهاء موعد الجميع لمنع الغش وتصوير الشاشة
                    </p>
                  </div>

                  {/* الخيار 2: فورياً */}
                  <div
                    onClick={() => setShowAnswersSetting('INSTANT')}
                    className={`cursor-pointer rounded-2xl p-3.5 sm:p-4 border-2 text-right transition ${
                      showAnswersSetting === 'INSTANT'
                        ? 'border-[#02936C] bg-emerald-50/50 shadow-2xs ring-1 ring-[#02936C]/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-[#03243F]">⚡ فورياً بعد التسليم</span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-bold leading-relaxed">
                      تظهر الدرجة والإجابات الصحيحة وخطوات الحل والشرح للطالب فور تسليم الامتحان مباشرة
                    </p>
                  </div>

                  {/* الخيار 3: يدوياً بقرار المعلم */}
                  <div
                    onClick={() => setShowAnswersSetting('MANUAL')}
                    className={`cursor-pointer rounded-2xl p-3.5 sm:p-4 border-2 text-right transition ${
                      showAnswersSetting === 'MANUAL'
                        ? 'border-[#02936C] bg-emerald-50/50 shadow-2xs ring-1 ring-[#02936C]/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-[#03243F]">👨‍🏫 يدوياً بقرار المعلم</span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-bold leading-relaxed">
                      تظهر الدرجة فقط، وتظل الإجابات النموذجية محجوبة حتى يقرر المعلم إتاحتها من الداشبورد
                    </p>
                  </div>

                </div>
              </div>

            </div>

            {/* شريط الإجراءات السفلي للديسكتوب */}
            <div className="hidden sm:flex items-center justify-between p-4 sm:p-5 bg-white rounded-3xl border border-slate-200/90 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  navigate('/teacher/dashboard');
                }}
                className="px-5 py-2.5 text-xs font-black text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition"
              >
                إلغاء والعودة للوحة التحكم
              </button>

              <button
                type="button"
                onClick={handleProceedToStep2}
                className="bg-gradient-to-r from-[#02936C] to-[#027d5c] hover:opacity-95 text-white px-8 py-3.5 rounded-2xl text-xs font-black shadow-md shadow-[#02936C]/25 transition flex items-center gap-2 hover:scale-[1.01] active:scale-[0.99]"
              >
                <span>{examType === 'CUSTOM_QUESTIONS' ? 'التالي: إعداد وكتابة الأسئلة' : 'التالي: مفتاح إجابات البابل شيت'}</span>
                <span>←</span>
              </button>
            </div>

            {/* شريط الإجراءات الثابت بالأسفل للموبايل (مع مراعاة safe-area للأيفون) */}
            <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] shadow-xl flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  navigate('/teacher/dashboard');
                }}
                className="h-12 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-black transition flex items-center justify-center shrink-0"
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={handleProceedToStep2}
                className="flex-1 h-12 bg-gradient-to-r from-[#02936C] to-[#027d5c] active:opacity-95 text-white rounded-xl text-xs font-black shadow-md shadow-[#02936C]/25 transition flex items-center justify-center gap-2"
              >
                <span>{examType === 'CUSTOM_QUESTIONS' ? 'التالي: إعداد الأسئلة' : 'التالي: مفتاح الإجابات'}</span>
                <span>←</span>
              </button>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* الخطوة 2: محرر الأسئلة الشامل (اختياري + أكمل + مقالي بخطوات) أو البابل شيت */}
        {/* ========================================================================= */}
        {step === 2 && (
          <div className="bg-white rounded-3xl border border-slate-200/90 p-3.5 sm:p-8 shadow-xs space-y-5 sm:space-y-6 animate-in fade-in duration-200">
            
            {/* الشريط العلوي للخطوة 2 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/90">
              <div>
                <h2 className="text-xs sm:text-sm font-black text-[#03243F] flex flex-wrap items-center gap-2">
                  <span className="truncate max-w-[200px] sm:max-w-none">{title}</span>
                  <span className="text-[11px] font-black bg-emerald-100 text-[#02936C] px-2.5 py-0.5 rounded-full shrink-0">
                    {examType === 'CUSTOM_QUESTIONS' ? 'أسئلة مخصصة' : 'بابل شيت سريع'}
                  </span>
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 font-bold mt-1">
                  إجمالي الأسئلة: <strong className="text-[#03243F]">{activeQuestionsTotalCount} سؤال</strong> • إجمالي الدرجات: <strong className="text-[#02936C]">{totalDegreesCalculated} درجة</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[40px] px-3.5 py-2 text-xs font-black text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition flex items-center justify-center self-start sm:self-auto shrink-0 shadow-2xs"
              >
                تعديل الإعدادات والورقة
              </button>
            </div>

            {/* ========================================================== */}
            {/* الحالة 1: محرر الأسئلة المرنة (اختياري، أكمل، مقالي وخطوات) */}
            {/* ========================================================== */}
            {examType === 'CUSTOM_QUESTIONS' && (
              <div className="space-y-5">
                
                {/* شريط الإضافة السريعة لأنواع الأسئلة - متجاوب تماماً للموبايل */}
                <div className="space-y-2.5 pb-2 border-b border-slate-100">
                  <p className="text-xs font-black text-slate-700">
                    قائمة أسئلة الاختبار (يمكنك إضافة أي نوع سؤال وتحديد درجته ونموذجه):
                  </p>

                  <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('MCQ')}
                      className="min-h-[44px] bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-[#02936C] border border-emerald-200 px-3 py-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>اختياري (MCQ)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAddQuestion('FILL_BLANK')}
                      className="min-h-[44px] bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 border border-blue-200 px-3 py-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>أكمل الفراغ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAddQuestion('ESSAY')}
                      className="min-h-[44px] col-span-2 sm:col-span-1 bg-purple-50 hover:bg-purple-100 active:bg-purple-200 text-purple-700 border border-purple-200 px-3 py-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>مسألة رياضيات / مقالي</span>
                    </button>
                  </div>
                </div>

                {/* كروت الأسئلة */}
                <div className="space-y-4">
                  {questions.map((q, qIndex) => (
                    <div 
                      key={qIndex}
                      className="p-4 sm:p-5 bg-white border-2 border-slate-200 hover:border-slate-300 rounded-3xl space-y-4 transition shadow-xs"
                    >
                      {/* رأس كارت السؤال - متجاوب بصفين لمنع أي overflow على الموبايل */}
                      <div className="space-y-2.5 pb-3 border-b border-slate-100">
                        
                        {/* الصف الأول: رقم السؤال + الدرجة + زر الحذف */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-8 h-8 rounded-xl bg-[#03243F] text-white text-xs font-black inline-flex items-center justify-center shadow-xs shrink-0">
                              #{qIndex + 1}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-slate-800">
                              السؤال رقم ({qIndex + 1})
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                              <span>الدرجة:</span>
                              <input
                                type="number"
                                min="0.5"
                                step="0.5"
                                value={q.degree}
                                onChange={(e) => handleUpdateQuestion(qIndex, 'degree', parseFloat(e.target.value) || 1)}
                                className="w-12 h-7 bg-white border border-slate-200 rounded-lg text-center text-[#03243F] text-xs font-black focus:ring-1 focus:ring-[#02936C] focus:border-[#02936C]"
                              />
                            </div>

                            {questions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(qIndex)}
                                className="min-w-[36px] min-h-[36px] text-slate-400 hover:text-rose-600 p-2 rounded-xl hover:bg-rose-50 transition flex items-center justify-center"
                                title="حذف السؤال"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* الصف الثاني: محدد نوع السؤال بعرض كامل متجاوب 100% */}
                        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 w-full">
                          <button
                            type="button"
                            onClick={() => handleQuestionTypeChange(qIndex, 'MCQ')}
                            className={`min-h-[36px] py-1.5 px-1 rounded-lg text-[11px] sm:text-xs font-black transition flex items-center justify-center text-center ${
                              q.type === 'MCQ'
                                ? 'bg-[#02936C] text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            اختيار متعدد
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuestionTypeChange(qIndex, 'FILL_BLANK')}
                            className={`min-h-[36px] py-1.5 px-1 rounded-lg text-[11px] sm:text-xs font-black transition flex items-center justify-center text-center ${
                              q.type === 'FILL_BLANK'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            أكمل الفراغ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuestionTypeChange(qIndex, 'ESSAY')}
                            className={`min-h-[36px] py-1.5 px-1 rounded-lg text-[11px] sm:text-xs font-black transition flex items-center justify-center text-center ${
                              q.type === 'ESSAY'
                                ? 'bg-purple-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            مسألة / مقالي
                          </button>
                        </div>

                      </div>

                      {/* حقل نص السؤال */}
                      <div>
                        <label className="block text-xs font-black text-slate-700 mb-1.5">
                          نص السؤال أو المسألة *
                        </label>
                        <textarea
                          rows={2}
                          value={q.text}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'text', e.target.value)}
                          placeholder={
                            q.type === 'MCQ'
                              ? `اكتب نص السؤال رقم (${qIndex + 1}) هنا... (مثال: ما هي وحدة قياس شدة التيار الكهربائي؟)`
                              : q.type === 'FILL_BLANK'
                              ? `اكتب نص سؤال أكمل رقم (${qIndex + 1}) هنا... (مثال: وحدة قياس المقاومة الكهربائية هي ......)`
                              : `اكتب نص المسألة الرياضية رقم (${qIndex + 1}) هنا... (مثال: احسب المقاومة المكافئة للدائرة وشدة التيار الكلي موضحاً خطوات الحل والقوانين المستخدمة)`
                          }
                          className="w-full  h-auto border-2 border-slate-200 rounded-2xl p-3 text-base sm:text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                          required
                        />
                      </div>

                      {/* عرض وتعديل الرسم التوضيحي أو الهندسي المستخرج للسؤال */}
                      {(q.diagramUrl || q.imageUrl || q.diagramBase64) ? (
                        <div className="p-3 bg-gradient-to-r from-purple-50/70 via-indigo-50/40 to-emerald-50/50 border border-purple-200/90 rounded-2xl space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-purple-950 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                              <span>📸 رسم هندسي / بياني مقتطع تلقائياً لهذا السؤال</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                handleUpdateQuestion(qIndex, 'diagramUrl', null);
                                handleUpdateQuestion(qIndex, 'imageUrl', null);
                                handleUpdateQuestion(qIndex, 'diagramBase64', null);
                              }}
                              className="text-[10px] text-rose-600 hover:text-rose-700 font-bold hover:underline"
                            >
                              إزالة الرسمة ✕
                            </button>
                          </div>
                          <div className="bg-white p-2 rounded-xl border border-slate-200 inline-block max-w-sm shadow-2xs">
                            <img
                              src={
                                q.diagramBase64 ||
                                (q.diagramUrl?.startsWith('http') || q.diagramUrl?.startsWith('data:')
                                  ? q.diagramUrl
                                  : `${BACKEND_URL}${q.diagramUrl || q.imageUrl}`)
                              }
                              alt={`رسمة السؤال ${qIndex + 1}`}
                              className="max-h-52 w-auto rounded-lg object-contain mx-auto border border-slate-100"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-end">
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-[#02936C] bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 px-2.5 py-1.5 rounded-xl cursor-pointer transition min-h-[36px]">
                            <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                            <span>+ إرفاق رسمة أو صورة للسؤال</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const selected = e.target.files?.[0];
                                if (selected) {
                                  const r = new FileReader();
                                  r.onload = () => {
                                    handleUpdateQuestion(qIndex, 'diagramBase64', r.result);
                                    handleUpdateQuestion(qIndex, 'imageUrl', r.result);
                                  };
                                  r.readAsDataURL(selected);
                                }
                              }}
                            />
                          </label>
                        </div>
                      )}

                      {/* ==================== محتوى السؤال حسب نوعه ==================== */}

                      {/* 1. في حالة الاختيار من متعدد (MCQ) */}
                      {q.type === 'MCQ' && (
                        <div>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2.5">
                            <label className="text-xs font-black text-slate-700">
                              الخيارات الأربعة (اضغط على الحرف لتثبيت الإجابة الصحيحة ✅):
                            </label>
                            <span className="text-[11px] font-black text-[#02936C] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                              الإجابة الصحيحة المحددة: ({q.correctAnswer})
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                            {letters.map((letter) => {
                              const isCorrect = q.correctAnswer === letter;
                              return (
                                <div
                                  key={letter}
                                  className={`flex items-center gap-2 p-2 rounded-2xl border-2 transition min-h-[50px] ${
                                    isCorrect 
                                      ? 'border-[#02936C] bg-emerald-50/50 shadow-2xs' 
                                      : 'border-slate-200 bg-slate-50/60'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateQuestion(qIndex, 'correctAnswer', letter)}
                                    className={`w-9 h-9 sm:w-8 sm:h-8 rounded-xl text-xs font-black transition flex items-center justify-center shrink-0 ${
                                      isCorrect 
                                        ? 'bg-[#02936C] text-white shadow-xs' 
                                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-200'
                                    }`}
                                    title={`تعيين (${letter}) كإجابة صحيحة`}
                                  >
                                    {isCorrect ? <Check className="w-4 h-4" /> : letter}
                                  </button>

                                  <input
                                    type="text"
                                    value={q.options[letter] || ''}
                                    onChange={(e) => handleUpdateOption(qIndex, letter, e.target.value)}
                                    placeholder={`نص الخيار (${letter})...`}
                                    className="flex-1 h-10 sm:h-8 bg-white border border-slate-200 rounded-xl px-3 text-base sm:text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#02936C]"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 2. في حالة أكمل الفراغ (FILL_BLANK) */}
                      {q.type === 'FILL_BLANK' && (
                        <div className="p-3.5 sm:p-4 bg-blue-50/50 border-2 border-blue-200 rounded-2xl space-y-2">
                          <label className="block text-xs font-black text-blue-950">
                            الإجابة النموذجية الصحيحة لسؤال أكمل (تستخدم للتصحيح التلقائي الدقيق) *
                          </label>
                          <input
                            type="text"
                            value={q.correctAnswer}
                            onChange={(e) => handleUpdateQuestion(qIndex, 'correctAnswer', e.target.value)}
                            placeholder="مثال: الأوم أو 5 أوم (يمكنك كتابة أكثر من إجابة مقبولة بفاصلة مثل: أوم، Ohm)"
                            className="w-full h-12 bg-white border-2 border-blue-200 rounded-xl px-3.5 text-base sm:text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                            required
                          />
                          <p className="text-[10px] text-blue-700 font-bold">
                            💡 النظام الذكي يصحح إجابة الطالب تلقائياً متجاهلاً المسافات الزائدة والهمزات.
                          </p>
                        </div>
                      )}

                      {/* 3. في حالة مسألة الرياضيات والخطوات / المقالي (ESSAY) */}
                      {q.type === 'ESSAY' && (
                        <div className="p-3.5 sm:p-4 bg-purple-50/50 border-2 border-purple-200 rounded-2xl space-y-2.5">
                          <div>
                            <label className="block text-xs font-black text-purple-950 mb-1">
                              خطوات الحل النموذجية والقوانين والناتج النهائي (Model Steps & Formulas) *
                            </label>
                            <textarea
                              rows={3}
                              value={q.steps}
                              onChange={(e) => {
                                handleUpdateQuestion(qIndex, 'steps', e.target.value);
                                handleUpdateQuestion(qIndex, 'correctAnswer', e.target.value);
                              }}
                              placeholder="اكتب خطوات الحل بالتفصيل: 1) القانون المستخدم 2) التعويض بالأرقام 3) الناتج النهائي ووحدة القياس..."
                              className="w-full min-h-[90px] bg-white border-2 border-purple-200 rounded-xl p-3 text-base sm:text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-purple-600 leading-relaxed"
                              required
                            />
                          </div>
                          <p className="text-[10px] text-purple-800 font-bold">
                            💡 يظهر للطالب صندوق مخصص لكتابة خطوات الحل الرياضي، مع إمكانية تصوير ورقة حله ورفعها.
                          </p>
                        </div>
                      )}

                      {/* توضيح الإجابة (اختياري) */}
                      <div>
                        <input
                          type="text"
                          value={q.explanation}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'explanation', e.target.value)}
                          placeholder="توضيح الإجابة أو ملاحظات للطالب (اختياري - يظهر للطالب عند مراجعة النتيجة)..."
                          className="w-full h-11 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-base sm:text-xs font-bold text-slate-600 placeholder:text-slate-400 focus:outline-none focus:border-[#02936C]"
                        />
                      </div>

                    </div>
                  ))}
                </div>

                {/* أزرار إضافة سؤال إضافي بالأسفل */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleAddQuestion('MCQ')}
                    className="min-h-[46px] py-2.5 border-2 border-dashed border-emerald-300 hover:border-[#02936C] text-[#02936C] rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 bg-emerald-50/40 hover:bg-emerald-50 active:bg-emerald-100"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>+ إضافة سؤال اختياري (MCQ)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddQuestion('FILL_BLANK')}
                    className="min-h-[46px] py-2.5 border-2 border-dashed border-blue-300 hover:border-blue-600 text-blue-700 rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 bg-blue-50/40 hover:bg-blue-50 active:bg-blue-100"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>+ إضافة سؤال أكمل الفراغ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddQuestion('ESSAY')}
                    className="min-h-[46px] py-2.5 border-2 border-dashed border-purple-300 hover:border-purple-600 text-purple-700 rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 bg-purple-50/40 hover:bg-purple-50 active:bg-purple-100"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>+ إضافة مسألة رياضيات بخطوات</span>
                  </button>
                </div>

              </div>
            )}

            {/* ========================================================== */}
            {/* الحالة 2: محرر البابل شيت ومفتاح الحل السريع (ANSWER_SHEET) */}
            {/* ========================================================== */}
            {examType === 'ANSWER_SHEET' && (
              <div className="space-y-5">
                
                {/* الملء السريع */}
                <div className="border border-emerald-200 bg-emerald-50/40 p-3.5 sm:p-5 rounded-2xl space-y-2.5">
                  <label className="block text-xs font-black text-[#03243F]">
                    التعبئة السريعة لمفتاح الحل (الصق الحروف كاملة بنقرة زر واحدة)
                  </label>
                  <div className="flex flex-col sm:flex-row items-stretch gap-2">
                    <input
                      type="text"
                      value={rawKeyInput}
                      onChange={(e) => setRawKeyInput(e.target.value)}
                      placeholder="مثال: أ ب ج د أ ب ج د أو 1-أ 2-ب"
                      className="flex-1 h-12 border-2 border-slate-200 rounded-xl px-3.5 text-base sm:text-xs font-mono font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAutoFillBubbleKey}
                      className="min-h-[48px] bg-[#03243F] hover:bg-[#063154] text-white px-5 py-2.5 rounded-xl text-xs font-black transition shadow-xs"
                    >
                      املأ المفتاح فوراً
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 font-bold">
                    يقوم النظام باستخراج الحروف وتوزيعها على الأسئلة وضبط عدد الأسئلة تلقائياً.
                  </p>
                </div>

                {/* تحكم عدد الأسئلة */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <p className="text-xs font-black text-[#03243F]">إجمالي عدد أسئلة البابل شيت</p>
                    <p className="text-[11px] text-slate-400 font-bold">نطاق الاختيارات لكل سؤال: (أ - د)</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => changeBubbleCount(-1)}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 transition shadow-2xs"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-base font-black text-[#03243F] w-10 text-center">{bubbleCount}</span>
                    <button
                      type="button"
                      onClick={() => changeBubbleCount(1)}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 transition shadow-2xs"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeBubbleCount(5)}
                      className="text-xs font-black text-[#02936C] bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl hover:bg-emerald-100 transition mr-1 sm:mr-2 min-h-[38px]"
                    >
                      +5 أسئلة
                    </button>
                  </div>
                </div>

                {/* شبكة أزرار البابل شيت */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
                  {Array.from({ length: bubbleCount }, (_, index) => {
                    const qNum = index + 1;
                    const currentAnswer = bubbleAnswersKey[qNum] || 'أ';

                    return (
                      <div
                        key={qNum}
                        className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-2xl hover:border-slate-300 transition shadow-2xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-xl bg-[#03243F] text-white text-xs font-black flex items-center justify-center shrink-0">
                            #{qNum}
                          </span>
                          <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                            <span>الدرجة:</span>
                            <input
                              type="number"
                              min="0.5"
                              step="0.5"
                              value={bubbleDegrees[qNum] || 1}
                              onChange={(e) => setBubbleDegrees(prev => ({ ...prev, [qNum]: parseFloat(e.target.value) || 1 }))}
                              className="w-11 h-7 border border-slate-200 rounded-lg text-center text-xs font-black text-[#03243F]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {letters.map((letter) => {
                            const isSelected = currentAnswer === letter;
                            return (
                              <button
                                key={letter}
                                type="button"
                                onClick={() => handleSelectBubbleOption(qNum, letter)}
                                className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full text-xs font-black transition-all flex items-center justify-center ${
                                  isSelected
                                    ? 'bg-[#02936C] text-white shadow-md shadow-[#02936C]/30 scale-105'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                }`}
                              >
                                {letter}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

              </div>
            )}

            {/* أزرار نشر الاختبار للديسكتوب */}
            <div className="hidden sm:flex pt-5 border-t border-slate-100 items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-6 py-3 text-xs font-black text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl transition"
              >
                ← رجوع للإعدادات والورقة
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handlePublish(false)}
                  className="bg-[#03243F] hover:bg-[#063154] text-white px-7 py-3 rounded-2xl text-xs font-black transition shadow-xs disabled:opacity-50"
                >
                  {loading ? 'جاري الحفظ والنشر...' : 'نشر الاختبار الآن 🚀'}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handlePublish(true)}
                  className="bg-[#02936C] hover:bg-[#027d5c] text-white px-7 py-3 rounded-2xl text-xs font-black transition shadow-md shadow-[#02936C]/20 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{loading ? 'جاري النشر...' : 'نشر ومشاركة واتساب 📲'}</span>
                </button>
              </div>
            </div>

            {/* شريط الإجراءات الثابت بالأسفل للموبايل (مع مراعاة safe-area للأيفون) */}
            <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] shadow-xl flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="h-12 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition flex items-center justify-center shrink-0"
                title="رجوع للإعدادات والورقة"
              >
                <ArrowRight className="w-4 h-4" />
                <span className="mr-1 text-[11px]">رجوع</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handlePublish(false)}
                className="flex-1 h-12 bg-[#03243F] hover:bg-[#063154] active:bg-[#02182b] text-white rounded-xl text-xs font-black transition shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <span>{loading ? 'جاري الحفظ...' : 'نشر الاختبار 🚀'}</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handlePublish(true)}
                className="h-12 px-3.5 bg-[#02936C] hover:bg-[#027d5c] active:bg-[#01684c] text-white rounded-xl text-xs font-black transition shadow-md shadow-[#02936C]/20 flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                title="نشر ومشاركة واتساب"
              >
                <Share2 className="w-4 h-4" />
                <span className="text-[11px]">واتساب</span>
              </button>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* الخطوة 3: شاشة نجاح النشر ومشاركة الرابط والكود */}
        {/* ========================================================================= */}
        {step === 3 && createdExam && (
          <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-8 shadow-xs text-center space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-emerald-100 text-[#02936C] rounded-3xl flex items-center justify-center mx-auto text-2xl shadow-sm">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>

            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-black text-[#03243F]">
                تم نشر الاختبار بنجاح وتفعيله لطلابك! 🎉
              </h1>
              <p className="text-xs text-slate-500 font-bold">
                {createdExam.title} • {createdExam.questionCount || activeQuestionsTotalCount} سؤال • إجمالي الدرجات: {createdExam.totalDegree || totalDegreesCalculated} درجة
              </p>
            </div>

            {/* بطاقة كود الدخول ورابط الاختبار */}
            <div className="max-w-md mx-auto p-5 bg-slate-50 rounded-3xl border border-slate-200 space-y-4">
              <div>
                <p className="text-xs font-bold text-slate-500 mb-1">كود دخول الامتحان المباشر للطلاب:</p>
                <div className="flex items-center justify-center gap-3">
                  <span className="text-3xl font-black font-mono tracking-widest text-[#03243F]">
                    {createdExam.generalCode || 'DIRECT'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(createdExam.generalCode || '');
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    className="p-2 text-slate-400 hover:text-[#02936C] bg-white rounded-xl border border-slate-200 transition"
                    title="نسخ الكود"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    const studentUrl = `${window.location.origin}/student/exam/${createdExam.generalCode || ''}`;
                    navigator.clipboard.writeText(studentUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="w-full bg-white hover:bg-slate-100 border border-slate-200 text-[#03243F] py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4 text-slate-400" />
                  <span>{copiedLink ? 'تم نسخ رابط الامتحان بنجاح! ✅' : 'نسخ رابط الدخول المباشر للطلاب'}</span>
                </button>
              </div>
            </div>

            {/* أزرار المشاركة والمتابعة */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
              <button
                type="button"
                onClick={() => {
                  const waLink = createExamShareWhatsAppLink(
                    createdExam.title,
                    createdExam.generalCode || 'DIRECT',
                    createdExam.durationMins,
                    createdExam.questionCount || activeQuestionsTotalCount
                  );
                  window.open(waLink, '_blank');
                }}
                className="w-full bg-[#02936C] hover:bg-[#027d5c] text-white py-3 rounded-2xl text-xs font-black shadow-md shadow-[#02936C]/20 transition flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>مشاركة الرابط على جروب الواتساب 📲</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/teacher/dashboard')}
                className="w-full bg-[#03243F] hover:bg-[#063154] text-white py-3 rounded-2xl text-xs font-black transition"
              >
                الذهاب للوحة التحكم ومتابعة النتائج
              </button>
            </div>

          </div>
        )}

      </main>

    </div>
  );
}
