import React, { startTransition, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '../components/Logo';
import PaperStory from '../components/landing/PaperStory';
import '../components/landing/landing.css';

const NAV_LINKS = [
  { href: '#how-it-works', label: 'طريقة العمل' },
  { href: '#features', label: 'المميزات' },
  { href: '#try', label: 'جرّب' },
  { href: '#pricing', label: 'الأسعار' },
  { href: '#faq', label: 'أسئلة' },
];

// تقليل الحركة، أو موبايل بالعرض: المشهد مايبقاش ليه مكان
const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce), (max-height: 520px)').matches;

// لو الخط وصل بعد الأقسام المتصفح بيرتّب الصفحة كلها من الأول، فبنستناه شوية
function fontsReady() {
  const weights = [400, 500, 600, 700].map((w) => document.fonts.load(`${w} 1em "IBM Plex Sans Arabic"`, 'أب12'));
  return Promise.race([Promise.allSettled(weights), new Promise((done) => setTimeout(done, 1200))]);
}

/** بيشغّل جزء من motion.js لما ready تبقى true، وبيقفله لوحده. ولو الملف ماوصلش الصفحة بتفضل ثابتة */
function useMotion(part, ready, root, setStill) {
  useEffect(() => {
    if (!ready) return undefined;
    let stop;
    let left = false;
    import('../components/landing/motion')
      .then((m) => { if (!left) stop = m[part](root.current); })
      .catch(() => setStill(true));
    return () => {
      left = true;
      stop?.();
    };
  }, [part, ready, root, setStill]);
}

export default function LandingPage() {
  const navigate = useNavigate();
  const root = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [still, setStill] = useState(prefersStill);
  const [rest, setRest] = useState(null);
  const [restFailed, setRestFailed] = useState(false);

  // أول الصفحة بيظهر لوحده، وبعده على طول باقي الأقسام
  useEffect(() => {
    let left = false;
    Promise.all([import('../components/landing/Sections'), fontsReady()])
      .then(([m]) => { if (!left) startTransition(() => setRest({ Sections: m.default })); })
      .catch(() => { setRestFailed(true); setStill(true); });
    return () => { left = true; };
  }, []);

  // ولو فيه #قسم في الرابط بننزل عليه
  useEffect(() => {
    if (rest && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, [rest]);

  // المشهد بيتحرك أول ما ملفه يوصل، والأقسام اللي تحت لما تتحط في الصفحة
  useMotion('startStory', !still, root, setStill);
  useMotion('startSections', !still && Boolean(rest), root, setStill);

  const startFree = () => navigate('/teacher/login?register');

  return (
    <div ref={root} dir="rtl" className="min-h-screen bg-paper text-ink flex flex-col overflow-x-clip">
      <header className="on-ink bg-ink text-white sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo size="sm" variant="dark" />

          <nav className="hidden md:flex items-center gap-1" aria-label="أقسام الصفحة">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="btn-ghost btn-sm">{l.label}</a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/student/login')} className="btn-ghost btn-sm hidden sm:inline-flex">دخول الطالب</button>
            <button onClick={() => navigate('/teacher/login')} className="btn-outline btn-sm">دخول المعلم</button>
            <button onClick={startFree} className="btn-primary btn-sm hidden lg:inline-flex">ابدأ مجاناً</button>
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
          <div className="md:hidden absolute inset-x-0 top-full bg-ink border-t border-white/15 px-3 py-3 flex flex-col gap-1 animate-fade-in">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="btn-ghost justify-start">{l.label}</a>
            ))}
            <button onClick={() => navigate('/student/login')} className="btn-ghost justify-start">دخول الطالب</button>
          </div>
        )}
      </header>

      <main className="flex-1">
        <PaperStory still={still} onStart={startFree} onEnterCode={(code) => navigate(`/student/exam/${code}`)} />

        {rest ? <rest.Sections onStart={startFree} /> : null}
      </main>

      {restFailed && (
        <p role="alert" className="bg-white px-5 py-10 text-center text-base">باقي الصفحة ماظهرش. حدّث الصفحة أو راجع اتصال الإنترنت.</p>
      )}
    </div>
  );
}
