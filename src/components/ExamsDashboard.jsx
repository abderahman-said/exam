import React, { useState } from 'react';
import { 
  PlusCircle, BookOpen, Clock, Users, Share2, 
  ChevronLeft, Copy, Check, FileText, CheckCircle2, Award,
  Search, Sparkles, Filter, Zap, ArrowLeft, BarChart3, ScanLine,
  X, Layers, Calendar, ExternalLink
} from 'lucide-react';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';
import DuplicateExamModal from './DuplicateExamModal';

export default function ExamsDashboard({ 
  exams = [], 
  groupsCount = 0, 
  totalStudents = 0,
  teacher = null,
  onSelectExam, 
  onOpenNewExam,
  onOpenAiGrader,
  onRefresh
}) {
  const [copiedId, setCopiedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'ANSWER_SHEET' | 'CUSTOM_QUESTIONS'
  const [duplicateExamTarget, setDuplicateExamTarget] = useState(null);

  const handleCopyCode = (e, id, code) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareWhatsApp = (e, exam) => {
    e.stopPropagation();
    const code = exam.accessCodes?.[0]?.code || 'EXAM-CODE';
    const link = createExamShareWhatsAppLink(
      exam.title,
      code,
      exam.durationMins,
      exam._count?.questions || 0
    );
    window.open(link, '_blank');
  };

  // إحصائيات سريعة
  const totalAttempts = exams.reduce((acc, ex) => acc + (ex._count?.attempts || 0), 0);
  const answerSheetCount = exams.filter(e => e.type === 'ANSWER_SHEET').length;
  const customQuestionsCount = exams.filter(e => e.type !== 'ANSWER_SHEET').length;

  // تصفية الامتحانات بالبحث والنوع
  const filteredExams = exams.filter((exam) => {
    const matchesSearch = exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exam.groups?.some(g => g.group?.name?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (filterType === 'ALL') return matchesSearch;
    if (filterType === 'ANSWER_SHEET') return matchesSearch && exam.type === 'ANSWER_SHEET';
    return matchesSearch && exam.type !== 'ANSWER_SHEET';
  });

  return (
    <div className="space-y-4 sm:space-y-7 text-right selection:bg-[#02936C] selection:text-white font-cairo">
      
      {/* ========================================================
          1. رأس الصفحة والترحيب الإداري (Dashboard Welcome Header)
      ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 bg-white p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] sm:text-xs font-bold text-slate-400">لوحة التحكم الأكاديمية</span>
            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
            <span className="text-[10px] sm:text-xs font-black text-[#02936C] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              {teacher?.centerName || 'كَنترول SaaS'}
            </span>
          </div>
          <h1 className="text-base sm:text-2xl font-black text-[#03243F]">
            أهلاً بك، {teacher?.name || 'أستاذنا العزيز'} 👋
          </h1>
          <p className="text-[11px] sm:text-sm text-slate-500 font-bold mt-0.5 leading-relaxed">
            إدارة وتصحيح الامتحانات، رصد الدرجات اللحظي، وإرسال تقارير واتساب للطلاب وأولياء الأمور
          </p>
        </div>

        {/* أزرار الإجراءات السريعة في الهيدر */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {onOpenAiGrader && (
            <button
              onClick={onOpenAiGrader}
              className="flex-1 sm:flex-none bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-black transition flex items-center justify-center gap-1.5 shadow-2xs hover:scale-[1.02] active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-600" />
              <span>مصحح المقالي AI</span>
            </button>
          )}

          <button
            onClick={onOpenNewExam}
            className="flex-1 sm:flex-none bg-gradient-to-r from-[#02936C] to-[#027d5c] hover:from-[#027d5c] hover:to-[#01654a] text-white px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-black shadow-md shadow-[#02936C]/25 transition hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>+ إنشاء امتحان جديد</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          2. كروت مؤشرات الأداء السريعة (KPI Metric Cards)
          تنسيق متجاوب: 2 أعمدة للموبايل بحجم مدمج، 4 أعمدة للتابلت والكمبيوتر
      ======================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        
        {/* إجمالي الامتحانات */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs hover:border-[#02936C] transition-all group">
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">الامتحانات المنشورة</span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-[#02936C] flex items-center justify-center font-bold group-hover:scale-110 transition-transform shrink-0">
              <BookOpen className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-xl sm:text-3xl font-black text-[#03243F]">{exams.length}</p>
          <div className="flex items-center gap-1.5 text-[9.5px] sm:text-[11px] font-bold text-slate-400 mt-1 truncate">
            <span>{answerSheetCount} بابل شيت</span>
            <span>•</span>
            <span>{customQuestionsCount} مقالي</span>
          </div>
        </div>

        {/* التسليمات والأوراق المصححة */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs hover:border-blue-400 transition-all group">
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">أوراق الطلاب المصححة</span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold group-hover:scale-110 transition-transform shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-xl sm:text-3xl font-black text-blue-700">{totalAttempts}</p>
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[11px] font-bold text-emerald-600 mt-1 truncate">
            <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>تم تصحيحها ورصدها</span>
          </div>
        </div>

        {/* المجموعات والطلاب */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs hover:border-purple-400 transition-all group">
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">المجموعات والسناتر</span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold group-hover:scale-110 transition-transform shrink-0">
              <Layers className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-xl sm:text-3xl font-black text-purple-700">{groupsCount}</p>
          <p className="text-[9.5px] sm:text-[11px] font-bold text-slate-400 mt-1 truncate">
            إجمالي {totalStudents} طالب مسجل
          </p>
        </div>

        {/* سرعة التصحيح الآلي */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs hover:border-amber-400 transition-all group">
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">سرعة التصحيح</span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold group-hover:scale-110 transition-transform shrink-0">
              <Zap className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-xl sm:text-3xl font-black text-amber-600">0.5 ثانية</p>
          <p className="text-[9.5px] sm:text-[11px] font-bold text-slate-400 mt-1 truncate">
            تصحيح OMR فوري بالكاميرا
          </p>
        </div>

      </div>

      {/* ========================================================
          3. شريط البحث والفلترة السريع (Search & Filter Toolbar)
      ======================================================== */}
      <div className="bg-white p-2.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 sm:gap-3">
        
        {/* حقل البحث */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="ابحث عن امتحان بالعنوان أو المجموعة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3.5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl border border-slate-200 focus:outline-none focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 text-[11px] sm:text-xs font-bold text-slate-800 placeholder:text-slate-400 bg-slate-50 transition"
          />
          {searchQuery ? (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          ) : (
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          )}
        </div>

        {/* أزرار الفلترة الأنيقة */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0 scrollbar-none">
          <button
            onClick={() => setFilterType('ALL')}
            className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-black transition-all whitespace-nowrap shrink-0 ${
              filterType === 'ALL'
                ? 'bg-[#03243F] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            الكل ({exams.length})
          </button>
          
          <button
            onClick={() => setFilterType('ANSWER_SHEET')}
            className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-black transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              filterType === 'ANSWER_SHEET'
                ? 'bg-[#02936C] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <span>📋 بابل شيت</span>
            <span className={`text-[9.5px] sm:text-[10px] px-1.5 py-0.2 rounded-full ${filterType === 'ANSWER_SHEET' ? 'bg-white/20' : 'bg-slate-200'}`}>
              {answerSheetCount}
            </span>
          </button>

          <button
            onClick={() => setFilterType('CUSTOM_QUESTIONS')}
            className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-black transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              filterType === 'CUSTOM_QUESTIONS'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <span>📑 مقالي وتفصيلي</span>
            <span className={`text-[9.5px] sm:text-[10px] px-1.5 py-0.2 rounded-full ${filterType === 'CUSTOM_QUESTIONS' ? 'bg-white/20' : 'bg-slate-200'}`}>
              {customQuestionsCount}
            </span>
          </button>
        </div>

      </div>

      {/* ========================================================
          4. شبكة كروت الامتحانات الفاخرة (Exams Grid)
          الموبايل: عمود واحد (1 col)
          التابلت: عمودين (2 cols)
          اللاب توب والكمبيوتر: 3 أعمدة (3 cols)
      ======================================================== */}
      {filteredExams.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-10 sm:p-14 text-center max-w-lg mx-auto shadow-xs space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-[#02936C] flex items-center justify-center mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-black text-[#03243F]">
              {searchQuery ? 'لا توجد امتحانات مطابقة لبحثك' : 'لم تقم بإنشاء أي امتحانات بعد'}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
              {searchQuery ? 'جرّب البحث بكلمة أخرى أو مسح نص البحث' : 'أنشئ امتحانك الأول الآن لتبدأ في رصد درجات الطلاب وطباعة أوراق البابل شيت'}
            </p>
          </div>
          <button
            onClick={onOpenNewExam}
            className="bg-[#02936C] hover:bg-[#027d5c] text-white px-6 py-2.5 rounded-2xl text-xs font-black shadow-md shadow-[#02936C]/20 transition hover:scale-105 active:scale-95"
          >
            + إنشاء امتحان جديد الآن
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {filteredExams.map((exam) => {
            const code = exam.accessCodes?.[0]?.code || 'CODE';
            const groupName = exam.groups?.[0]?.group?.name || 'مجموعة عامة';
            const groupSubject = exam.groups?.[0]?.group?.subject;
            const attemptsCount = exam._count?.attempts || 0;
            const questionsCount = exam._count?.questions || 0;
            const isAnswerSheet = exam.type === 'ANSWER_SHEET';

            return (
              <div
                key={exam.id}
                onClick={() => onSelectExam(exam.id)}
                className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 hover:border-[#02936C] hover:shadow-xl transition-all duration-200 p-3.5 sm:p-6 cursor-pointer flex flex-col justify-between group shadow-xs space-y-3 sm:space-y-4 relative overflow-hidden"
              >
                {/* شريط تمييز جانبي دقيق بلون نوع الامتحان */}
                <div className={`absolute top-0 right-0 left-0 h-1 sm:h-1.5 ${
                  isAnswerSheet ? 'bg-gradient-to-l from-emerald-400 to-[#02936C]' : 'bg-gradient-to-l from-purple-400 to-indigo-600'
                }`} />

                <div className="space-y-2.5 sm:space-y-3.5 pt-0.5">
                  
                  {/* شارات نوع الامتحان والمجموعة */}
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span className="text-[10px] sm:text-[11px] font-black px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-xl bg-slate-100 text-[#03243F] flex items-center gap-1 max-w-[170px] truncate">
                      <Users className="w-3 h-3 text-slate-500 shrink-0" />
                      <span className="truncate">{groupName}</span>
                    </span>

                    <span className={`text-[9.5px] sm:text-[10px] font-black px-2 sm:px-2.5 py-0.5 rounded-full ${
                      isAnswerSheet
                        ? 'bg-emerald-50 text-[#02936C] border border-emerald-200'
                        : 'bg-purple-50 text-purple-700 border border-purple-200'
                    }`}>
                      {isAnswerSheet ? '📋 بابل شيت' : '📑 أسئلة كاملة'}
                    </span>
                  </div>

                  {/* عنوان الامتحان */}
                  <div>
                    <h3 className="text-xs sm:text-base font-black text-[#03243F] group-hover:text-[#02936C] transition line-clamp-2 leading-snug">
                      {exam.title}
                    </h3>
                    {groupSubject && (
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 block mt-0.5">
                        مادة {groupSubject}
                      </span>
                    )}
                  </div>

                  {/* مواصفات الامتحان (المدة، الأسئلة، الدرجة) */}
                  <div className="grid grid-cols-3 gap-1.5 py-1.5 sm:py-2 px-2 sm:px-3 bg-slate-50 rounded-xl sm:rounded-2xl border border-slate-100 text-center">
                    <div>
                      <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold">المدة</p>
                      <p className="text-[11px] sm:text-xs font-black text-slate-800 mt-0.5">{exam.durationMins} د</p>
                    </div>
                    <div className="border-r border-slate-200">
                      <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold">الأسئلة</p>
                      <p className="text-[11px] sm:text-xs font-black text-slate-800 mt-0.5">{questionsCount} س</p>
                    </div>
                    <div className="border-r border-slate-200">
                      <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold">الدرجة</p>
                      <p className="text-[11px] sm:text-xs font-black text-slate-800 mt-0.5">{exam.totalDegree} د</p>
                    </div>
                  </div>

                  {/* كود الامتحان مع زر النسخ السريع */}
                  <div className="flex items-center justify-between bg-emerald-50/60 p-2 sm:p-2.5 rounded-xl sm:rounded-2xl border border-emerald-200/80 text-[11px] sm:text-xs">
                    <span className="text-slate-600 font-bold text-[10px] sm:text-[11px]">كود دخول الطلاب:</span>
                    
                    <div className="flex items-center gap-1 font-mono font-black text-[#02936C]">
                      <span className="bg-white px-2 py-0.5 rounded-md sm:rounded-lg border border-emerald-200 shadow-2xs tracking-wider text-[11px] sm:text-xs">
                        {code}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopyCode(e, exam.id, code)}
                        className="p-1 hover:bg-emerald-100/60 rounded-md transition"
                        title="نسخ الكود"
                      >
                        {copiedId === exam.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400 hover:text-emerald-700" />
                        )}
                      </button>
                    </div>
                  </div>

                </div>

                {/* أسفل الكارت: الإجراءات وعدد التسليمات */}
                <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-600 font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>{attemptsCount} طالب سلّموا</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDuplicateExamTarget(exam);
                      }}
                      className="p-1.5 sm:p-2 text-indigo-700 hover:bg-indigo-100/80 bg-indigo-50 rounded-lg sm:rounded-xl transition shadow-2xs border border-indigo-200"
                      title="تكرار ونسخ الامتحان لمجموعات أخرى"
                    >
                      <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleShareWhatsApp(e, exam)}
                      className="p-1.5 sm:p-2 text-emerald-700 hover:bg-emerald-100/80 bg-emerald-50 rounded-lg sm:rounded-xl transition shadow-2xs border border-emerald-200"
                      title="مشاركة الامتحان على واتساب"
                    >
                      <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </button>
                    
                    <span className="text-[11px] sm:text-xs font-black text-[#02936C] group-hover:translate-x-[-3px] transition flex items-center gap-1 bg-[#02936C]/10 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl">
                      <span>النتائج</span>
                      <ArrowLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </span>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* مودال تكرار الامتحان */}
      {duplicateExamTarget && (
        <DuplicateExamModal
          exam={duplicateExamTarget}
          onClose={() => setDuplicateExamTarget(null)}
          onSuccess={() => {
            if (onRefresh) onRefresh();
          }}
        />
      )}

    </div>
  );
}
