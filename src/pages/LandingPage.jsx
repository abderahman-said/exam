import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Lock, Menu, X } from 'lucide-react';
import Logo from '../components/Logo';
import Reveal from '../components/Reveal';
import PricingSection from '../components/PricingSection';
import DemoSheet from '../components/landing/DemoSheet';

const NAV_LINKS = [
  { href: '#how-it-works', label: 'طريقة العمل' },
  { href: '#features', label: 'المميزات' },
  { href: '#pricing', label: 'الأسعار' },
  { href: '#portals', label: 'الدخول' },
];

/* كل ميزة مكتوبة قدام المشكلة اللي بتحلها */
const ANSWERS = [
  ['قدامك 200 ورقة لازم يتصححوا الليلة', 'صوّر كل ورقة بموبايلك من غير سكانر. ولو الصورة مش واضحة أو النموذج مختلف، بيعرضها عليك تراجعها قبل ما الدرجة تتسجل.'],
  ['الطلبة بتنقل من بعض', 'امتحان واحد بيطلع 4 نماذج بترتيب أسئلة مختلف، والقطعة وأسئلتها بيفضلوا مع بعض.'],
  ['سؤال طلع غلط بعد الامتحان', 'ادّي درجته لكل الطلبة بضغطة، والمجاميع تتحسب من جديد من غير ما تعيد التصحيح.'],
  ['ولي الأمر بيسأل: ابني جاب كام؟', 'رابط بالدرجة وشهادة التقدير على واتساب، من غير ما ينزّل تطبيق أو يعمل حساب.'],
  ['طالب ماقدرش ييجي السنتر', 'يحل الامتحان أونلاين من موبايله، وانت بتشوف خرج من الصفحة كام مرة.'],
  ['الطالب مش فاهم غلط ليه', 'أخطاؤه متجمعة في مكان واحد، ويقدر يطلب شرح أي سؤال بالذكاء الاصطناعي.'],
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

  const startFree = () => navigate('/teacher/login?register');

  return (
    <div dir="rtl" className="min-h-screen bg-paper text-ink flex flex-col overflow-x-clip">

      <header className="on-ink sticky top-0 z-50 bg-ink text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo size="sm" variant="dark" />

          <nav className="hidden md:flex items-center gap-1" aria-label="أقسام الصفحة">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="btn-ghost btn-sm">{l.label}</a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/student/login')} className="btn-ghost btn-sm hidden sm:inline-flex">
              دخول الطالب
            </button>
            <button onClick={() => navigate('/teacher/login')} className="btn-outline btn-sm">
              دخول المعلم
            </button>
            <button
              className="btn-icon md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-white/10 px-4 py-3 flex flex-col gap-1 animate-fade-in">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="btn-ghost justify-start">
                {l.label}
              </a>
            ))}
            <button onClick={() => navigate('/student/login')} className="btn-ghost justify-start">دخول الطالب</button>
          </div>
        )}
      </header>

      <main className="flex-1">

        {/* ============ أول الصفحة: الورقة بتنزل من الكحلي على القسم اللي بعده ============ */}
        <section className="on-ink relative text-white">
          <div className="absolute inset-x-0 top-0 bottom-40 sm:bottom-32 lg:bottom-16 bg-ink" aria-hidden="true" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 lg:pt-20 grid lg:grid-cols-[1fr_minmax(0,460px)] gap-x-16 gap-y-10 lg:items-start">
            <div className="max-w-xl lg:pt-4 lg:pb-32">
              <h1 className="font-bold text-2xl sm:text-3xl lg:text-4xl">
                صحّح ورق السنتر بموبايلك، وابعت النتيجة لولي الأمر
              </h1>
              <p className="mt-5 text-base text-ink-200 max-w-lg">
                اطبع ورقة الإجابة، صوّرها بعد الامتحان، والدرجة تطلع لوحدها. وتقرير كل طالب يوصل لولي أمره على واتساب بضغطة.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <button onClick={startFree} className="btn-primary btn-lg">
                  ابدأ مجاناً
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button onClick={() => navigate('/student/login')} className="btn-outline btn-lg">أنا طالب</button>
              </div>

              <form onSubmit={handleQuickExam} className="mt-10 pt-6 border-t border-white/15">
                <label htmlFor="direct-code" className="block text-sm text-ink-200 mb-2">معاك كود امتحان من مدرسك؟</label>
                <div className="flex gap-2 max-w-md">
                  <input
                    id="direct-code"
                    type="text"
                    placeholder="45TFWG"
                    value={directCode}
                    onChange={(e) => setDirectCode(e.target.value)}
                    className="field flex-1 min-w-0 uppercase tracking-[0.12em] text-ink"
                    dir="ltr"
                    autoComplete="off"
                  />
                  <button type="submit" disabled={!directCode.trim()} className="btn-outline">ادخل الامتحان</button>
                </div>
              </form>
            </div>

            <DemoSheet />
          </div>
        </section>

        {/* ============ طريقة العمل ============ */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:pb-24 scroll-mt-16">
          <h2 className="font-bold text-xl sm:text-3xl">من المفتاح للنتيجة في 3 خطوات</h2>

          <ol className="mt-10 grid md:grid-cols-3 gap-10 md:gap-8">
            <Step n={1} title="اكتب المفتاح واطبع الورقة" body="سطر واحد زي «أ ب ج د» يكفي، وورقة الإجابة تطلع جاهزة للطباعة.">
              <KeyVisual />
            </Step>
            <Step n={2} delay={90} title="صوّر الورق بموبايلك" body="كل ورقة بتتصحح أول ما تصوّرها. ولو القراءة مش مؤكدة، تراجعها قبل ما الدرجة تتسجل.">
              <CameraVisual />
            </Step>
            <Step n={3} delay={180} title="ابعت النتيجة لولي الأمر" body="رابط تقرير لكل طالب على واتساب، وكشف درجات Excel للسنتر بضغطة.">
              <MessageVisual />
            </Step>
          </ol>
        </section>

        {/* ============ المميزات: المشكلة وقدامها الحل ============ */}
        <section id="features" className="bg-white border-y border-rule scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <h2 className="font-bold text-xl sm:text-3xl">معمول لمشاكل السنتر اللي بتقابلك كل أسبوع</h2>
            <dl className="mt-8 sm:mt-10 border-t border-rule">
              {ANSWERS.map(([problem, answer]) => (
                <div key={problem} className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-10 gap-y-1.5 py-6 border-b border-rule">
                  <dt className="font-bold text-base text-ink">{problem}</dt>
                  <dd className="text-sm text-ink-600 max-w-prose">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <PricingSection onStart={startFree} />

        {/* ============ الدخول ============ */}
        <section id="portals" className="on-ink bg-ink text-white scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-16">
            <div>
              <h2 className="font-bold text-xl sm:text-3xl">جرّبه على امتحان الأسبوع ده</h2>
              <p className="mt-3 text-base text-ink-200 max-w-md">الحساب المجاني من غير مدة ومن غير كارت بنك.</p>
              <button onClick={startFree} className="btn-primary btn-lg mt-6">
                ابدأ مجاناً
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
            <ul className="divide-y divide-white/15 border-y border-white/15">
              <Portal title="للمعلم والسنتر" body="امتحاناتك ومجموعاتك ونتايج طلابك في لوحة واحدة." action="ادخل لوحة المعلم" onClick={() => navigate('/teacher/login')} />
              <Portal title="للطالب" body="حساب واحد لكل امتحاناتك عند كل مدرسينك، ومعاه بنك أخطائك." action="ادخل حساب الطالب" onClick={() => navigate('/student/login')} />
              <Portal title="لولي الأمر" body="التقرير بيوصلك على واتساب. افتح الرابط وهتلاقي الدرجة، من غير حساب." />
            </ul>
          </div>
        </section>
      </main>

      <footer className="on-ink bg-ink text-ink-300 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs">
          <Logo size="xs" variant="dark" />
          <div className="flex items-center gap-2">
            <span>© {new Date().getFullYear()} كَنترول، منصة امتحانات للسناتر المصرية</span>
            <button onClick={() => navigate('/owner-portal')} className="btn-icon" aria-label="لوحة الإدارة" title="لوحة الإدارة">
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Step({ n, title, body, delay, children }) {
  return (
    <Reveal as="li" delay={delay}>
      <div className="h-44 rounded-sheet border border-rule bg-white overflow-hidden flex items-center justify-center" aria-hidden="true">
        {children}
      </div>
      <h3 className="mt-5 font-bold text-base">{n}. {title}</h3>
      <p className="mt-1 text-sm text-ink-600 max-w-sm">{body}</p>
    </Reveal>
  );
}

const OPTIONS = ['أ', 'ب', 'ج', 'د'];

function BubbleRows({ answers, tones = [] }) {
  return answers.map((ans, i) => (
    <span key={i} className="flex items-center gap-1.5">
      <span className="w-4 text-xs text-ink-500 tabular">{i + 1}</span>
      {OPTIONS.map((o, oi) => (
        <span key={o} className={`bubble w-6 h-6 text-xs ${oi === ans ? tones[i] || 'bubble-filled' : ''}`}>{o}</span>
      ))}
    </span>
  ));
}

function KeyVisual() {
  return (
    <div className="w-full px-6 space-y-3">
      <div className="h-10 rounded-lg border border-rule-strong px-3 flex items-center text-sm font-semibold tracking-[0.2em]">أ ج ب</div>
      <div className="flex flex-col items-center gap-2"><BubbleRows answers={[0, 2, 1]} /></div>
    </div>
  );
}

function CameraVisual() {
  const corner = 'absolute w-5 h-5 border-white';
  return (
    <div className="relative w-full h-full bg-ink flex items-center justify-center">
      <div className="rounded-md bg-white p-3 flex flex-col gap-2 -rotate-2">
        <BubbleRows answers={[0, 2, 3]} tones={['bubble-right', 'bubble-right', 'bubble-wrong']} />
      </div>
      <div className="absolute inset-4">
        <span className={`${corner} top-0 right-0 border-t-2 border-r-2`} />
        <span className={`${corner} top-0 left-0 border-t-2 border-l-2`} />
        <span className={`${corner} bottom-0 right-0 border-b-2 border-r-2`} />
        <span className={`${corner} bottom-0 left-0 border-b-2 border-l-2`} />
      </div>
      <span className="absolute bottom-3 w-10 h-10 rounded-full bg-grade text-white flex items-center justify-center"><Camera className="w-5 h-5" /></span>
    </div>
  );
}

function MessageVisual() {
  return (
    <div className="w-full px-6">
      <div className="rounded-lg rounded-tr-none bg-grade-100 p-4 text-sm text-ink">
        <p className="font-semibold">نتيجة عمر في امتحان الفيزياء</p>
        <p className="mt-1">الدرجة 18 من 20 (90%)</p>
        <p className="mt-2 font-medium text-grade-700 underline underline-offset-4">افتح التقرير</p>
      </div>
    </div>
  );
}

function Portal({ title, body, action, onClick }) {
  return (
    <li className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 className="font-bold text-base">{title}</h3>
        <p className="text-sm text-ink-200">{body}</p>
      </div>
      {action && <button onClick={onClick} className="btn-outline self-start sm:self-auto">{action}</button>}
    </li>
  );
}
