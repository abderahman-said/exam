import React, { useState } from 'react';
import {
  Plus, Search, X, Copy, Check, Share2, CopyPlus, ChevronLeft, Sparkles, FileText, Users,
} from 'lucide-react';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';
import DuplicateExamModal from './DuplicateExamModal';
import { PageHeader } from './AppShell';

const FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'ANSWER_SHEET', label: 'بابل شيت' },
  { id: 'CUSTOM_QUESTIONS', label: 'أسئلة كاملة' },
];

function RowSkeleton() {
  return (
    <li className="bg-white border border-rule rounded-2xl md:border-0 md:rounded-none px-4 sm:px-5 py-4 flex items-center gap-4 animate-pulse">
      <div className="flex-1 space-y-2">
        <div className="h-4 w-1/2 bg-ink-100 rounded" />
        <div className="h-3 w-1/4 bg-ink-100 rounded" />
      </div>
      <div className="hidden md:block h-7 w-24 bg-ink-100 rounded" />
      <div className="hidden md:block h-4 w-16 bg-ink-100 rounded" />
    </li>
  );
}

export default function ExamsDashboard({
  exams = [],
  loading = false,
  groupsCount = 0,
  totalStudents = 0,
  teacher = null,
  onSelectExam,
  onOpenNewExam,
  onOpenAiGrader,
  onOpenGroups,
  onRefresh,
}) {
  const [copiedId, setCopiedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL');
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

  const totalAttempts = exams.reduce((acc, ex) => acc + (ex._count?.attempts || 0), 0);
  const answerSheetCount = exams.filter((e) => e.type === 'ANSWER_SHEET').length;
  const customQuestionsCount = exams.length - answerSheetCount;
  const counts = { ALL: exams.length, ANSWER_SHEET: answerSheetCount, CUSTOM_QUESTIONS: customQuestionsCount };

  const q = searchQuery.trim().toLowerCase();
  const filteredExams = exams.filter((exam) => {
    const matchesSearch = !q ||
      exam.title.toLowerCase().includes(q) ||
      exam.groups?.some((g) => g.group?.name?.toLowerCase().includes(q));
    if (filterType === 'ALL') return matchesSearch;
    if (filterType === 'ANSWER_SHEET') return matchesSearch && exam.type === 'ANSWER_SHEET';
    return matchesSearch && exam.type !== 'ANSWER_SHEET';
  });

  const firstName = teacher?.name ? teacher.name.trim().split(/\s+/).slice(0, 2).join(' ') : null;
  const filtering = Boolean(q) || filterType !== 'ALL';

  const quickActions = [
    { id: 'new', label: 'امتحان جديد', hint: 'مفتاح إجابة في سطر واحد', icon: Plus, tone: 'bg-grade text-white', onClick: onOpenNewExam },
    onOpenAiGrader && { id: 'ai', label: 'مصحح المقالي', hint: 'صوّر الورقة والـ AI يصحح', icon: Sparkles, tone: 'bg-violet-100 text-violet-700', onClick: onOpenAiGrader },
    onOpenGroups && { id: 'groups', label: 'المجموعات', hint: `${groupsCount} مجموعة · ${totalStudents} طالب`, icon: Users, tone: 'bg-ink-100 text-ink', onClick: onOpenGroups },
  ].filter(Boolean);

  return (
    <div className="max-w-6xl">
      <PageHeader
        meta={<span className="chip-grade">لوحة المعلم</span>}
        title={firstName ? `أهلاً ${firstName}` : 'امتحاناتك'}
        description={
          exams.length
            ? `عندك ${exams.length} امتحان و${totalAttempts} ورقة متصححة لحد دلوقتي.`
            : 'ابدأ بأول امتحان، وشارك الكود مع طلابك.'
        }
        stats={[
          { label: 'الامتحانات', value: exams.length, hint: `${answerSheetCount} بابل شيت · ${customQuestionsCount} أسئلة` },
          { label: 'أوراق مصحّحة', value: totalAttempts, tone: 'grade', hint: 'كل التسليمات' },
          { label: 'المجموعات', value: groupsCount, hint: 'نشطة' },
          { label: 'الطلاب', value: totalStudents, hint: 'في كل المجموعات' },
        ]}
      />

      {/* إجراءات سريعة */}
      <section aria-label="إجراءات سريعة" className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {quickActions.map((a) => (
          <button
            key={a.id}
            onClick={a.onClick}
            className="action-tile flex-col sm:flex-row items-center sm:items-center text-center sm:text-right gap-2 sm:gap-3 p-3 sm:p-4"
          >
            <span className={`action-tile-icon ${a.tone}`}>
              <a.icon className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-[13px] sm:text-[15px] text-ink leading-snug">{a.label}</span>
              <span className="hidden sm:block mt-0.5 text-xs text-ink-500 truncate">{a.hint}</span>
            </span>
          </button>
        ))}
      </section>

      {/* عنوان القائمة + البحث والفلترة */}
      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="section-title">امتحاناتك</h2>
        <span className="text-[13px] text-ink-500 tabular">{filteredExams.length} من {exams.length}</span>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80 sm:order-2">
          <label htmlFor="exam-search" className="sr-only">ابحث في الامتحانات</label>
          <Search className="w-4 h-4 text-ink-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="exam-search"
            type="search"
            placeholder="ابحث بالعنوان أو المجموعة"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="field h-11 pr-10 pl-9 text-sm rounded-2xl"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-ink-400 hover:text-ink hover:bg-ink-100"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div role="tablist" aria-label="نوع الامتحان" className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filterType === f.id}
              onClick={() => setFilterType(f.id)}
              className={`h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-2 border ${
                filterType === f.id ? 'bg-ink border-ink text-white' : 'bg-white border-rule text-ink-600 hover:text-ink'
              }`}
            >
              {f.label}
              <span className={`tabular text-xs ${filterType === f.id ? 'text-ink-300' : 'text-ink-400'}`}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* قائمة الامتحانات: كروت على الموبايل، جدول على الشاشات الكبيرة */}
      <div className="mt-4 md:sheet md:overflow-hidden">
        <div className="hidden md:grid grid-cols-[minmax(0,1fr)_130px_150px_150px_120px] items-center gap-4 px-5 h-11 border-b border-rule bg-paper/70 text-xs font-semibold text-ink-500">
          <span>الامتحان</span>
          <span>النوع</span>
          <span>كود الدخول</span>
          <span>التفاصيل</span>
          <span className="text-left">التسليمات</span>
        </div>

        {loading && exams.length === 0 ? (
          <ul className="space-y-2.5 md:space-y-0 md:divide-y md:divide-rule">
            <RowSkeleton /><RowSkeleton /><RowSkeleton />
          </ul>
        ) : filteredExams.length === 0 ? (
          <div className="sheet md:border-0 md:rounded-none px-6 py-14 text-center">
            <span className="mx-auto w-14 h-14 rounded-2xl bg-paper flex items-center justify-center">
              <FileText className="w-7 h-7 text-ink-400" strokeWidth={1.5} />
            </span>
            <h3 className="mt-4 font-display font-semibold text-lg">
              {filtering ? 'لا توجد امتحانات مطابقة' : 'لسه مفيش امتحانات'}
            </h3>
            <p className="mt-1.5 text-sm text-ink-500 max-w-sm mx-auto">
              {filtering
                ? 'جرّب كلمة بحث مختلفة أو اختر «الكل».'
                : 'أنشئ أول امتحان بمفتاح إجابة في سطر واحد، وشارك الكود مع طلابك.'}
            </p>
            {filtering ? (
              <button onClick={() => { setSearchQuery(''); setFilterType('ALL'); }} className="btn-outline mt-5">
                اعرض كل الامتحانات
              </button>
            ) : (
              <button onClick={onOpenNewExam} className="btn-primary mt-5">
                <Plus className="w-4 h-4" />
                أنشئ أول امتحان
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-2.5 md:space-y-0 md:divide-y md:divide-rule">
            {filteredExams.map((exam) => {
              const code = exam.accessCodes?.[0]?.code || '—';
              const groupName = exam.groups?.[0]?.group?.name || 'مجموعة عامة';
              const extraGroups = Math.max(0, (exam.groups?.length || 0) - 1);
              const groupSubject = exam.groups?.[0]?.group?.subject;
              const attemptsCount = exam._count?.attempts || 0;
              const questionsCount = exam._count?.questions || 0;
              const isAnswerSheet = exam.type === 'ANSWER_SHEET';

              return (
                <li
                  key={exam.id}
                  tabIndex={0}
                  onClick={() => onSelectExam(exam.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter') onSelectExam(exam.id); }}
                  className="group relative bg-white border border-rule rounded-2xl md:border-0 md:rounded-none p-4 md:px-5 md:py-4 grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_130px_150px_150px_120px] items-center gap-x-4 gap-y-3 cursor-pointer active:bg-paper md:hover:bg-paper/70 focus-visible:bg-paper/70 transition-colors"
                >
                  {/* العنوان والمجموعة */}
                  <div className="min-w-0 flex items-start gap-3">
                    <span
                      className={`md:hidden w-11 h-11 rounded-xl shrink-0 flex items-center justify-center ${isAnswerSheet ? 'bg-grade-100 text-grade-700' : 'bg-violet-100 text-violet-700'}`}
                      aria-hidden="true"
                    >
                      {isAnswerSheet ? <span className="bubble bubble-right w-4 h-4" /> : <FileText className="w-5 h-5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[15px] text-ink line-clamp-2 lg:truncate group-hover:text-grade-700 transition-colors">
                        {exam.title}
                      </p>
                      <p className="mt-0.5 text-[13px] text-ink-500 truncate">
                        {groupName}
                        {extraGroups > 0 && ` و${extraGroups} أخرى`}
                        {groupSubject && ` · ${groupSubject}`}
                      </p>
                    </div>
                  </div>

                  {/* النوع (موبايل: عدد التسليمات بدلاً منه) */}
                  <div className="justify-self-end md:justify-self-start">
                    <span className={`hidden md:inline-flex ${isAnswerSheet ? 'chip-grade' : 'chip-violet'}`}>
                      {isAnswerSheet ? 'بابل شيت' : 'أسئلة كاملة'}
                    </span>
                    <span className="md:hidden flex flex-col items-center min-w-[44px]">
                      <span className="font-display font-bold text-[20px] leading-none tabular text-ink">{attemptsCount}</span>
                      <span className="text-xs text-ink-500 mt-1">تسليم</span>
                    </span>
                  </div>

                  {/* الكود والتفاصيل: سطر واحد على الموبايل، عمودان على الشاشات الكبيرة */}
                  <div className="col-span-2 flex items-center justify-between gap-3 md:contents">
                    {/* الكود */}
                    <div className="flex items-center gap-1">
                      <span className="code-tag">{code}</span>
                      <button
                        type="button"
                        onClick={(e) => handleCopyCode(e, exam.id, code)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-400 hover:text-ink hover:bg-ink-100"
                        aria-label={`انسخ الكود ${code}`}
                        title="انسخ الكود"
                      >
                        {copiedId === exam.id ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {/* التفاصيل */}
                    <p className="text-[13px] text-ink-600 tabular justify-self-end md:justify-self-start">
                      {questionsCount} سؤال · {exam.durationMins} د · {exam.totalDegree} درجة
                    </p>

                  </div>

                  {/* الإجراءات */}
                  <div className="col-span-2 md:col-span-1 flex items-center justify-between md:justify-end gap-2 pt-3 md:pt-0 border-t border-rule md:border-0">
                    <div className="flex items-center gap-1 md:gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDuplicateExamTarget(exam); }}
                        className="btn-ghost btn-sm md:btn-icon md:w-8 md:h-8 md:px-0"
                        aria-label="كرّر الامتحان لمجموعة أخرى"
                        title="كرّر الامتحان لمجموعة أخرى"
                      >
                        <CopyPlus className="w-4 h-4" />
                        <span className="md:hidden">كرّر</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareWhatsApp(e, exam)}
                        className="btn-ghost btn-sm md:btn-icon md:w-8 md:h-8 md:px-0"
                        aria-label="شارك على واتساب"
                        title="شارك على واتساب"
                      >
                        <Share2 className="w-4 h-4" />
                        <span className="md:hidden">واتساب</span>
                      </button>
                    </div>
                    <span className="md:hidden inline-flex items-center gap-1 text-[13px] font-semibold text-grade-700">
                      النتائج
                      <ChevronLeft className="w-4 h-4" />
                    </span>
                    <span className="hidden md:inline font-display font-semibold text-[17px] tabular w-8 text-left">{attemptsCount}</span>
                    <ChevronLeft className="hidden md:block w-4 h-4 text-ink-300 group-hover:text-ink transition-colors" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {duplicateExamTarget && (
        <DuplicateExamModal
          exam={duplicateExamTarget}
          onClose={() => setDuplicateExamTarget(null)}
          onSuccess={() => { if (onRefresh) onRefresh(); }}
        />
      )}
    </div>
  );
}
