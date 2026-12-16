import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ScanLine, Bot, Layers, ShieldAlert, MessageCircle, RefreshCw,
  Lock, Hash, GraduationCap, Users, FileSpreadsheet, Menu, X,
} from 'lucide-react';
import Logo from '../components/Logo';
import { BubbleDecor } from '../components/AppShell';

/* ---------------------------------------------------------
   أدوات ورقة الإجابة التفاعلية
--------------------------------------------------------- */
const OPTIONS = ['أ', 'ب', 'ج', 'د'];
const LATIN = { a: 0, b: 1, c: 2, d: 3 };
const ARABIC = { 'أ': 0, 'ا': 0, 'إ': 0, 'ب': 1, 'ج': 2, 'د': 3 };
const MAX_Q = 10;

function parseKey(raw) {
  return raw
    .trim()
    .split(/[\s,،\-]+/)
    .filter(Boolean)
    .slice(0, MAX_Q)
    .map((t) => {
      const c = t.trim().toLowerCase();
      if (c in LATIN) return LATIN[c];
      if (c in ARABIC) return ARABIC[c];
      return null;
    });
}

// إجابات طالب افتراضية لعرض التصحيح
const SAMPLE_STUDENT = [0, 1, 1, 3, 1, 0, 2, 0, 2, 1];

function AnswerSheet() {
  const [rawKey, setRawKey] = useState('أ ب ج د ب أ ج د');
  const [mode, setMode] = useState('key'); // 'key' | 'graded'
  const key = useMemo(() => parseKey(rawKey), [rawKey]);
  const validCount = key.filter((k) => k !== null).length;

  const graded = key.map((k, i) => ({ key: k, student: SAMPLE_STUDENT[i] }));
  const score = graded.filter((g) => g.key !== null && g.key === g.student).length;

  return (
    <div className="sheet shadow-lift overflow-hidden">
      {/* رأس الورقة */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-rule">
        <div className="min-w-0">
          <p className="font-display font-semibold text-[15px] text-ink truncate">فيزياء — الوحدة الثالثة</p>
          <p className="text-xs text-ink-500">٣ ثانوي · مجموعة السبت</p>
        </div>
        <div role="tablist" aria-label="طريقة العرض" className="flex p-0.5 bg-paper border border-rule rounded-lg shrink-0">
          {[
            { id: 'key', label: 'المفتاح' },
            { id: 'graded', label: 'ورقة طالب' },
          ].map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={mode === t.id}
              onClick={() => setMode(t.id)}
              className={`h-7 px-3 rounded-md text-[13px] font-semibold transition-colors ${
                mode === t.id ? 'bg-white text-ink shadow-xs' : 'text-ink-500 hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* حقل المفتاح */}
      <div className="px-5 pt-4">
        <label htmlFor="hero-key" className="field-label">اكتب مفتاح الإجابة في سطر واحد</label>
        <div className="relative">
          <input
            id="hero-key"
            type="text"
            value={rawKey}
            onChange={(e) => setRawKey(e.target.value)}
            className="field font-display tracking-[0.2em] pl-20"
            placeholder="أ ب ج د أو a b c d"
            autoComplete="off"
          />
          <span className="absolute left-2 top-1/2 -translate-y-1/2 chip-ink tabular">
            {validCount} {validCount === 1 ? 'سؤال' : 'أسئلة'}
          </span>
        </div>
      </div>

      {/* الفقاعات */}
      <ol
        className="ruled px-5 py-4 grid grid-cols-1 sm:grid-cols-2 sm:grid-flow-col gap-x-8 sm:[grid-template-rows:repeat(var(--rows),auto)]"
        style={{ '--rows': Math.max(1, Math.ceil(key.length / 2)) }}
        aria-label="معاينة ورقة الإجابة"
      >
        {key.length === 0 && (
          <li className="text-sm text-ink-500 py-2 sm:col-span-2">ابدأ الكتابة لتظهر الأسئلة هنا.</li>
        )}
        {graded.map((g, i) => (
          <li key={i} className="flex items-center justify-between h-8">
            <span className="font-display text-[13px] text-ink-500 tabular w-6">{i + 1}</span>
            <span className="flex items-center gap-2">
              {OPTIONS.map((opt, oi) => {
                let cls = '';
                if (mode === 'key') {
                  if (g.key === oi) cls = 'bubble-filled animate-bubble-fill';
                } else {
                  const right = g.key === oi;
                  const picked = g.student === oi;
                  if (picked && right) cls = 'bubble-right animate-bubble-fill';
                  else if (picked && !right) cls = 'bubble-wrong animate-bubble-fill';
                  else if (right) cls = 'border-grade text-grade border-dashed';
                }
                return (
                  <span
                    key={opt}
                    className={`bubble w-6 h-6 text-xs ${cls}`}
                    style={cls.includes('animate') ? { animationDelay: `${i * 45}ms` } : undefined}
                  >
                    {opt}
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ol>

      {/* تذييل الورقة */}
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-rule bg-paper/60 min-h-[56px]">
        {mode === 'key' ? (
          <p className="text-[13px] text-ink-600">
            {validCount > 0 ? 'المفتاح جاهز. اطبع الورقة أو انشر الامتحان أونلاين.' : 'استخدم الحروف أ ب ج د أو a b c d.'}
          </p>
        ) : (
          <>
            <p className="text-[13px] text-ink-600">
              <span className="text-grade-700 font-semibold">صح</span> بالأخضر،{' '}
              <span className="text-pen font-semibold">خطأ</span> بالأحمر والإجابة الصحيحة منقّطة.
            </p>
            <span
              className="shrink-0 inline-flex items-baseline gap-1 font-display font-bold text-pen border-2 border-pen rounded-full px-3 py-0.5 -rotate-6 tabular"
              aria-label={`الدرجة ${score} من ${validCount}`}
            >
              <span className="text-lg">{score}</span>
              <span className="text-xs">/ {validCount}</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   الصفحة
--------------------------------------------------------- */
const STEPS = [
  {
    title: 'اكتب المفتاح أو ارفع المذكرة',
    body: 'سطر واحد مثل «أ ب ج د» يكفي لامتحان بابل شيت، أو ارفع ملف PDF ويستخرج النظام الأسئلة.',
  },
  {
    title: 'صحّح بالكاميرا أو أونلاين',
    body: 'صوّر أوراق الطلاب بموبايلك، أو خلّيهم يحلّوا من بوابة الطالب مع رصد مغادرة صفحة الامتحان.',
  },
  {
    title: 'صدّر الكشف وابعت النتائج',
    body: 'كشف درجات إكسل للسنتر بضغطة، ورابط تقرير يوصل لولي الأمر على واتساب.',
  },
];

const FEATURES = [
  { icon: ScanLine, title: 'تصحيح بكاميرا الموبايل', body: 'لا تحتاج سكانر. الكاميرا تقرأ التظليل وتنبّهك للتظليل الباهت أو المزدوج لمراجعته.' },
  { icon: Layers, title: '٤ نماذج من امتحان واحد', body: 'النظام يبدّل ترتيب الأسئلة في نماذج أ وب وج ود مع الحفاظ على ترابط القطع والمسائل.' },
  { icon: RefreshCw, title: 'تعديل المفتاح بعد الامتحان', body: 'اكتشفت خطأ في سؤال؟ عدّل المفتاح وكل الأوراق تتصحّح من جديد تلقائياً.' },
  { icon: Bot, title: 'شرح الأخطاء بالذكاء الاصطناعي', body: 'كل سؤال يغلط فيه الطالب يتشرح له خطوة بخطوة، ويُحفظ في بنك أخطائه للمراجعة.' },
  { icon: ShieldAlert, title: 'حماية الامتحان الأونلاين', body: 'رصد مغادرة الصفحة والتبديل بين التطبيقات، وعدد المرات يظهر في تقرير المعلم.' },
  { icon: MessageCircle, title: 'تقرير ولي الأمر على واتساب', body: 'رابط مباشر بالدرجة والمستوى وشهادة التقدير، بدون تطبيق وبدون تسجيل دخول.' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [directCode, setDirectCode] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const handleQuickExam = (e) => {
    e.preventDefault();
    if (!directCode.trim()) return;
    navigate(`/student/exam/${directCode.trim().toUpperCase()}`);
  };

  const navLinks = [
    { href: '#how-it-works', label: 'طريقة العمل' },
    { href: '#features', label: 'المميزات' },
    { href: '#portals', label: 'البوابات' },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-paper text-ink flex flex-col overflow-x-hidden">

      {/* ============ الهيدر ============ */}
      <header className="hero-band sticky top-0 z-50 bg-ink text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo size="sm" variant="dark" />

          <nav className="hidden md:flex items-center gap-1" aria-label="أقسام الصفحة">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="btn-ghost btn-sm">{l.label}</a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/student/login')} className="btn-ghost btn-sm hidden sm:inline-flex">
              دخول الطالب
            </button>
            <button onClick={() => navigate('/teacher/login')} className="btn-primary btn-sm">
              دخول المعلم
            </button>
            <button
              className="btn-icon md:hidden text-white"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-white/10 bg-ink px-4 py-3 flex flex-col gap-1">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="btn-ghost justify-start">
                {l.label}
              </a>
            ))}
            <button onClick={() => navigate('/student/login')} className="btn-ghost justify-start">دخول الطالب</button>
          </div>
        )}
      </header>

      <main className="flex-1">

        {/* ============ Hero ============ */}
        <section className="hero-band relative overflow-hidden bg-ink text-white rounded-b-[32px] sm:rounded-b-[56px]">
          <BubbleDecor />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-16 pb-10 sm:pb-20 grid lg:grid-cols-[1fr_minmax(0,460px)] gap-10 lg:gap-16 items-center">

            <div className="max-w-xl">
              <p className="chip-grade mb-5">منصة امتحانات وتصحيح للسناتر والمدرسين</p>
              <h1 className="font-display font-bold text-[32px] sm:text-[52px] leading-[1.25] text-white">
                اكتب مفتاح الإجابة.
                <br />
                كَنترول يصحّح الباقي.
              </h1>
              <p className="mt-5 sm:mt-6 text-[16px] sm:text-[17px] leading-[1.9] text-ink-300">
                أنشئ الامتحان في دقيقة، صحّح أوراق البابل شيت بكاميرا موبايلك، وابعت الدرجات لأولياء الأمور على واتساب. المعلم والطالب وولي الأمر في مكان واحد.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <button onClick={() => navigate('/teacher/login')} className="btn-primary btn-lg rounded-2xl shadow-fab">
                  أنشئ حساب معلم مجاناً
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button onClick={() => navigate('/student/login')} className="btn-outline btn-lg rounded-2xl">
                  أنا طالب
                </button>
              </div>

              {/* كود الامتحان */}
              <form onSubmit={handleQuickExam} className="mt-8 sm:mt-10 p-4 rounded-3xl bg-white/[0.07] border border-white/10">
                <label htmlFor="direct-code" className="field-label text-white">معاك كود امتحان من مدرسك؟</label>
                <div className="flex gap-2 max-w-md">
                  <div className="relative flex-1">
                    <Hash className="w-4 h-4 text-ink-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="direct-code"
                      type="text"
                      placeholder="45TFWG"
                      value={directCode}
                      onChange={(e) => setDirectCode(e.target.value)}
                      className="field h-12 rounded-2xl border-transparent pr-10 font-mono uppercase tracking-[0.15em]"
                      dir="ltr"
                      autoComplete="off"
                    />
                  </div>
                  <button type="submit" disabled={!directCode.trim()} className="btn-primary h-12 rounded-2xl shrink-0 disabled:opacity-60">
                    ادخل الامتحان
                  </button>
                </div>
              </form>
            </div>

            <AnswerSheet />
          </div>
        </section>

        {/* ============ طريقة العمل ============ */}
        <section id="how-it-works" className="bg-white border-y border-rule scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <h2 className="font-display font-bold text-[24px] sm:text-[36px] leading-tight max-w-lg">
              من المفتاح للنتيجة في ثلاث خطوات
            </h2>

            <ol className="mt-12 grid md:grid-cols-3 gap-10 md:gap-8 relative">
              <span aria-hidden="true" className="hidden md:block absolute top-5 right-5 left-5 h-px bg-rule" />
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative">
                  <span className="bubble bubble-filled w-10 h-10 text-base relative bg-ink">{i + 1}</span>
                  <h3 className="mt-5 font-display font-semibold text-lg">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.85] text-ink-600 max-w-xs">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ المميزات ============ */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 scroll-mt-16">
          <div className="grid lg:grid-cols-[280px_1fr] gap-10 lg:gap-16">
            <div>
              <h2 className="font-display font-bold text-[24px] sm:text-[36px] leading-tight">
                مبني على مشاكل السنتر الحقيقية
              </h2>
              <p className="mt-4 text-[15px] leading-[1.85] text-ink-600">
                التصحيح اليدوي، الغش في القاعة، وأسئلة أولياء الأمور عن الدرجات. كل ميزة هنا بتحل واحدة منهم.
              </p>
            </div>

            <ul className="grid sm:grid-cols-2 border-t border-rule">
              {FEATURES.map((f, i) => (
                <li
                  key={f.title}
                  className={`py-7 border-b border-rule sm:px-6 ${i % 2 === 0 ? 'sm:pr-0 sm:border-l' : 'sm:pl-0'}`}
                >
                  <f.icon className="w-5 h-5 text-grade" strokeWidth={2} />
                  <h3 className="mt-3 font-display font-semibold text-[17px]">{f.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-[1.85] text-ink-600">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ البوابات ============ */}
        <section id="portals" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-24 scroll-mt-16">
          <div className="grid lg:grid-cols-3 gap-4">
            {/* المعلم */}
            <div className="lg:col-span-2 bg-ink text-white rounded-sheet p-7 sm:p-10 flex flex-col justify-between gap-10 min-h-[320px]">
              <div>
                <Users className="w-6 h-6 text-grade-400" />
                <h2 className="mt-5 font-display font-bold text-[22px] sm:text-[32px] leading-tight">للمعلم والسنتر</h2>
                <p className="mt-3 text-[16px] leading-[1.9] text-ink-300 max-w-lg">
                  امتحانات ومجموعات وطلاب في لوحة واحدة. تابع نتائج كل مجموعة، راجع الأوراق، وصدّر كشوف الدرجات الرسمية.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => navigate('/teacher/login')} className="btn btn-lg bg-grade text-white hover:bg-grade-400 hover:text-ink">
                  ادخل لوحة المعلم
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <span className="inline-flex items-center gap-1.5 text-sm text-ink-300">
                  <FileSpreadsheet className="w-4 h-4" /> كشوف إكسل جاهزة للسنتر
                </span>
              </div>
            </div>

            <div className="grid gap-4">
              {/* الطالب */}
              <div className="sheet p-7 flex flex-col justify-between gap-6">
                <div>
                  <GraduationCap className="w-6 h-6 text-grade" />
                  <h2 className="mt-4 font-display font-bold text-xl">للطالب</h2>
                  <p className="mt-2 text-[15px] leading-[1.85] text-ink-600">
                    حساب واحد لكل امتحاناتك عند كل مدرسينك، مع بنك أخطائك وشرحها.
                  </p>
                </div>
                <button onClick={() => navigate('/student/login')} className="btn-outline self-start">
                  ادخل بوابة الطالب
                </button>
              </div>

              {/* ولي الأمر */}
              <div className="sheet p-7">
                <MessageCircle className="w-6 h-6 text-grade" />
                <h2 className="mt-4 font-display font-bold text-xl">لولي الأمر</h2>
                <p className="mt-2 text-[15px] leading-[1.85] text-ink-600">
                  التقرير يوصلك على واتساب بعد التصحيح مباشرة. افتح الرابط وشوف الدرجة والمستوى.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ============ الفوتر ============ */}
      <footer className="border-t border-rule bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo size="xs" />
            <span className="text-sm text-ink-500">منصة الامتحانات والبابل شيت للسناتر المصرية</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-ink-500">
            <span>© {new Date().getFullYear()} كَنترول</span>
            <button
              onClick={() => navigate('/owner-portal')}
              className="btn-icon w-8 h-8 text-ink-300"
              aria-label="لوحة الإدارة"
              title="لوحة الإدارة"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
