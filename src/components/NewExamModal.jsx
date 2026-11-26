import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Upload, FileText, CheckCircle2, Share2, Plus, Minus, 
  HelpCircle, Calendar, Clock, AlertCircle, Sparkles, BookOpen, Trash2, Check, Edit3,
  Camera, RefreshCw, AlignLeft
} from 'lucide-react';
import { examsAPI } from '../services/api';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';

export default function NewExamModal({ isOpen, onClose, groups = [], onExamCreated }) {
  // Step 1: الإعدادات والورقة | Step 2: محرر الأسئلة ومفتاح الحل
  const [step, setStep] = useState(1);
  const [examType, setExamType] = useState('CUSTOM_QUESTIONS'); // 'CUSTOM_QUESTIONS' | 'ANSWER_SHEET'
  const [paperSource, setPaperSource] = useState('UPLOAD'); // 'UPLOAD' | 'CAMERA' | 'NONE'
  
  // Step 1 Fields
  const [selectedGroup, setSelectedGroup] = useState(groups[0]?.id || '');

  useEffect(() => {
    if (groups && groups.length > 0 && !selectedGroup) {
      setSelectedGroup(groups[0].id);
    }
  }, [groups]);
  
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [durationMins, setDurationMins] = useState(30);
  const [deadlineDate, setDeadlineDate] = useState(new Date().toISOString().split('T')[0]);
  const [showAnswersSetting, setShowAnswersSetting] = useState('AFTER_DEADLINE');

  // الكاميرا الحية
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('environment');
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);
  
  // Step 2 Fields - نمط كتابة وتخصيص الأسئلة (اختياري + أكمل + مسائل خطوات)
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

  // Step 2 Fields - نمط ورقة الإجابة (بابل شيت سريع)
  const [questionCount, setQuestionCount] = useState(5);
  const [rawKeyInput, setRawKeyInput] = useState('');
  const [answersKey, setAnswersKey] = useState({
    1: 'أ', 2: 'ب', 3: 'ج', 4: 'د', 5: 'أ'
  });
  const [degrees, setDegrees] = useState({
    1: 1, 2: 1, 3: 1, 4: 1, 5: 1
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // حروف الاختيارات
  const letters = ['أ', 'ب', 'ج', 'د'];

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  if (!isOpen) return null;

  // ==========================================
  // دوال الكاميرا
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
      setCameraError('تعذر فتح الكاميرا الحية. يمكنك استخدام زر "كاميرا الموبايل بدقة عالية".');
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
  // دوال إدارة الأسئلة المرنة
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
  // دوال البابل شيت السريع
  // ==========================================
  const changeQuestionCount = (delta) => {
    const newCount = Math.max(1, questionCount + delta);
    setQuestionCount(newCount);
    const newKey = { ...answersKey };
    const newDegrees = { ...degrees };
    for (let i = 1; i <= newCount; i++) {
      if (!newKey[i]) newKey[i] = 'أ';
      if (!newDegrees[i]) newDegrees[i] = 1;
    }
    setAnswersKey(newKey);
    setDegrees(newDegrees);
  };

  const handleSelectOption = (qNum, letter) => {
    setAnswersKey(prev => ({ ...prev, [qNum]: letter }));
  };

  const handleAutoFillKey = () => {
    if (!rawKeyInput.trim()) return;
    const normalized = rawKeyInput
      .replace(/[0-9\-.:,،]/g, ' ')
      .replace(/[Aaا]/g, 'أ')
      .replace(/[Bb]/g, 'ب')
      .replace(/[Cc]/g, 'ج')
      .replace(/[Dd]/g, 'د');

    const matches = normalized.match(/[أبجد]/g);
    if (!matches || matches.length === 0) {
      alert('لم نتمكن من العثور على حروف صالحة. اكتب مثلاً: أ ب ج د أ');
      return;
    }

    const newKey = {};
    const newDegrees = {};
    matches.forEach((letter, idx) => {
      newKey[idx + 1] = letter;
      newDegrees[idx + 1] = degrees[idx + 1] || 1;
    });

    setQuestionCount(matches.length);
    setAnswersKey(newKey);
    setDegrees(newDegrees);
  };

  // ==========================================
  // إرسال البيانات للباك إند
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
      const groupToAssign = selectedGroup || groups[0]?.id;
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
          setError(`يرجى كتابة نص السؤال رقم (${emptyIndex + 1})`);
          setLoading(false);
          return;
        }

        const questionsPayload = questions.map(q => ({
          type: q.type,
          text: q.text.trim(),
          options: q.type === 'MCQ' ? q.options : null,
          correctAnswer: q.type === 'MCQ' ? (q.correctAnswer || 'أ') : (q.correctAnswer || q.steps || ''),
          steps: q.steps || '',
          modelAnswer: q.steps || q.correctAnswer || '',
          degree: parseFloat(q.degree) || 1.0,
          explanation: q.explanation || q.steps || ''
        }));

        formData.append('questionsData', JSON.stringify(questionsPayload));
        const keyString = questions.map(q => q.correctAnswer || 'أ').join(' ');
        formData.append('quickKey', keyString);
        activeQCount = questions.length;
      } else {
        const keyString = Array.from({ length: questionCount }, (_, i) => answersKey[i + 1] || 'أ').join(' ');
        formData.append('quickKey', keyString);
        activeQCount = questionCount;
      }

      const res = await examsAPI.create(formData);
      const newExam = res.data.exam;

      if (onExamCreated) onExamCreated(newExam);

      if (andShareWhatsApp) {
        const waLink = createExamShareWhatsAppLink(
          newExam.title,
          newExam.generalCode || 'DIRECT',
          newExam.durationMins,
          activeQCount
        );
        window.open(waLink, '_blank');
      }

      stopCamera();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'حدث خطأ أثناء حفظ الامتحان');
    } finally {
      setLoading(false);
    }
  };

  const totalDegreesCalculated = examType === 'CUSTOM_QUESTIONS'
    ? questions.reduce((sum, q) => sum + (parseFloat(q.degree) || 1), 0)
    : Array.from({ length: questionCount }).reduce((sum, _, i) => sum + (degrees[i + 1] || 1), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto font-cairo text-right selection:bg-[#02936C] selection:text-white">
      <div className="bg-white rounded-[2rem] shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-100">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#02936C] flex items-center justify-center font-bold">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#03243F]">
                {step === 1 
                  ? 'إنشاء اختبار جديد' 
                  : examType === 'CUSTOM_QUESTIONS' 
                    ? `${title || 'الاختبار'} | إعداد الأسئلة وتخصيصها`
                    : `${title || 'الاختبار'} | ورقة الإجابة ومفتاح الحل`}
              </h2>
              <p className="text-[11px] text-slate-400 font-bold">
                {step === 1 
                  ? 'الخطوة 1 من 2: الإعدادات وورقة الامتحان' 
                  : examType === 'CUSTOM_QUESTIONS'
                    ? 'الخطوة 2 من 2: كتابة نصوص الأسئلة والخيارات والمسائل والخطوات'
                    : 'الخطوة 2 من 2: مفتاح الحل وتوزيع الدرجات'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-right">
          
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            /* ==================== STEP 1: إعدادات الامتحان والورقة ==================== */
            <>
              {/* عنوان الامتحان */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">عنوان الاختبار *</label>
                <input
                  type="text"
                  placeholder="مثال: اختبار فيزياء - الباب الأول: قانون أوم وتوصيل المقاومات"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-2xl p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                  required
                />
              </div>

              {/* طريقة إدخال الأسئلة */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-2">طريقة إعداد وتصحيح الأسئلة *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  {/* كتابة وتخصيص الأسئلة */}
                  <div
                    onClick={() => setExamType('CUSTOM_QUESTIONS')}
                    className={`cursor-pointer rounded-2xl p-4 border-2 text-right transition relative ${
                      examType === 'CUSTOM_QUESTIONS'
                        ? 'border-[#02936C] bg-emerald-50/40 text-[#03243F] shadow-xs ring-2 ring-[#02936C]/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <span className="absolute -top-2.5 left-3 bg-[#02936C] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                      مرن وشامل 🌟
                    </span>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 text-[#02936C] flex items-center justify-center bg-white rounded-xl border border-emerald-200 shadow-2xs text-base shrink-0">
                        ✍️
                      </div>
                      <div>
                        <p className="text-xs font-black">كتابة وتخصيص الأسئلة</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">اختياري • أكمل • مسائل خطوات</p>
                      </div>
                    </div>
                  </div>

                  {/* ورقة إجابة (بابل شيت سريع) */}
                  <div
                    onClick={() => setExamType('ANSWER_SHEET')}
                    className={`cursor-pointer rounded-2xl p-4 border-2 text-right transition relative ${
                      examType === 'ANSWER_SHEET'
                        ? 'border-[#02936C] bg-emerald-50/40 text-[#03243F] shadow-xs ring-2 ring-[#02936C]/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <span className="absolute -top-2.5 left-3 bg-[#03243F] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                      الأسرع
                    </span>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 text-[#03243F] flex items-center justify-center bg-white rounded-xl border border-slate-200 shadow-2xs text-base shrink-0">
                        📋
                      </div>
                      <div>
                        <p className="text-xs font-black">بابل شيت ومفتاح الحل</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">سطر مفتاح سريع (أ ب ج د)</p>
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              {/* ========================================================
                  قسم ورقة الامتحان (رفع الامتحان أو تصويره بالكاميرا)
              ======================================================== */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-700">
                    ورقة الامتحان (المذكرة أو الأسئلة)
                  </label>
                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                    رفع ملف أو تصوير بالكاميرا
                  </span>
                </div>

                {/* أزرار التبديل: رفع ملف | تصوير بالكاميرا | بدون ورقة */}
                <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-2xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setPaperSource('UPLOAD');
                    }}
                    className={`py-2 px-2 text-xs font-black rounded-xl transition flex items-center justify-center gap-1 ${
                      paperSource === 'UPLOAD'
                        ? 'bg-white text-[#03243F] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 text-[#02936C]" />
                    <span>📁 رفع ملف</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaperSource('CAMERA');
                      startCamera();
                    }}
                    className={`py-2 px-2 text-xs font-black rounded-xl transition flex items-center justify-center gap-1 ${
                      paperSource === 'CAMERA'
                        ? 'bg-white text-[#03243F] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5 text-[#02936C]" />
                    <span>📷 تصوير بالكاميرا</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      handleClearFile();
                      setPaperSource('NONE');
                    }}
                    className={`py-2 px-2 text-xs font-black rounded-xl transition flex items-center justify-center gap-1 ${
                      paperSource === 'NONE'
                        ? 'bg-white text-[#03243F] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <AlignLeft className="w-3.5 h-3.5 text-slate-400" />
                    <span>نصي فقط</span>
                  </button>
                </div>

                {/* 1. رفع ملف */}
                {paperSource === 'UPLOAD' && (
                  <div>
                    {!file ? (
                      <label className="border-2 border-dashed border-slate-200 hover:border-[#02936C] rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition bg-slate-50/60 hover:bg-emerald-50/30">
                        <Upload className="w-7 h-7 text-[#02936C] mb-2" />
                        <span className="text-xs font-black text-[#03243F]">اضغط لاختيار ملف ورقة الامتحان (PDF أو صورة)</span>
                        <span className="text-[10px] text-slate-400 font-bold mt-1">بحد أقصى 15 ميجابايت للملف</span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={handleDeviceFileChange}
                        />
                      </label>
                    ) : (
                      <div className="flex items-center justify-between p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-2xl">
                        <div className="flex items-center gap-3">
                          {filePreviewUrl ? (
                            <img src={filePreviewUrl} alt="Preview" className="w-12 h-12 object-cover rounded-xl border border-emerald-300" />
                          ) : (
                            <FileText className="w-6 h-6 text-[#02936C]" />
                          )}
                          <div>
                            <p className="text-xs font-black text-[#03243F]">{file.name}</p>
                            <p className="text-[10px] text-slate-500 font-bold">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearFile}
                          className="text-slate-400 hover:text-red-500 p-1 rounded-lg transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. تصوير بالكاميرا */}
                {paperSource === 'CAMERA' && (
                  <div>
                    {!file ? (
                      <div className="border border-slate-300 rounded-2xl p-4 bg-slate-900 text-white space-y-3">
                        <div className="relative w-full h-52 bg-black rounded-xl overflow-hidden flex items-center justify-center">
                          {isCameraActive ? (
                            <>
                              <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-3 border-2 border-dashed border-emerald-400/70 rounded-xl pointer-events-none flex flex-col justify-between p-2">
                                <span className="text-[10px] font-bold text-emerald-300 bg-black/60 px-2 py-0.5 rounded self-start">
                                  توجيه الكاميرا
                                </span>
                                <span className="text-[10px] font-bold text-white bg-black/60 py-0.5 px-2 rounded-full self-center">
                                  اضغط لالتقاط الصورة 📸
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="text-center space-y-2 p-4">
                              <Camera className="w-10 h-10 text-slate-400 mx-auto" />
                              <button
                                type="button"
                                onClick={() => startCamera()}
                                className="bg-[#02936C] text-white px-4 py-1.5 rounded-xl text-xs font-bold"
                              >
                                تشغيل الكاميرا
                              </button>
                            </div>
                          )}
                        </div>

                        {cameraError && (
                          <p className="text-xs text-amber-300">{cameraError}</p>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <label className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer">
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

                          {isCameraActive && (
                            <button
                              type="button"
                              onClick={capturePhoto}
                              className="bg-[#02936C] hover:bg-[#027d5c] text-white px-5 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>التقاط الورقة 📸</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 bg-emerald-50/70 border border-emerald-300 rounded-2xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {filePreviewUrl ? (
                            <img src={filePreviewUrl} alt="Captured" className="w-12 h-12 object-cover rounded-xl border border-emerald-300" />
                          ) : (
                            <Camera className="w-6 h-6 text-[#02936C]" />
                          )}
                          <div>
                            <p className="text-xs font-black text-[#03243F]">تم تصوير ورقة الامتحان بالكاميرا ✓</p>
                            <p className="text-[10px] text-slate-500 font-bold">جاهزة للعرض للطلاب في شاشة الامتحان</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              handleClearFile();
                              startCamera();
                            }}
                            className="px-3 py-1 text-xs font-black text-[#02936C] bg-white border border-emerald-200 rounded-lg hover:bg-emerald-50 transition"
                          >
                            إعادة التصوير
                          </button>
                          <button
                            type="button"
                            onClick={handleClearFile}
                            className="text-slate-400 hover:text-red-500 p-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. بدون ورقة */}
                {paperSource === 'NONE' && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 font-bold">
                    ✍️ ستكتب الأسئلة والخيارات والمسائل نصياً، وستظهر للطلاب على الشاشة مباشرة.
                  </div>
                )}

              </div>

              {/* اختيار المجموعة */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">المجموعة / الفصل المستهدف *</label>
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none bg-white"
                >
                  {groups.length === 0 && <option value="">لا توجد مجموعات حالياً (سيتم إنشاء كود عام)</option>}
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g._count?.students || 0} طالب)
                    </option>
                  ))}
                </select>
              </div>

              {/* موعد التسليم ومدة الامتحان */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1.5">مدة الاختبار (بالدقائق)</label>
                  <input
                    type="number"
                    min="5"
                    max="180"
                    value={durationMins}
                    onChange={(e) => setDurationMins(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1.5">تاريخ انتهاء الموعد</label>
                  <input
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none bg-white"
                  />
                </div>
              </div>

              {/* إظهار الإجابات الصحيحة */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">ظهور الإجابات الصحيحة للطلاب</label>
                <select
                  value={showAnswersSetting}
                  onChange={(e) => setShowAnswersSetting(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none bg-white"
                >
                  <option value="AFTER_DEADLINE">عند انتهاء موعد الاختبار (تظهر النتيجة فوراً والإجابات لاحقاً لمنع الغش)</option>
                  <option value="INSTANT">فورياً بعد التسليم مباشرة مع خطوات الحل</option>
                  <option value="MANUAL">يدوياً بقرار من المعلم فقط</option>
                </select>
              </div>
            </>
          ) : (
            /* ==================== STEP 2: محرر الأسئلة ومفتاح الإجابة ==================== */
            examType === 'CUSTOM_QUESTIONS' ? (
              /* نمط كتابة وتخصيص الأسئلة (اختياري + أكمل + مقالي وخطوات) */
              <div className="space-y-4">
                
                {/* شريط الإضافة السريعة */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                  <div>
                    <h3 className="text-xs font-black text-[#03243F]">
                      أسئلة الاختبار ({questions.length} سؤال • إجمالي: {totalDegreesCalculated} درجة)
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddQuestion('MCQ')}
                      className="bg-emerald-50 hover:bg-emerald-100 text-[#02936C] border border-emerald-200 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ اختياري</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAddQuestion('FILL_BLANK')}
                      className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ أكمل</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAddQuestion('ESSAY')}
                      className="bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ مسألة خطوات</span>
                    </button>
                  </div>
                </div>

                {/* قائمة كروت الأسئلة */}
                <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
                  {questions.map((q, qIndex) => (
                    <div 
                      key={qIndex}
                      className="p-4 bg-white border-2 border-slate-200 hover:border-slate-300 rounded-2xl space-y-3 transition shadow-xs"
                    >
                      {/* رأس كارت السؤال */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-xl bg-[#03243F] text-white text-xs font-black inline-flex items-center justify-center">
                            #{qIndex + 1}
                          </span>
                          <span className="text-xs font-black text-slate-800">
                            السؤال ({qIndex + 1})
                          </span>

                          {/* تبديل نوع السؤال */}
                          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-black">
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIndex, 'MCQ')}
                              className={`px-2 py-0.5 rounded-md transition ${
                                q.type === 'MCQ' ? 'bg-[#02936C] text-white' : 'text-slate-600'
                              }`}
                            >
                              اختياري
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIndex, 'FILL_BLANK')}
                              className={`px-2 py-0.5 rounded-md transition ${
                                q.type === 'FILL_BLANK' ? 'bg-blue-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              أكمل
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuestionTypeChange(qIndex, 'ESSAY')}
                              className={`px-2 py-0.5 rounded-md transition ${
                                q.type === 'ESSAY' ? 'bg-purple-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              مسألة بخطوات
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 text-xs font-bold text-slate-500">
                            <span>الدرجة:</span>
                            <input
                              type="number"
                              min="0.5"
                              step="0.5"
                              value={q.degree}
                              onChange={(e) => handleUpdateQuestion(qIndex, 'degree', parseFloat(e.target.value) || 1)}
                              className="w-12 border border-slate-200 rounded-lg text-center py-0.5 text-[#03243F] text-xs font-black"
                            />
                          </div>

                          {questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(qIndex)}
                              className="text-slate-400 hover:text-red-600 p-1 rounded-lg transition"
                              title="حذف هذا السؤال"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* حقل نص السؤال */}
                      <div>
                        <textarea
                          rows={2}
                          value={q.text}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'text', e.target.value)}
                          placeholder={
                            q.type === 'MCQ'
                              ? `اكتب نص السؤال رقم (${qIndex + 1}) هنا...`
                              : q.type === 'FILL_BLANK'
                              ? `اكتب نص سؤال أكمل رقم (${qIndex + 1}) هنا... (مثال: وحدة قياس المقاومة هي ......)`
                              : `اكتب نص المسألة الرياضية رقم (${qIndex + 1}) موضحاً المطلوب وخطوات الحل والقوانين...`
                          }
                          className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                          required
                        />
                      </div>

                      {/* محتوى السؤال حسب نوعه */}
                      {q.type === 'MCQ' && (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-black text-slate-700">
                              الخيارات الأربعة (اضغط على الحرف لتحديده كإجابة صحيحة ✅):
                            </label>
                            <span className="text-[10px] font-black text-[#02936C] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              الإجابة الصحيحة: ({q.correctAnswer})
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {letters.map((letter) => {
                              const isCorrect = q.correctAnswer === letter;
                              return (
                                <div
                                  key={letter}
                                  className={`flex items-center gap-2 p-1.5 rounded-xl border transition ${
                                    isCorrect 
                                      ? 'border-[#02936C] bg-emerald-50/50 ring-1 ring-[#02936C]' 
                                      : 'border-slate-200 bg-slate-50/60'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateQuestion(qIndex, 'correctAnswer', letter)}
                                    className={`w-7 h-7 rounded-lg text-xs font-black transition flex items-center justify-center shrink-0 ${
                                      isCorrect 
                                        ? 'bg-[#02936C] text-white shadow-xs' 
                                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-200'
                                    }`}
                                  >
                                    {isCorrect ? <Check className="w-3.5 h-3.5" /> : letter}
                                  </button>

                                  <input
                                    type="text"
                                    value={q.options[letter] || ''}
                                    onChange={(e) => handleUpdateOption(qIndex, letter, e.target.value)}
                                    placeholder={`نص الخيار (${letter})...`}
                                    className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#02936C]"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {q.type === 'FILL_BLANK' && (
                        <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl space-y-1">
                          <label className="block text-[11px] font-black text-blue-900">
                            الإجابة النموذجية الصحيحة لسؤال أكمل:
                          </label>
                          <input
                            type="text"
                            value={q.correctAnswer}
                            onChange={(e) => handleUpdateQuestion(qIndex, 'correctAnswer', e.target.value)}
                            placeholder="مثال: الأوم أو 5 أوم (تستخدم للتصحيح التلقائي)..."
                            className="w-full bg-white border border-blue-200 rounded-lg p-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                            required
                          />
                        </div>
                      )}

                      {q.type === 'ESSAY' && (
                        <div className="p-3 bg-purple-50/60 border border-purple-200 rounded-xl space-y-1">
                          <label className="block text-[11px] font-black text-purple-900">
                            خطوات الحل النموذجية والقوانين والناتج النهائي للمسألة:
                          </label>
                          <textarea
                            rows={2}
                            value={q.steps}
                            onChange={(e) => {
                              handleUpdateQuestion(qIndex, 'steps', e.target.value);
                              handleUpdateQuestion(qIndex, 'correctAnswer', e.target.value);
                            }}
                            placeholder="اكتب خطوات حل المسألة الرياضية بالتفصيل لكي تُعرض كإجابة نموذجية..."
                            className="w-full bg-white border border-purple-200 rounded-lg p-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-600 leading-relaxed"
                            required
                          />
                        </div>
                      )}

                      {/* توضيح الإجابة (اختياري) */}
                      <div>
                        <input
                          type="text"
                          value={q.explanation}
                          onChange={(e) => handleUpdateQuestion(qIndex, 'explanation', e.target.value)}
                          placeholder="توضيح أو قانون حل السؤال (اختياري - يظهر للطالب عند مراجعة النتيجة)..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] font-bold text-slate-600 placeholder:text-slate-400 focus:outline-none focus:border-[#02936C]"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* كارت ملخص الدرجات */}
                <div className="p-3.5 bg-slate-100 rounded-2xl flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>{questions.length} سؤال • إجمالي الدرجات: {totalDegreesCalculated} درجة</span>
                  <span className="text-[#02936C] font-black">جاهز للنشر 🚀</span>
                </div>

              </div>
            ) : (
              /* نمط البابل شيت السريع */
              <>
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#02936C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-[#03243F] mb-0.5">مفتاح إجابات البابل شيت السريع</p>
                    <p className="text-emerald-800 font-bold">حدد عدد الأسئلة واضغط على الحرف الصحيح لكل سؤال، أو استخدم الملء السريع لتجهيز الامتحان في ثوانٍ!</p>
                  </div>
                </div>

                {/* تحكم عدد الأسئلة */}
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <p className="text-xs font-black text-[#03243F]">إجمالي عدد الأسئلة</p>
                    <p className="text-[11px] text-slate-400 font-bold">نطاق الاختيارات: (أ - د)</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => changeQuestionCount(-1)}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 transition"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-base font-black text-[#03243F] w-8 text-center">{questionCount}</span>
                    <button
                      type="button"
                      onClick={() => changeQuestionCount(1)}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-100 transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeQuestionCount(5)}
                      className="text-xs font-black text-[#02936C] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl hover:bg-emerald-100 transition mr-2"
                    >
                      +5 أسئلة
                    </button>
                  </div>
                </div>

                {/* التعبئة السريعة لمفتاح الحل */}
                <div className="border border-emerald-200 bg-emerald-50/30 p-4 rounded-2xl space-y-2">
                  <label className="block text-xs font-black text-[#03243F]">التعبئة السريعة لمفتاح الحل</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={rawKeyInput}
                      onChange={(e) => setRawKeyInput(e.target.value)}
                      placeholder="مثال: ب أ ب ج د أو 1-أ 2-ب"
                      className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold font-mono focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAutoFillKey}
                      className="bg-[#03243F] hover:bg-[#063154] text-white px-4 py-2 rounded-xl text-xs font-black transition shadow-xs shrink-0"
                    >
                      املأ المفتاح
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 font-bold">
                    يقوم النظام تلقائياً بتحديد الحروف وتوزيعها على الأسئلة بالترتيب.
                  </p>
                </div>

                {/* شبكة أزرار الاختيارات */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {Array.from({ length: questionCount }, (_, index) => {
                    const qNum = index + 1;
                    const currentAnswer = answersKey[qNum] || 'أ';

                    return (
                      <div
                        key={qNum}
                        className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-2xl hover:border-slate-300 transition"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                          <span>الدرجة:</span>
                          <input
                            type="number"
                            min="0.5"
                            step="0.5"
                            value={degrees[qNum] || 1}
                            onChange={(e) => setDegrees(prev => ({ ...prev, [qNum]: parseFloat(e.target.value) || 1 }))}
                            className="w-12 border border-slate-200 rounded-lg text-center py-1 text-[#03243F] text-xs font-black"
                          />
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1.5">
                            {letters.map((letter) => {
                              const isSelected = currentAnswer === letter;
                              return (
                                <button
                                  key={letter}
                                  type="button"
                                  onClick={() => handleSelectOption(qNum, letter)}
                                  className={`w-8 h-8 rounded-full text-xs font-black transition-all flex items-center justify-center ${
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
                          <span className="w-6 text-center text-xs font-black text-[#03243F] mr-2">
                            #{qNum}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* كارت ملخص الدرجات */}
                <div className="p-3.5 bg-slate-100 rounded-2xl flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>{questionCount} سؤال • المجموع: {totalDegreesCalculated} درجة</span>
                  <span className="text-[#02936C] font-black">جاهز للنشر 🚀</span>
                </div>
              </>
            )
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
                className="px-5 py-2.5 text-xs font-black text-slate-600 hover:text-slate-800 rounded-xl transition"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!title}
                onClick={() => {
                  if (!title) {
                    alert('يرجى إدخال عنوان الاختبار');
                    return;
                  }
                  stopCamera();
                  setStep(2);
                }}
                className="bg-[#02936C] hover:bg-[#027d5c] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-xs font-black shadow-md shadow-[#02936C]/20 transition flex items-center gap-1.5"
              >
                <span>{examType === 'CUSTOM_QUESTIONS' ? 'التالي: إعداد وكتابة الأسئلة' : 'التالي: مفتاح الإجابة'}</span>
                <span>←</span>
              </button>
            </>
          ) : (
            <div className="w-full flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 text-xs font-black text-slate-600 hover:bg-slate-200 rounded-xl transition"
              >
                رجوع
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handlePublish(false)}
                className="flex-1 bg-[#03243F] hover:bg-[#063154] text-white py-2.5 rounded-xl text-xs font-black transition shadow-xs"
              >
                {loading ? 'جاري الحفظ...' : 'نشر الاختبار الآن'}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handlePublish(true)}
                className="flex-1 bg-[#02936C] hover:bg-[#027d5c] text-white py-2.5 rounded-xl text-xs font-black transition shadow-md shadow-[#02936C]/20 flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{loading ? 'جاري النشر...' : 'نشر ومشاركة واتساب'}</span>
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
