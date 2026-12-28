import React, { useState } from 'react';
import { examsLabel, marksLabel, minutesLabel, papersLabel, questionsLabel } from '../utils/arabicCount';
import {
  Plus, Search, X, Copy, Check, Share2, CopyPlus, ChevronLeft, Sparkles, FileText,
} from 'lucide-react';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';
import { formatDeadline } from '../utils/examDates';
import DuplicateExamModal from './DuplicateExamModal';
import { PageHeader } from './AppShell';

const FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'ANSWER_SHEET', label: 'بابل شيت' },
  { id: 'CUSTOM_QUESTIONS', label: 'أسئلة كاملة' },
];

function RowSkeleton() {
  return (
    <li className="bg-white border border-rule rounded-sheet md:border-0 md:rounded-none px-4 sm:px-5 py-5 flex items-center gap-4" aria-hidden="true">
      <div className="flex-1 space-y-2.5">
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-3 w-1/4" />
      </div>
      <div className="skeleton hidden md:block h-7 w-24" />
      <div className="skeleton hidden md:block h-4 w-16" />
    </li>
  );
}

export default function ExamsDashboard({
  exams: loadedExams, // null: لسه بتتحمّل
  failed = false,
  groupsCount,
  totalStudents,
  teacher = null,
  onSelectExam,
  onOpenNewExam,
  onOpenAiGrader,
  onOpenGroups,
  onRefresh,
}) {
  const loading = !loadedExams;
  const exams = loadedExams || [];
  const known = (number) => (loading ? null : number);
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
      exam._count?.questions || 0,
      exam.endsAt,
      exam.startsAt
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

  return (
    <div>
      <PageHeader
        title={firstName ? `أهلاً ${firstName}` : 'امتحاناتك'}
        description={
          loading
            ? failed ? null : 'امتحاناتك بتتحمّل…'
            : exams.length
            ? `عندك ${examsLabel(exams.length)} و${papersLabel(totalAttempts)} متصححة لحد دلوقتي.`
            : 'ابدأ بأول امتحان، وشارك الكود مع طلابك.'
        }
        actions={
          <>
            {onOpenAiGrader && (
              <button onClick={onOpenAiGrader} className="btn-outline">
                <Sparkles className="w-4 h-4" />
                صحّح مقالي
              </button>
            )}
            <button onClick={onOpenNewExam} className="btn-primary hidden sm:inline-flex">
              <Plus className="w-4 h-4" />
              امتحان جديد
            </button>
          </>
        }
        stats={[
          { label: 'الامتحانات', value: known(exams.length), hint: `${answerSheetCount} بابل شيت و${customQuestionsCount} أسئلة` },
          { label: 'أوراق مصحّحة', value: known(totalAttempts), tone: 'text-grade', hint: 'كل التسليمات' },
          { label: 'المجموعات', value: groupsCount, hint: 'نشطة' },
          { label: 'الطلاب', value: totalStudents, hint: 'في كل المجموعات' },
        ]}
      />

      {/* عنوان القائمة + البحث والفلترة */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="section-title">امتحاناتك</h2>
        <span className="text-xs text-ink-500 tabular">{filtering ? `${filteredExams.length} من ${exams.length}` : ''}</span>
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
            className="field pr-10 pl-10"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-2 top-1/2 -translate-y-1/2 btn-icon w-8 h-8"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div role="tablist" aria-label="نوع الامتحان" className="segmented self-stretch sm:self-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filterType === f.id}
              onClick={() => setFilterType(f.id)}
              className="flex-1 whitespace-nowrap"
            >
              {f.label}
              {!loading && <span className="tabular font-normal text-ink-500">{counts[f.id]}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* قائمة الامتحانات: كروت على الموبايل، جدول على الشاشات الكبيرة */}
      <div className="mt-4 md:bg-white md:border md:border-rule md:rounded-sheet md:overflow-hidden">
        <div className="hidden md:grid grid-cols-[minmax(0,1fr)_130px_150px_150px_120px] items-center gap-4 px-5 h-11 border-b border-rule text-xs font-medium text-ink-500">
          <span>الامتحان</span>
          <span>النوع</span>
          <span>كود الدخول</span>
          <span>التفاصيل</span>
          <span className="text-left">التسليمات</span>
        </div>

        {loading && failed ? (
          <div className="sheet md:border-0 md:rounded-none px-6 py-14 text-center">
            <h3 className="font-bold text-base">امتحاناتك ماظهرتش</h3>
            <p className="mt-1.5 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
            <button onClick={onRefresh} className="btn-primary mt-5">حاول تاني</button>
          </div>
        ) : loading ? (
          <ul role="status" aria-label="الامتحانات بتتحمّل" className="space-y-2.5 md:space-y-0 md:divide-y md:divide-rule">
            <RowSkeleton /><RowSkeleton /><RowSkeleton />
          </ul>
        ) : filteredExams.length === 0 ? (
          <div className="sheet md:border-0 md:rounded-none px-6 py-14 text-center">
            <FileText className="mx-auto w-8 h-8 text-ink-400" strokeWidth={1.5} />
            <h3 className="mt-3 font-bold text-base">
              {filtering ? 'لا توجد امتحانات مطابقة' : 'لسه مفيش امتحانات'}
            </h3>
            <p className="mt-1.5 text-sm text-ink-500 max-w-sm mx-auto">
              {filtering
                ? 'جرّب كلمة بحث مختلفة أو اختر «الكل».'
                : 'صوّر ورقة امتحان والأسئلة تتكتب لوحدها بإجاباتها، أو اكتب مفتاح البابل شيت في سطر واحد.'}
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
              const code = exam.accessCodes?.[0]?.code || '-';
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
                  className="group relative bg-white border border-rule rounded-sheet md:border-0 md:rounded-none p-4 md:px-5 md:py-4 grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_130px_150px_150px_120px] items-center gap-x-4 gap-y-3 cursor-pointer active:bg-paper md:hover:bg-paper/70 focus-visible:bg-paper/70 transition-colors"
                >
                  {/* العنوان والمجموعة */}
                  <div className="min-w-0 flex items-start gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-ink line-clamp-2 lg:truncate group-hover:text-grade-700 transition-colors">
                        {exam.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-500 truncate">
                        {groupName}
                        {extraGroups > 0 && ` و${extraGroups} أخرى`}
                        {groupSubject && `، ${groupSubject}`}
                      </p>
                      {exam.startsAt && new Date(exam.startsAt) > new Date() && (
                        <p className="mt-0.5 text-xs font-semibold text-ink-700">هيفتح {formatDeadline(exam.startsAt)}</p>
                      )}
                    </div>
                  </div>

                  {/* النوع (موبايل: عدد التسليمات بدلاً منه) */}
                  <div className="justify-self-end md:justify-self-start">
                    <span className={`hidden md:inline-flex ${isAnswerSheet ? 'chip-grade' : 'chip-ink'}`}>
                      {isAnswerSheet ? 'بابل شيت' : 'أسئلة كاملة'}
                    </span>
                    <span className="md:hidden flex flex-col items-center min-w-[44px]">
                      <span className="font-bold text-lg leading-none tabular text-ink">{attemptsCount}</span>
                      <span className="text-xs text-ink-500">تسليم</span>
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
                        className="btn-icon"
                        aria-label={`انسخ الكود ${code}`}
                        title="انسخ الكود"
                      >
                        {copiedId === exam.id ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {/* التفاصيل */}
                    <p className="text-xs text-ink-600 tabular justify-self-end md:justify-self-start">
                      {questionsLabel(questionsCount)}، {minutesLabel(exam.durationMins)}، {marksLabel(exam.totalDegree)}
                    </p>

                  </div>

                  {/* الإجراءات */}
                  <div className="col-span-2 md:col-span-1 flex items-center justify-between md:justify-end gap-2 pt-3 md:pt-0 border-t border-rule md:border-0">
                    <div className="flex items-center gap-1 md:gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDuplicateExamTarget(exam); }}
                        className="btn-ghost btn-sm md:w-9 md:px-0"
                        aria-label="كرّر الامتحان لمجموعة أخرى"
                        title="كرّر الامتحان لمجموعة أخرى"
                      >
                        <CopyPlus className="w-4 h-4" />
                        <span className="md:hidden">كرّر</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareWhatsApp(e, exam)}
                        className="btn-ghost btn-sm md:w-9 md:px-0"
                        aria-label="شارك على واتساب"
                        title="شارك على واتساب"
                      >
                        <Share2 className="w-4 h-4" />
                        <span className="md:hidden">واتساب</span>
                      </button>
                    </div>
                    <span className="md:hidden inline-flex items-center gap-1 text-xs font-semibold text-grade-700">
                      النتائج
                      <ChevronLeft className="w-4 h-4" />
                    </span>
                    <span className="hidden md:inline font-semibold text-sm tabular w-8 text-left">{attemptsCount}</span>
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
