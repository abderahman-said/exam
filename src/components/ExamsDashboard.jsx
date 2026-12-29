import React, { useState } from 'react';
import { marksLabel, minutesLabel, questionsLabel } from '../utils/arabicCount';
import {
  Plus, Search, X, Copy, Check, Share2, CopyPlus, ChevronLeft, CirclePlay, Sparkles,
} from 'lucide-react';
import { createExamShareWhatsAppLink } from '../utils/whatsapp';
import { formatDeadline } from '../utils/examDates';
import DuplicateExamModal from './DuplicateExamModal';

const FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'ANSWER_SHEET', label: 'بابل شيت' },
  { id: 'CUSTOM_QUESTIONS', label: 'أسئلة كاملة' },
];

function RowSkeleton() {
  return (
    <li className="bg-white border border-rule rounded-sheet xl:border-0 xl:rounded-none px-4 sm:px-5 py-5 flex items-center gap-4" aria-hidden="true">
      <div className="flex-1 space-y-2.5">
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-3 w-1/4" />
      </div>
      <div className="skeleton hidden xl:block h-7 w-24" />
      <div className="skeleton hidden xl:block h-4 w-16" />
    </li>
  );
}

const attemptsOf = (exams) => exams.reduce((acc, ex) => acc + (ex._count?.attempts || 0), 0);

/** الترحيب والأرقام فوق قائمة الامتحانات. null: الرقم لسه بيتحمّل */
export function ExamsHero({ exams, failed, groupsCount, totalStudents, teacher, onOpenAiGrader }) {
  const firstName = teacher?.name ? teacher.name.trim().split(/\s+/).slice(0, 2).join(' ') : null;
  const stats = [
    { label: 'أوراق مصحّحة', value: exams ? attemptsOf(exams) : failed ? '-' : null },
    { label: 'الطلاب', value: totalStudents },
    { label: 'المجموعات', value: groupsCount },
  ];

  return (
    <header className="lg:flex lg:items-end lg:justify-between lg:gap-10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-bold text-xl lg:text-2xl">{firstName ? `أهلاً ${firstName}` : 'أهلاً بيك'}</h1>
          {exams?.length === 0 && <p className="mt-1 text-sm text-ink-200 lg:text-ink-600">ابدأ بأول امتحان، وشارك الكود مع طلابك.</p>}
        </div>
        {/* على الشاشة الكبيرة موجود في القائمة الجانبية */}
        <span className="on-ink lg:hidden shrink-0">
          <button type="button" onClick={onOpenAiGrader} className="btn-outline btn-sm h-11">
            <Sparkles className="w-4 h-4" />
            صحّح ورقة
          </button>
        </span>
      </div>
      <dl className="t-stats mt-4 lg:mt-0 shrink-0">
        {stats.map((s) => (
          <div key={s.label}>
            <dd className="font-bold text-xl lg:text-2xl tabular">
              {s.value === null ? <span className="skeleton inline-block h-5 w-10 opacity-40 lg:opacity-100" aria-hidden="true" /> : s.value}
            </dd>
            <dt className="text-xs text-ink-200 lg:text-ink-600">{s.label}</dt>
          </div>
        ))}
      </dl>
    </header>
  );
}

export default function ExamsDashboard({
  exams: loadedExams, // null: لسه بتتحمّل
  failed = false,
  onSelectExam,
  onOpenNewExam,
  onWatchGuide,
  onRefresh,
}) {
  const loading = !loadedExams;
  const exams = loadedExams || [];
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

  const none = !loading && exams.length === 0;
  const filtering = Boolean(q) || filterType !== 'ALL';

  return (
    <div>
      {/* العنوان والفلترة والبحث في سطر واحد على الشاشات الكبيرة */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="flex items-center justify-between gap-3 xl:ml-3">
          <h2 className="section-title">امتحاناتك</h2>
          <span className="xl:hidden text-xs text-ink-500 tabular">{filtering ? `${filteredExams.length} من ${exams.length}` : ''}</span>
        </div>
        {!none && (
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72 sm:order-2">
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

        <div role="tablist" aria-label="نوع الامتحان" className="t-tabs sm:w-[390px]" style={{ '--at': FILTERS.findIndex((f) => f.id === filterType) }}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filterType === f.id}
              onClick={() => setFilterType(f.id)}
            >
              {f.label}
              {!loading && <span className="tabular">{counts[f.id]}</span>}
            </button>
          ))}
        </div>
        </div>
        )}
      </div>

      {/* قائمة الامتحانات: كروت على الموبايل والتابلت، جدول على الشاشات الكبيرة */}
      <div className="mt-4 xl:bg-white xl:border xl:border-rule xl:rounded-sheet xl:overflow-hidden">
        {!none && <div className="hidden xl:grid grid-cols-[minmax(0,1fr)_112px_150px_190px_176px] items-center gap-4 px-6 h-11 border-b border-rule text-xs font-medium text-ink-500">
          <span>الامتحان</span>
          <span>النوع</span>
          <span>كود الدخول</span>
          <span>التفاصيل</span>
          <span className="text-left pl-7">التسليمات</span>
        </div>}

        {loading && failed ? (
          <div className="sheet xl:border-0 xl:rounded-none px-6 py-14 text-center">
            <h3 className="font-bold text-base">امتحاناتك ماظهرتش</h3>
            <p className="mt-1.5 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
            <button onClick={onRefresh} className="btn-primary mt-5">حاول تاني</button>
          </div>
        ) : loading ? (
          <ul role="status" aria-label="الامتحانات بتتحمّل" className="space-y-2.5 xl:space-y-0 xl:divide-y xl:divide-rule">
            <RowSkeleton /><RowSkeleton /><RowSkeleton />
          </ul>
        ) : filteredExams.length === 0 ? (
          <div className="sheet xl:border-0 xl:rounded-none px-6 py-14 text-center">
            {none && <p className="t-bubbles mb-5" aria-hidden="true">{['ب', 'أ', 'د', 'ج', 'ب'].map((c, i) => <i key={i} style={{ '--n': i }}>{c}</i>)}</p>}
            <h3 className="font-bold text-base">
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
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button onClick={onOpenNewExam} className="btn-primary">
                  <Plus className="w-4 h-4" />
                  أنشئ أول امتحان
                </button>
                <button type="button" onClick={onWatchGuide} className="btn-outline">
                  <CirclePlay className="w-4 h-4" />
                  شوف فيديو الشرح
                </button>
              </div>
            )}
          </div>
        ) : (
          <ul className="grid gap-2.5 md:grid-cols-2 xl:block xl:divide-y xl:divide-rule">
            {filteredExams.map((exam, index) => {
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
                  onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onSelectExam(exam.id); }}
                  style={{ '--n': Math.min(index, 8) }}
                  className="t-row group relative bg-white border border-rule rounded-sheet xl:border-0 xl:rounded-none p-4 xl:px-6 xl:py-4 grid grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_112px_150px_190px_176px] items-center gap-x-4 gap-y-3 cursor-pointer active:bg-paper xl:hover:bg-paper/70 focus-visible:bg-paper/70 transition-colors"
                >
                  {/* العنوان والمجموعة */}
                  <div className="min-w-0 flex items-start gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-ink line-clamp-2 lg:truncate group-hover:text-brand-700 transition-colors">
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
                  <div className="justify-self-end xl:justify-self-start">
                    <span className={`hidden xl:inline-flex ${isAnswerSheet ? 'chip-ink' : 'chip bg-white border border-rule-strong text-ink-700'}`}>
                      {isAnswerSheet ? 'بابل شيت' : 'أسئلة كاملة'}
                    </span>
                    <span className="xl:hidden flex flex-col items-center min-w-[44px]">
                      <span className="t-count tabular" data-zero={attemptsCount ? undefined : ''}>{attemptsCount}</span>
                      <span className="mt-0.5 text-xs text-ink-500">تسليم</span>
                    </span>
                  </div>

                  {/* الكود والتفاصيل: سطر واحد على الموبايل، عمودان على الشاشات الكبيرة */}
                  <div className="col-span-2 flex items-center justify-between gap-3 xl:contents">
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
                    <p className="text-xs text-ink-600 tabular justify-self-end xl:justify-self-start">
                      {questionsLabel(questionsCount)}، {minutesLabel(exam.durationMins)}، {marksLabel(exam.totalDegree)}
                    </p>

                  </div>

                  {/* الإجراءات */}
                  <div className="col-span-2 xl:col-span-1 flex items-center justify-between xl:justify-end gap-2 pt-3 xl:pt-0 border-t border-rule xl:border-0">
                    <div className="flex items-center gap-1 xl:gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setDuplicateExamTarget(exam); }}
                        className="btn-ghost btn-sm xl:w-9 xl:px-0"
                        aria-label="كرّر الامتحان لمجموعة أخرى"
                        title="كرّر الامتحان لمجموعة أخرى"
                      >
                        <CopyPlus className="w-4 h-4" />
                        <span className="xl:hidden">كرّر</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareWhatsApp(e, exam)}
                        className="btn-ghost btn-sm xl:w-9 xl:px-0"
                        aria-label="شارك على واتساب"
                        title="شارك على واتساب"
                      >
                        <Share2 className="w-4 h-4" />
                        <span className="xl:hidden">واتساب</span>
                      </button>
                    </div>
                    <span className="xl:hidden inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                      النتائج
                      <ChevronLeft className="w-4 h-4" />
                    </span>
                    <span className="hidden xl:block"><span className="t-count text-sm tabular" data-zero={attemptsCount ? undefined : ''}>{attemptsCount}</span></span>
                    <ChevronLeft className="hidden xl:block w-4 h-4 text-ink-300 group-hover:text-ink transition-colors" />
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
