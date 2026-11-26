import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowRight, Download, Share2, AlertTriangle, CheckCircle, 
  Trophy, TrendingUp, Users, Clock, Copy, Check, MessageSquare,
  Camera, Printer, Shuffle, Sparkles, X, RefreshCw, Send, CheckCircle2,
  Gift, ShieldAlert, ThumbsUp, ThumbsDown
} from 'lucide-react';
import { examsAPI, BACKEND_URL } from '../services/api';
import { createParentResultWhatsAppLink, createExamShareWhatsAppLink } from '../utils/whatsapp';
import AIEssayGraderModal from './AIEssayGraderModal';
import DuplicateExamModal from './DuplicateExamModal';

export default function ExamDetailsView({ examId, onBack }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showAiGrader, setShowAiGrader] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [selectedAttemptForDetails, setSelectedAttemptForDetails] = useState(null);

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

  // حالات مراجعة إجابات الطالب بالذكاء الاصطناعي واعتماد درجات المعلم
  const [aiReviewLoading, setAiReviewLoading] = useState({});
  const [aiReviewResults, setAiReviewResults] = useState({});
  const [gradingDegreeMap, setGradingDegreeMap] = useState({});
  const [savingGradeId, setSavingGradeId] = useState(null);
  const [distributingBonusId, setDistributingBonusId] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const handleAiReviewQuestion = async (q, ans, studentName) => {
    let qDetails = null;
    try {
      if (q.text && q.text.startsWith('{')) {
        qDetails = JSON.parse(q.text);
      }
    } catch(e) {}

    const qText = qDetails?.question || q.text || `السؤال ${q.questionIndex}`;
    const modelAns = qDetails?.steps || q.explanation || q.correctAnswer || '';
    const studentAns = ans?.answerGiven || '';

    setAiReviewLoading(prev => ({ ...prev, [q.id]: true }));
    try {
      const res = await examsAPI.aiGradeEssay({
        questionText: qText,
        modelAnswer: modelAns,
        studentAnswer: studentAns,
        maxDegree: q.degree,
        subject: exam.groups?.[0]?.group?.subject || 'عام',
        studentName: studentName || 'طالب'
      });
      if (res.data.success && res.data.grading) {
        setAiReviewResults(prev => ({ ...prev, [q.id]: res.data.grading }));
        if (ans?.id && res.data.grading.score !== undefined) {
          setGradingDegreeMap(prev => ({ ...prev, [ans.id]: res.data.grading.score }));
        }
      }
    } catch (err) {
      console.error(err);
      alert('تعذر مراجعة الإجابة بالذكاء الاصطناعي حالياً');
    } finally {
      setAiReviewLoading(prev => ({ ...prev, [q.id]: false }));
    }
  };

  const handleUpdateGrade = async (attemptId, answerId, maxDegree) => {
    try {
      setSavingGradeId(answerId);
      const degree = gradingDegreeMap[answerId] !== undefined ? gradingDegreeMap[answerId] : 0;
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
      alert('تم اعتماد وتحديث درجة السؤال ومجموع الطالب بنجاح! 🎓');
    } catch (err) {
      alert(err.response?.data?.error || 'فشل تحديث الدرجة');
    } finally {
      setSavingGradeId(null);
    }
  };

  const handleBonusDegree = async (questionId, qIndex) => {
    if (!window.confirm(`هل أنت متأكد من منح درجة السؤال رقم (${qIndex}) كاملة لجميع الطلاب الذين خاضوا هذا الامتحان وإعادة احتساب الدرجات تلقائياً؟`)) return;
    try {
      setDistributingBonusId(questionId);
      const res = await examsAPI.distributeBonusDegree(exam.id, questionId);
      alert(res.data.message || 'تم منح الدرجة بنجاح!');
      await loadExamDetails();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل منح الدرجة');
    } finally {
      setDistributingBonusId(null);
    }
  };

  const handleResolveTriage = async (item, newDegree, status = 'APPROVED') => {
    try {
      setSavingGradeId(item.answerId);
      await examsAPI.updateAnswerGrade(item.attemptId, item.answerId, {
        degreeEarned: Number(newDegree),
        isCorrect: Number(newDegree) >= (item.maxDegree * 0.5),
        appealStatus: status,
        teacherFeedback: status === 'APPROVED' ? 'تم اعتماد الدرجة المستحقة من قِبل المعلم ✓' : 'تم تأكيد التقييم الأصلي.'
      });
      alert('تم اتخاذ القرار واعتماد الدرجة بنجاح! 🎓');
      await loadExamDetails();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل اعتماد القرار');
    } finally {
      setSavingGradeId(null);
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
      alert('فشل تحميل تفاصيل الامتحان');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-4">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-bold text-slate-600">جاري تحليل النتائج والتقارير...</p>
      </div>
    );
  }

  if (!data || !data.exam) return null;

  const { exam, analytics, models, triageQueue = [], examAnomalies = [] } = data;
  const attempts = exam.attempts || [];
  const generalCode = exam.accessCodes?.[0]?.code || 'EXAM-CODE';

  const copyCode = () => {
    navigator.clipboard.writeText(generalCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const startCamera = async () => {
    try {
      setCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn('Camera access denied or unavailable, fallback active:', err);
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleOpenScanner = () => {
    setScanSuccess(null);
    setShowScannerModal(true);
    startCamera();
  };

  const handleCloseScanner = () => {
    stopCamera();
    setShowScannerModal(false);
  };

  const handleExecuteScan = async () => {
    setScanSubmitting(true);
    try {
      // التقاط فريم حقيقي من كاميرا البابل شيت
      let imageBase64 = null;
      if (uploadedSheetBase64) {
        imageBase64 = uploadedSheetBase64;
      } else if (videoRef.current && videoRef.current.videoWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth || 1280;
        canvas.height = videoRef.current.videoHeight || 720;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        imageBase64 = canvas.toDataURL('image/jpeg', 0.88);
      }

      if (!imageBase64 && !scannedName.trim()) {
        alert('يرجى توجيه الكاميرا نحو ورقة البابل شيت، أو اختيار صورة الورقة من جهازك');
        setScanSubmitting(false);
        return;
      }

      const res = await examsAPI.omrScanSubmit(exam.id, {
        studentName: scannedName.trim(),
        parentPhone: scannedParentPhone.trim(),
        modelCode: scanModel,
        imageBase64
      });

      setScanSuccess(res.data.attempt);
      setScanBreakdown(res.data.answersBreakdown || []);
      setScannedName('');
      setScannedParentPhone('');
      setUploadedSheetBase64(null);
      await loadExamDetails();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل مسح ورقة البابل شيت');
    } finally {
      setScanSubmitting(false);
    }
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
      exam.questions?.length || 0
    );
    window.open(link, '_blank');
  };

  return (
    <div className="space-y-4 sm:space-y-6 text-right pb-16">
      
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs p-3.5 sm:p-6 space-y-3.5 sm:space-y-5">
        
        {/* Breadcrumb + Title + Meta + Fast Access Code */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 sm:space-y-2">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-slate-500 hover:text-[#02936C] bg-slate-50 hover:bg-emerald-50/60 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border border-slate-200/70 transition"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة لقائمة الامتحانات</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
              <h1 className="text-base sm:text-2xl font-black text-[#03243F] tracking-tight">{exam.title}</h1>
              <span className={`text-[10px] sm:text-[11px] font-black px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full border ${
                exam.type === 'ANSWER_SHEET' 
                  ? 'bg-blue-50 text-blue-700 border-blue-200' 
                  : 'bg-emerald-50 text-[#02936C] border-emerald-200'
              }`}>
                {exam.type === 'ANSWER_SHEET' ? 'ورقة إجابة (بابل شيت)' : 'أسئلة تفصيلية ومقالية'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-bold text-slate-400">
              <span className="flex items-center gap-1 text-slate-600">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {exam.durationMins} دقيقة
              </span>
              <span>•</span>
              <span className="text-slate-600">الدرجة الكلية: <strong className="text-slate-900">{exam.totalDegree}</strong></span>
              <span>•</span>
              <span className="text-slate-600">{exam.questions?.length || 0} أسئلة</span>
              {exam.groups?.[0]?.group?.name && (
                <>
                  <span>•</span>
                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px]">
                    {exam.groups[0].group.name}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* كود الامتحان السريع مع زر النسخ والمشاركة */}
          <div className="flex items-center gap-2.5 sm:gap-3 bg-gradient-to-r from-emerald-50/80 to-teal-50/50 border border-emerald-200/80 p-2 sm:p-3 rounded-xl sm:rounded-2xl self-start lg:self-center shadow-2xs">
            <div className="text-right">
              <span className="block text-[9.5px] sm:text-[10px] font-bold text-slate-400">كود الدخول المباشر:</span>
              <span className="font-mono font-black text-[#02936C] text-sm sm:text-base tracking-widest">{generalCode}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={copyCode}
                className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white hover:bg-emerald-100/60 text-slate-600 hover:text-[#02936C] border border-emerald-200/70 transition shadow-2xs"
                title="نسخ كود الامتحان"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              </button>
              <button
                onClick={handleShareGroupWhatsApp}
                className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-[#02936C] hover:bg-[#027d5c] text-white transition shadow-2xs"
                title="مشاركة الكود عبر واتساب"
              >
                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Action Toolbar: Divided cleanly into Primary Actions & Utility Tools */}
        <div className="space-y-2.5 sm:space-y-3 pt-2 border-t border-slate-100">
          
          {/* Tier 1: Primary Superpower Actions (OMR Scanner + AI Essay Grader) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            
            {/* ماسح الكاميرا OMR */}
            <button
              onClick={handleOpenScanner}
              className="flex items-center justify-between p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#02936C] to-[#027d5c] hover:opacity-95 text-white shadow-md shadow-[#02936C]/20 transition-all hover:scale-[1.01] text-right group"
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-200 group-hover:scale-110 transition" />
                </div>
                <div>
                  <p className="font-black text-xs sm:text-sm">ماسح البابل شيت بالكاميرا (OMR)</p>
                  <p className="text-[10px] sm:text-[11px] text-emerald-100/90 font-medium">تصحيح فوري فائق السرعة خلال 0.5 ثانية للورقة</p>
                </div>
              </div>
              <span className="text-[10px] sm:text-[11px] font-black bg-white/20 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl shrink-0">
                تشغيل ⚡
              </span>
            </button>

            {/* مصحح مقالي بالـ AI */}
            <button
              onClick={() => setShowAiGrader(true)}
              className="flex items-center justify-between p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#03243F] to-[#063b65] hover:opacity-95 text-white shadow-md shadow-slate-900/10 transition-all hover:scale-[1.01] text-right group"
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 group-hover:scale-110 transition" />
                </div>
                <div>
                  <p className="font-black text-xs sm:text-sm">مصحح المقالي بالذكاء الاصطناعي</p>
                  <p className="text-[10px] sm:text-[11px] text-slate-300 font-medium">قراءة خط اليد وتقدير خطوات المسائل تلقائياً</p>
                </div>
              </div>
              <span className="text-[10px] sm:text-[11px] font-black bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl shrink-0">
                Gemini Vision ✍️
              </span>
            </button>

          </div>

          {/* Tier 2: Utility Tools (Print A4, Models A/B/C/D, Export Excel, WhatsApp Share) */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1">
            
            {/* طباعة بابل شيت ورقي A4 */}
            <button
              onClick={() => setShowPrintModal(true)}
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold transition border border-slate-200/70"
            >
              <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600" />
              <span>طباعة بابل شيت A4</span>
            </button>

            {/* النماذج الأربعة أ ب ج د */}
            <button
              onClick={() => setShowModels(!showModels)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition border ${
                showModels
                  ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              <span>النماذج (أ، ب، ج، د)</span>
            </button>

            {/* تصدير Excel */}
            <a
              href={examsAPI.exportExcelUrl(exam.id)}
              download
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 px-3.5 py-2 rounded-xl text-xs font-bold transition border border-slate-200/70"
            >
              <Download className="w-4 h-4 text-[#02936C]" />
              <span>تصدير Excel</span>
            </a>

            {/* تكرار الامتحان */}
            <button
              onClick={() => setShowDuplicateModal(true)}
              className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-3.5 py-2 rounded-xl text-xs font-bold transition"
              title="نسخ الامتحان وإسناده لمجموعات بمواعيد جديدة"
            >
              <Copy className="w-4 h-4 text-indigo-600" />
              <span>تكرار الامتحان</span>
            </button>

            {/* نشر في واتساب */}
            <button
              onClick={handleShareGroupWhatsApp}
              className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#02936C] border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold transition"
            >
              <Share2 className="w-4 h-4" />
              <span>نشر بالواتساب</span>
            </button>

          </div>

        </div>

      </div>

      {/* قسم النماذج الأربعة (أ، ب، ج، د) ومفاتيح الحل التلقائية */}
      {showModels && data.models && (
        <div className="bg-purple-50/70 border border-purple-200 rounded-3xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold">
                <Shuffle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-purple-950">مفاتيح النماذج الأربعة المولدة تلقائياً (منع الغش في السنتر)</h3>
                <p className="text-xs text-purple-700">ترتيب متبدل للأسئلة لكل نموذج لتوزيعها على الطلاب المتجاورين</p>
              </div>
            </div>
            <button
              onClick={() => setShowModels(false)}
              className="text-xs font-bold text-purple-600 hover:text-purple-800"
            >
              إغلاق ✕
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {['modelA', 'modelB', 'modelC', 'modelD'].map((mKey) => {
              const m = data.models[mKey];
              if (!m) return null;
              const isCopied = copiedModel === m.label;

              return (
                <div key={mKey} className="bg-white p-4 rounded-2xl border border-purple-200 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-purple-900">{m.label}</span>
                    <button
                      onClick={() => copyModelKey(m.key, m.label)}
                      className="text-xs bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 px-2 py-1 rounded-lg font-bold flex items-center gap-1 transition"
                    >
                      {isCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{isCopied ? 'تم النسخ!' : 'نسخ المفتاح'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">مفتاح الحل الكامل:</label>
                    <div className="p-2.5 bg-slate-50 rounded-xl font-mono text-xs font-bold text-slate-800 leading-relaxed border border-slate-200/80 break-words select-all">
                      {m.key || 'لا توجد إجابات'}
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500">
                    عدد الأسئلة: {m.items?.length || 0} سؤال
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Analytics KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
        
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-600">إجمالي الطلاب</span>
            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">{analytics.totalAttempts}</p>
          <span className="text-[9.5px] sm:text-[11px] text-slate-400">طالب سلّموا الامتحان</span>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-600">متوسط الدرجات</span>
            <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">
            {analytics.avgScore} <span className="text-[10px] sm:text-xs text-slate-400 font-normal">/ {exam.totalDegree}</span>
          </p>
          <span className="text-[9.5px] sm:text-[11px] text-emerald-600 font-medium">مستوى الدفعة العام</span>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-600">أعلى درجة</span>
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">{analytics.maxScore}</p>
          <span className="text-[9.5px] sm:text-[11px] text-slate-400">أقل درجة: {analytics.minScore}</span>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-600">نسبة النجاح</span>
            <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-teal-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">{analytics.passRate}%</p>
          <span className="text-[9.5px] sm:text-[11px] text-slate-400">نسبة الطلاب فوق النصف</span>
        </div>

      </div>

      {/* 1. كاشف الخلل الإحصائي في الأسئلة (Statistical Exam Anomaly Detection) */}
      {examAnomalies && examAnomalies.length > 0 && (
        <div className="bg-gradient-to-r from-rose-50 via-amber-50 to-rose-50 border-2 border-rose-300/80 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <ShieldAlert className="w-5 h-5 text-rose-100" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-rose-950 flex items-center gap-2">
                  <span>🚨 تنبيه خلل إحصائي في الامتحان (Statistical Anomaly)</span>
                  <span className="bg-rose-200 text-rose-900 text-[10px] font-black px-2 py-0.5 rounded-full">
                    {examAnomalies.length} {examAnomalies.length === 1 ? 'سؤال حرج' : 'أسئلة حرجة'}
                  </span>
                </h3>
                <p className="text-xs text-rose-800/90 font-medium">
                  اكتشف نظام الرقابة الذكي أن الأسئلة التالية تجاوزت نسبة الخطأ فيها 70%، مما يشير لاحتمال وجود لبس في الصياغة أو صعوبة غير متوقعة.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {examAnomalies.map((anom) => (
              <div key={anom.questionId} className="bg-white p-4 rounded-2xl border border-rose-200/90 shadow-xs flex flex-col justify-between space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-slate-800 block">
                      السؤال رقم ({anom.questionIndex}) — درجة السؤال: {anom.degree}
                    </span>
                    <span className="text-[11px] text-rose-700 font-bold">
                      نسبة الخطأ: {anom.wrongRate}% ({anom.wrongCount} من إجمالي {anom.totalAttempts} طلاب أخطأوا)
                    </span>
                  </div>
                  <span className="bg-rose-100 text-rose-800 text-[10px] font-black px-2 py-1 rounded-lg">
                    صعوبة حرجة ⚠️
                  </span>
                </div>

                {anom.explanation && (
                  <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-xl border border-slate-150 line-clamp-2">
                    💡 <strong>توضيح الإجابة:</strong> {anom.explanation}
                  </p>
                )}

                <button
                  onClick={() => handleBonusDegree(anom.questionId, anom.questionIndex)}
                  disabled={distributingBonusId === anom.questionId}
                  className="w-full bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-95 text-white py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition disabled:opacity-50"
                >
                  <Gift className="w-4 h-4 text-amber-200" />
                  <span>
                    {distributingBonusId === anom.questionId 
                      ? 'جاري توزيع الدرجة لجميع الطلاب...' 
                      : `منح درجة السؤال (${anom.degree} درجات) كبونص لجميع الطلاب 🎁`}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. طابور الحالات الحرجة وتظلمات الطلاب (AI Triage & Student Appeals Queue) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#03243F] text-white flex items-center justify-center font-black">
              <ShieldAlert className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <span>طابور المراجعة الذكية وتظلمات الطلاب (AI Triage Queue)</span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  triageQueue.length > 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {triageQueue.length} {triageQueue.length === 1 ? 'حالة معلقة' : 'حالات معلقة'}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">
                الحالات الاستثنائية التي رصد فيها الذكاء الاصطناعي اشتباهاً في الإجابة أو تقدّم فيها الطالب بطلب تظلم
              </p>
            </div>
          </div>
        </div>

        {triageQueue.length === 0 ? (
          <div className="p-6 text-center text-slate-500 space-y-1">
            <p className="text-xs sm:text-sm font-bold text-emerald-700 flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>جميع الإجابات مستقرة ومعتمدة بنسبة 100% ولا توجد أي حالات حرجة أو تظلمات معلقة.</span>
            </p>
            <p className="text-[11px] text-slate-400">
              الذكاء الاصطناعي يقوم بالتصحيح الروتيني بدقة، وأي تظلم يرسله طالب يظهر هنا فوراً لتحسمه بنقرة واحدة.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {triageQueue.map((item) => (
              <div key={item.answerId} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/50 transition">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-xs sm:text-sm text-[#03243F]">
                      طالب: {item.studentName}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-bold">
                      سؤال ({item.questionIndex}) • {item.questionType === 'ESSAY' ? 'مقالي' : 'أكمل الفراغ'}
                    </span>
                    {item.appealStatus === 'PENDING' && (
                      <span className="text-[10px] bg-amber-500 text-white font-black px-2 py-0.5 rounded-full shadow-2xs">
                        📩 تظلم من الطالب
                      </span>
                    )}
                    {item.reviewReason && (
                      <span className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md font-medium">
                        {item.reviewReason}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <span>الدرجة الحالية:</span>
                    <span className="font-black text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                      {item.degreeEarned} / {item.maxDegree}
                    </span>
                  </div>
                </div>

                {/* مقارنة الإجابة والنموذج */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                    <span className="block text-[10px] font-bold text-slate-400 mb-0.5">إجابة الطالب:</span>
                    <p className="font-bold text-slate-800 break-words">{item.studentAnswer || '(فارغ)'}</p>
                  </div>
                  <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-200/80">
                    <span className="block text-[10px] font-bold text-emerald-700 mb-0.5">نموذج الإجابة المعتمد:</span>
                    <p className="font-bold text-emerald-950 break-words">{item.correctAnswer || item.explanation || '(غير محدد)'}</p>
                  </div>
                </div>

                {/* ملاحظة تظلم الطالب إن وجدت */}
                {item.appealNote && (
                  <div className="bg-amber-50/80 border border-amber-200 p-2.5 rounded-xl text-xs text-amber-950">
                    💬 <strong>ملاحظة الطالب في التظلم:</strong> "{item.appealNote}"
                  </div>
                )}

                {/* أزرار الحسم السريع للمعلم */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-bold text-slate-400">قرار المعلم:</span>
                  
                  <button
                    onClick={() => handleResolveTriage(item, item.maxDegree, 'APPROVED')}
                    disabled={savingGradeId === item.answerId}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black px-3 py-1.5 rounded-xl transition flex items-center gap-1 shadow-2xs disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>اعتماد الدرجة كاملة ({item.maxDegree})</span>
                  </button>

                  {item.maxDegree > 1 && (
                    <button
                      onClick={() => handleResolveTriage(item, Math.max(1, Math.round(item.maxDegree / 2)), 'APPROVED')}
                      disabled={savingGradeId === item.answerId}
                      className="bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-black px-3 py-1.5 rounded-xl transition flex items-center gap-1 shadow-2xs disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>اعتماد نصف الدرجة ({Math.max(1, Math.round(item.maxDegree / 2))})</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleResolveTriage(item, item.degreeEarned, 'REJECTED')}
                    disabled={savingGradeId === item.answerId}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold px-3 py-1.5 rounded-xl transition flex items-center gap-1 border border-slate-200 disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>تثبيت التقييم الأصلي (رفض التظلم)</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ميزة ذكية: أكثر الأسئلة التي أخطأ فيها الطلاب */}
      {analytics.hardestQuestions && analytics.hardestQuestions.length > 0 && (
        <div className="bg-amber-50/50 border border-amber-200/80 rounded-3xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <h3 className="text-sm font-bold text-amber-900">
              أكثر الأسئلة التي أخطأ فيها الطلاب (توجيه تربوي لإعادة الشرح):
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            {analytics.hardestQuestions.map(q => (
              <div key={q.id} className="bg-white p-3.5 rounded-2xl border border-amber-200 text-center shadow-xs">
                <p className="text-xs font-bold text-slate-700">السؤال رقم ({q.index})</p>
                <p className="text-lg font-extrabold text-red-600 mt-1">{q.wrongRate}% خطأ</p>
                <div className="mt-1 flex items-center justify-center gap-2 text-[11px] text-slate-500">
                  <span>الإجابة الصح:</span>
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold inline-flex items-center justify-center">
                    {q.correctAnswer}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* جدول نتائج الطلاب مع مكافحة الغش وإرسال واتساب */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            كشف درجات الطلاب وترتيبهم ({attempts.length} طالب)
          </h2>
          <span className="text-xs text-slate-400">مرتبين حسب أعلى درجة</span>
        </div>

        {attempts.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <p className="text-sm font-medium">لم يقم أي طالب بتسليم الامتحان حتى الآن.</p>
            <p className="text-xs mt-1">شارك الكود أو الرابط في جروب الواتساب لتبدأ النتائج بالظهور هنا فوراً.</p>
          </div>
        ) : (
          <>
            {/* عرض كروت النتائج المخصص لشاشات الموبايل (Mobile Cards View) */}
            <div className="sm:hidden divide-y divide-slate-100">
              {attempts.map((att, idx) => {
                const percentage = exam.totalDegree > 0 ? Math.round((att.score / exam.totalDegree) * 100) : 0;
                const waLink = createParentResultWhatsAppLink(
                  att.parentPhone,
                  att.studentName,
                  exam.title,
                  att.score,
                  exam.totalDegree,
                  att.tabSwitchCount,
                  att.id
                );

                return (
                  <div key={att.id} className="p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[10.5px] bg-slate-100 px-1.5 py-0.5 rounded-lg text-slate-800">
                          {idx === 0 ? '🥇 الأول' : idx === 1 ? '🥈 الثاني' : idx === 2 ? '🥉 الثالث' : `#${idx + 1}`}
                        </span>
                        <div>
                          <p className="font-black text-xs text-slate-900">{att.studentName}</p>
                          {att.parentPhone && <p className="text-[9.5px] text-slate-400 font-mono">{att.parentPhone}</p>}
                        </div>
                      </div>

                      <div className="text-left">
                        <span className="font-black text-sm text-[#02936C]">{att.score}</span>
                        <span className="text-[10px] text-slate-400"> / {exam.totalDegree}</span>
                        <span className={`mr-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${
                          percentage >= 85
                            ? 'bg-emerald-100 text-emerald-800'
                            : percentage >= 50
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {percentage}%
                        </span>
                      </div>
                    </div>

                    {att.tabSwitchCount > 0 ? (
                      <div className="text-[9.5px] bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-lg font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3 h-3 text-red-500 shrink-0" />
                        <span>رُصدت مغادرة التاب {att.tabSwitchCount} مرات أثناء الامتحان</span>
                      </div>
                    ) : (
                      <div className="text-[9.5px] text-emerald-700 font-bold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-emerald-500" />
                        <span>ملتزم تماماً (لم يخرج من الامتحان)</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedAttemptForDetails(att)}
                        className="flex-1 text-center py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-[11px] transition"
                      >
                        الإجابات التفصيلية 📑
                      </button>
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-[#02936C] hover:bg-[#027d5c] text-white rounded-xl font-bold text-[11px] transition shadow-2xs"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>تقرير واتساب</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* عرض جدول النتائج لسطح المكتب (Desktop Table View) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">الترتيب</th>
                    <th className="p-4">اسم الطالب</th>
                    <th className="p-4">الدرجة</th>
                    <th className="p-4">النسبة</th>
                    <th className="p-4">مكافحة الغش (مغادرة التاب)</th>
                    <th className="p-4">وقت التسليم</th>
                    <th className="p-4 text-center">الإجابات التفصيلية</th>
                    <th className="p-4 text-center">ولي الأمر (واتساب)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {attempts.map((att, idx) => {
                    const percentage = exam.totalDegree > 0 ? Math.round((att.score / exam.totalDegree) * 100) : 0;
                    const waLink = createParentResultWhatsAppLink(
                      att.parentPhone,
                      att.studentName,
                      exam.title,
                      att.score,
                      exam.totalDegree,
                      att.tabSwitchCount,
                      att.id
                    );

                    return (
                      <tr key={att.id} className="hover:bg-slate-50/80 transition">
                        
                        {/* الترتيب والميداليات */}
                        <td className="p-4 font-bold text-slate-900">
                          {idx === 0 ? '🥇 الأول' : idx === 1 ? '🥈 الثاني' : idx === 2 ? '🥉 الثالث' : `#${idx + 1}`}
                        </td>

                        {/* اسم الطالب */}
                        <td className="p-4 font-bold text-slate-900">
                          {att.studentName}
                          {att.parentPhone && (
                            <span className="block text-[10px] text-slate-400 font-normal">{att.parentPhone}</span>
                          )}
                        </td>

                        {/* الدرجة */}
                        <td className="p-4">
                          <span className="font-extrabold text-slate-900 text-sm">{att.score}</span>
                          <span className="text-slate-400"> / {exam.totalDegree}</span>
                        </td>

                        {/* النسبة */}
                        <td className="p-4">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            percentage >= 85
                              ? 'bg-emerald-100 text-emerald-800'
                              : percentage >= 50
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {percentage}%
                          </span>
                        </td>

                        {/* مؤشر الغش (عدد مرات مغادرة التاب) */}
                        <td className="p-4">
                          {att.tabSwitchCount > 0 ? (
                            <span className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-lg text-[10px] font-bold">
                              <AlertTriangle className="w-3 h-3 text-red-500" />
                              خرج {att.tabSwitchCount} مرات من الامتحان
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-[10px] font-semibold">
                              <CheckCircle className="w-3 h-3 text-emerald-500" />
                              ملتزم تماماً (لم يخرج)
                            </span>
                          )}
                        </td>

                        {/* وقت التسليم */}
                        <td className="p-4 text-slate-400 text-[11px]">
                          {att.submittedAt ? new Date(att.submittedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '-'}
                        </td>

                        {/* زر استعراض الإجابات */}
                        <td className="p-4 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedAttemptForDetails(att)}
                            className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-xl font-bold transition text-[11px]"
                            title="عرض إجابات الطالب وخطوات الحل"
                          >
                            <span>الإجابات 📑</span>
                          </button>
                        </td>

                        {/* زر إرسال واتساب لولي الأمر */}
                        <td className="p-4 text-center">
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl font-bold transition hover:scale-105"
                            title="إرسال تقرير النتيجة لولي الأمر"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                            <span>إرسال واتساب</span>
                          </a>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* نافذة ماسح البابل شيت بالكاميرا (OMR Camera Scanner) */}
      {showScannerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl max-h-[95vh] overflow-y-auto text-right">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-600 to-brand-600 text-white flex items-center justify-center shadow-md">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">ماسح البابل شيت الذكي (OMR)</h3>
                  <p className="text-[10px] text-slate-400">وجه الكاميرا نحو ورقة إجابة الطالب للتصحيح الفوري</p>
                </div>
              </div>
              <button
                onClick={handleCloseScanner}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-bold transition"
              >
                ✕
              </button>
            </div>

            {/* نافذة الكاميرا وإطار التوجيه أو معاينة الصورة المرفوعة */}
            <div className="relative w-full h-56 bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center border-2 border-dashed border-teal-500/50">
              {uploadedSheetBase64 ? (
                <img
                  src={uploadedSheetBase64}
                  alt="ورقة البابل شيت"
                  className="w-full h-full object-contain bg-slate-950"
                />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              )}

              {/* إطار التوجيه البصري (OMR Optical Guide Reticle) */}
              <div className="absolute inset-4 border-2 border-teal-400/80 rounded-xl pointer-events-none flex flex-col justify-between p-2">
                <div className="flex justify-between items-center text-[10px] font-mono text-teal-300 font-bold bg-slate-950/60 px-2 py-0.5 rounded">
                  <span>OMR ALIGN: {uploadedSheetBase64 ? 'PHOTO' : 'LIVE'}</span>
                  <span>نموذج: {scanModel}</span>
                </div>
                {!uploadedSheetBase64 && (
                  <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-teal-400 to-transparent animate-pulse"></div>
                )}
                <div className="text-center text-[10px] text-teal-200 bg-slate-950/60 py-0.5 rounded font-bold">
                  {uploadedSheetBase64 ? 'تم تحميل صورة الورقة بنجاح' : 'وجه الكاميرا نحو دوائر التظليل بدقة'}
                </div>
              </div>
            </div>

            {/* خيار رفع صورة من الأستوديو أو التبديل للكاميرا */}
            <div className="flex items-center justify-between text-xs">
              {uploadedSheetBase64 ? (
                <button
                  type="button"
                  onClick={() => setUploadedSheetBase64(null)}
                  className="text-[11px] font-bold text-slate-600 hover:text-slate-900 underline"
                >
                  ← العودة لبث الكاميرا المباشر
                </button>
              ) : (
                <label className="text-[11px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition">
                  <Printer className="w-3.5 h-3.5" />
                  <span>📁 أو اختر صورة ورقة البابل شيت من جهازك</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const reader = new FileReader();
                        reader.onload = () => setUploadedSheetBase64(reader.result);
                        reader.readAsDataURL(f);
                      }
                    }}
                  />
                </label>
              )}
              <span className="text-[10px] text-slate-400">يدعم كاميرات الموبايل والصور عالية الدقة</span>
            </div>

            {/* إشعار النجاح الفوري عند الرصد */}
            {scanSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3 text-xs animate-in zoom-in-95">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="font-bold text-emerald-950">تم رصد ورقة: {scanSuccess.studentName}</p>
                      <p className="text-emerald-700 font-bold">
                        الدرجة: {scanSuccess.score} من {scanSuccess.totalDegree} ({scanSuccess.percentage}%)
                      </p>
                    </div>
                  </div>
                  <span className="text-xs bg-emerald-600 text-white font-black px-2.5 py-1 rounded-xl shadow-2xs">
                    رُصدت بنجاح ✓
                  </span>
                </div>

                {/* شبكة التظليلات المقروءة بصرياً */}
                {scanBreakdown.length > 0 && (
                  <div className="p-2.5 bg-white/90 border border-emerald-200 rounded-xl space-y-1.5">
                    <p className="text-[11px] font-black text-slate-700">التظليلات المقروءة بصرياً (OMR):</p>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 text-[10px]">
                      {scanBreakdown.map((b) => (
                        <span
                          key={b.questionIndex}
                          className={`p-1 rounded-lg border text-center font-bold ${
                            b.isCorrect
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          ({b.questionIndex}) {b.studentAnswer || '—'} {b.isCorrect ? '✓' : `✗ (${b.correctAnswer})`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* أزرار الإجراء السريع */}
                <div className="flex items-center gap-2 pt-1">
                  {scanSuccess.parentPhone && (
                    <a
                      href={createParentResultWhatsAppLink(
                        scanSuccess.parentPhone,
                        scanSuccess.studentName,
                        exam.title,
                        scanSuccess.score,
                        exam.totalDegree,
                        0,
                        scanSuccess.id
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs transition shadow-2xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>إرسال تقرير واتساب</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setScanSuccess(null);
                      setScanBreakdown([]);
                    }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2 px-3 rounded-xl text-xs transition flex items-center justify-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>مسح الورقة التالية 📸</span>
                  </button>
                </div>
              </div>
            )}

            {/* بيانات الطالب ونموذج الورقة */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم الطالب *</label>
                <input
                  type="text"
                  placeholder="مثال: أحمد محمود علي"
                  value={scannedName}
                  onChange={(e) => setScannedName(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
                  required
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم ولي الأمر (لواتساب)</label>
                <input
                  type="tel"
                  placeholder="010XXXXXXXX"
                  value={scannedParentPhone}
                  onChange={(e) => setScannedParentPhone(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">نموذج الورقة الممسوحة</label>
                <div className="grid grid-cols-4 gap-2">
                  {['A', 'B', 'C', 'D'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setScanModel(m)}
                      className={`p-2 rounded-xl font-bold text-xs border transition ${
                        scanModel === m
                          ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      نموذج ({m === 'A' ? 'أ' : m === 'B' ? 'ب' : m === 'C' ? 'ج' : 'د'})
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleExecuteScan}
              disabled={scanSubmitting}
              className="w-full bg-gradient-to-r from-teal-600 to-brand-600 hover:from-teal-700 hover:to-brand-700 text-white py-3 rounded-2xl text-xs font-bold shadow-lg shadow-teal-500/20 flex items-center justify-center gap-2 transition hover:scale-[1.01]"
            >
              <Camera className="w-4 h-4" />
              <span>{scanSubmitting ? 'جاري قراءة الدوائر والتصحيح...' : '⚡ التقاط الورقة وتصحيحها فوراً'}</span>
            </button>
          </div>
        </div>
      )}

      {/* نافذة طباعة ورقة البابل شيت الرسمية A4 */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto text-right">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">ورقة إجابة البابل شيت الرسمية (A4 Sheet)</h3>
                <p className="text-xs text-slate-400">جاهزة للطباعة والتوزيع على طلاب السنتر في الامتحانات الشهرية</p>
              </div>
              <button
                onClick={() => setShowPrintModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {/* قالب الورقة المطبوعة A4 بتنسيق كَنترول الرسمي */}
            <div className="border-2 border-slate-900 p-6 rounded-2xl bg-white space-y-4 font-cairo">
              {/* Header */}
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                <div className="text-right">
                  <h4 className="font-black text-lg text-slate-900">منظومة كَنترول | KONTROL</h4>
                  <p className="text-xs text-slate-600">ورقة إجابة وتصحيح إلكتروني (بابل شيت)</p>
                </div>
                <div className="text-left font-mono text-xs border border-slate-300 p-2 rounded-lg">
                  <p className="font-bold">EXAM: {generalCode}</p>
                  <p className="text-[10px] text-slate-500">A4 OMR SHEET</p>
                </div>
              </div>

              {/* بيانات الطالب */}
              <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="block text-slate-400 font-bold mb-1">اسم الطالب:</span>
                  <div className="border-b border-dotted border-slate-400 h-5"></div>
                </div>
                <div>
                  <span className="block text-slate-400 font-bold mb-1">المجموعة / السنتر:</span>
                  <div className="border-b border-dotted border-slate-400 h-5"></div>
                </div>
                <div>
                  <span className="block text-slate-400 font-bold mb-1">رقم الجلوس:</span>
                  <div className="border-b border-dotted border-slate-400 h-5"></div>
                </div>
              </div>

              {/* مصفوفة دوائر التظليل (أ ب ج د) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
                {Array.from({ length: Math.min(40, exam.questions?.length || 20) }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between p-1.5 border border-slate-200 rounded-lg bg-slate-50/50">
                    <span className="font-bold text-slate-700 text-xs w-5">({i + 1})</span>
                    <div className="flex items-center gap-1.5">
                      {['أ', 'ب', 'ج', 'د'].map((opt) => (
                        <div key={opt} className="w-5 h-5 rounded-full border border-slate-400 flex items-center justify-center font-bold text-[10px] text-slate-600">
                          {opt}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* باركود توجيه وملاحظة */}
              <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-[11px] text-slate-500">
                <span>تعليمات: ظلل الدائرة بالكامل بالقلم الجاف أو الرصاص بدون شطب.</span>
                <span className="font-mono font-bold tracking-widest bg-slate-100 px-2 py-0.5 rounded">||| | |||| | |||</span>
              </div>
            </div>

            {/* أزرار الإجراء */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => window.print()}
                className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-2xl text-xs font-bold shadow-md flex items-center justify-center gap-2 transition"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة ورقة البابل شيت الآن (Print)</span>
              </button>
              <button
                onClick={() => setShowPrintModal(false)}
                className="px-5 py-3 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                إغلاق
              </button>
            </div>

          </div>
        </div>
      )}

      {/* نافذة تفاصيل إجابات الطالب للأسئلة وخطوات الحل */}
      {selectedAttemptForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto text-right">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  كشف إجابات الطالب: {selectedAttemptForDetails.studentName}
                </h3>
                <p className="text-xs text-slate-400">
                  الدرجة: <strong className="text-[#02936C]">{selectedAttemptForDetails.score}</strong> من {exam.totalDegree} • مرات مغادرة الشاشة: {selectedAttemptForDetails.tabSwitchCount}
                </p>
              </div>
              <button
                onClick={() => setSelectedAttemptForDetails(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              {exam.questions.map((q) => {
                const ans = selectedAttemptForDetails.answers?.find(a => a.questionId === q.id);
                let qDetails = null;
                try {
                  if (q.text && q.text.startsWith('{')) {
                    qDetails = JSON.parse(q.text);
                  }
                } catch(e) {}

                const qType = qDetails?.type || 'MCQ';
                const isEssay = qType === 'ESSAY';
                const isFill = qType === 'FILL_BLANK';
                const isCorrect = ans ? ans.isCorrect : false;

                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-2xl border transition space-y-2 ${
                      isCorrect ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-xl bg-[#03243F] text-white text-xs font-black inline-flex items-center justify-center">
                          #{q.questionIndex}
                        </span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          qType === 'MCQ' ? 'bg-emerald-100 text-[#02936C]' : isFill ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                        }`}>
                          {qType === 'MCQ' ? 'اختياري' : isFill ? 'أكمل' : 'مسألة خطوات / مقالي'}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          {qDetails?.question || q.text || `السؤال ${q.questionIndex}`}
                        </span>
                      </div>
                      <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                        isCorrect ? 'bg-emerald-100 text-[#02936C]' : 'bg-red-100 text-red-700'
                      }`}>
                        {ans ? (isCorrect ? `+${ans.degreeEarned} درجة` : '0 درجة') : 'لم يجب'}
                      </span>
                    </div>

                    {/* رسمة السؤال التوضيحية إن وجدت */}
                    {qDetails && (qDetails.imageUrl || qDetails.diagramUrl) && (
                      <div className="my-1.5 p-1 bg-white rounded-xl border border-slate-200 inline-block max-w-xs shadow-2xs mr-9">
                        <img
                          src={
                            (qDetails.imageUrl || qDetails.diagramUrl).startsWith('http') || (qDetails.imageUrl || qDetails.diagramUrl).startsWith('data:')
                              ? (qDetails.imageUrl || qDetails.diagramUrl)
                              : `${BACKEND_URL}${qDetails.imageUrl || qDetails.diagramUrl}`
                          }
                          alt="الشكل التوضيحي للسؤال"
                          className="max-h-36 w-auto rounded-lg object-contain mx-auto"
                        />
                      </div>
                    )}

                    <div className="text-xs space-y-1 pr-9">
                      <div>
                        <span className="font-bold text-slate-500">إجابة الطالب: </span>
                        <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {ans?.answerGiven || 'فارغ'}
                        </span>
                      </div>

                      {/* صورة ورقة حل الطالب المرفقة باليد */}
                      {ans?.answerImageUrl && (
                        <div className="my-2 p-2.5 bg-purple-50/60 rounded-xl border border-purple-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1">
                              📷 صورة ورقة حل الطالب الملتقطة بكاميرا الموبايل:
                            </span>
                            <a
                              href={`${BACKEND_URL}${ans.answerImageUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-purple-700 hover:underline font-bold"
                            >
                              عرض بالحجم الكامل ↗
                            </a>
                          </div>
                          <img
                            src={`${BACKEND_URL}${ans.answerImageUrl}`}
                            alt="ورقة حل الطالب"
                            className="max-h-56 w-auto rounded-lg border border-purple-200 object-contain shadow-2xs cursor-pointer bg-white"
                            onClick={() => window.open(`${BACKEND_URL}${ans.answerImageUrl}`, '_blank')}
                          />
                        </div>
                      )}

                      {q.correctAnswer && !isCorrect && (
                        <div>
                          <span className="font-bold text-emerald-800">الإجابة الصحيحة: </span>
                          <span className="font-bold text-emerald-900">{q.correctAnswer}</span>
                        </div>
                      )}

                      {isEssay && (qDetails?.steps || q.explanation) && (
                        <div className="p-2 bg-purple-50 rounded-xl text-[11px] text-purple-900 font-bold border border-purple-200">
                          📐 خطوات الحل النموذجية: {qDetails?.steps || q.explanation}
                        </div>
                      )}

                      {/* تقييم الذكاء الاصطناعي إن وُجد مسبقاً في الداتابيز */}
                      {ans?.aiFeedback && !aiReviewResults[q.id] && (
                        <div className="p-2.5 bg-gradient-to-r from-purple-50 to-indigo-50/50 border border-purple-200 rounded-xl text-xs space-y-1">
                          <span className="font-bold text-purple-950 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                            <span>تقييم الذكاء الاصطناعي المسجل عند التسليم:</span>
                          </span>
                          <p className="text-[11px] text-purple-900 font-medium">{ans.aiFeedback}</p>
                        </div>
                      )}

                      {/* مراجعة وتقييم بالذكاء الاصطناعي لسؤال المقالي أو أكمل */}
                      {(isEssay || isFill) && (ans?.answerGiven || ans?.answerImageUrl) && (
                        <div className="pt-2">
                          {!aiReviewResults[q.id] ? (
                            <button
                              type="button"
                              disabled={aiReviewLoading[q.id]}
                              onClick={() => handleAiReviewQuestion(q, ans, selectedAttemptForDetails.studentName)}
                              className="inline-flex items-center gap-1.5 text-[11px] font-black text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-3 py-1.5 rounded-xl transition shadow-2xs hover:scale-105"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                              <span>{aiReviewLoading[q.id] ? 'جاري تقييم الـ AI...' : 'مراجعة الإجابة بالذكاء الاصطناعي 🤖'}</span>
                            </button>
                          ) : (
                            <div className="p-3.5 bg-gradient-to-r from-purple-50 to-indigo-50/60 border border-purple-200 rounded-2xl space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-black text-purple-950 flex items-center gap-1.5">
                                  <Sparkles className="w-4 h-4 text-purple-600" />
                                  <span>تقييم الذكاء الاصطناعي (Gemini):</span>
                                </span>
                                <span className="font-black text-xs bg-purple-600 text-white px-2.5 py-0.5 rounded-lg shadow-2xs">
                                  الدرجة المقترحة: {aiReviewResults[q.id].score} / {aiReviewResults[q.id].maxDegree} ({aiReviewResults[q.id].percentage}%)
                                </span>
                              </div>
                              <p className="font-bold text-purple-900">{aiReviewResults[q.id].verdict}</p>
                              {aiReviewResults[q.id].strengths?.length > 0 && (
                                <p className="text-[11px] text-emerald-800 font-semibold">
                                  ✓ نقاط القوة: {aiReviewResults[q.id].strengths.join(' • ')}
                                </p>
                              )}
                              {aiReviewResults[q.id].missedPoints?.length > 0 && (
                                <p className="text-[11px] text-red-700 font-semibold">
                                  ✗ النقاط الناقصة: {aiReviewResults[q.id].missedPoints.join(' • ')}
                                </p>
                              )}
                              {aiReviewResults[q.id].constructiveFeedback && (
                                <p className="text-[11px] text-slate-700 bg-white/90 p-2.5 rounded-xl border border-purple-100">
                                  💡 <strong>توجيه للطالب:</strong> {aiReviewResults[q.id].constructiveFeedback}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* اعتماد وتعديل درجة المعلم للمسائل المقالية */}
                      {isEssay && ans && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between flex-wrap gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-700">اعتماد وتعديل درجة السؤال:</span>
                            <input
                              type="number"
                              min="0"
                              max={q.degree}
                              step="0.5"
                              value={gradingDegreeMap[ans.id] !== undefined ? gradingDegreeMap[ans.id] : ans.degreeEarned}
                              onChange={(e) => setGradingDegreeMap(prev => ({ ...prev, [ans.id]: parseFloat(e.target.value) || 0 }))}
                              className="w-16 border border-slate-300 rounded-lg py-1 px-2 text-center text-xs font-black text-slate-900 focus:border-[#02936C] focus:outline-none bg-white"
                            />
                            <span className="text-xs text-slate-500 font-bold">/ {q.degree}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {aiReviewResults[q.id]?.score !== undefined && (
                              <button
                                type="button"
                                onClick={() => setGradingDegreeMap(prev => ({ ...prev, [ans.id]: aiReviewResults[q.id].score }))}
                                className="text-[10px] bg-purple-100 hover:bg-purple-200 text-purple-800 px-2 py-1 rounded-lg font-bold transition"
                              >
                                نسخ درجة الـ AI ({aiReviewResults[q.id].score})
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={savingGradeId === ans.id}
                              onClick={() => handleUpdateGrade(selectedAttemptForDetails.id, ans.id, q.degree)}
                              className="bg-[#02936C] hover:bg-[#027d5c] disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-2xs"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{savingGradeId === ans.id ? 'جاري الحفظ...' : 'اعتماد الدرجة'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedAttemptForDetails(null)}
                className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-xs font-bold"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة مصحح الأسئلة المقالية بالذكاء الاصطناعي */}
      <AIEssayGraderModal
        isOpen={showAiGrader}
        onClose={() => setShowAiGrader(false)}
        defaultSubject={exam.groups?.[0]?.group?.subject || 'الفيزياء'}
        defaultExamTitle={exam.title}
      />

      {/* نافذة تكرار الامتحان */}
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
