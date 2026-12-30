import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import Brand from './Brand';

const SECTIONS = [
  ['#how-it-works', 'طريقة العمل'],
  ['#video', 'فيديو الشرح'],
  ['#features', 'المميزات'],
  ['#pricing', 'الأسعار'],
  ['#faq', 'أسئلة'],
];
const LOGINS = [
  ['/teacher/login', 'دخول المعلم'],
  ['/student/login', 'دخول الطالب'],
];

/** قايمة بتقفل بـ Escape أو لما تدوس براها */
function useDisclosure() {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return { open, setOpen, box, button };
}

export default function Header() {
  const login = useDisclosure();
  const menu = useDisclosure();
  const home = useLocation().pathname === '/' ? '' : '/'; // الأقسام في الصفحة الرئيسية بس

  return (
    <header className="lp-sky">
      <div className="lp-wrap lp-header">
        <Brand />

        <nav className="lp-nav" aria-label="أقسام الصفحة">
          {SECTIONS.map(([href, label]) => <a key={href} href={home + href}>{label}</a>)}
        </nav>

        <div className="lp-header-end">
          <div ref={login.box} className="lp-login">
            <button
              ref={login.button}
              type="button"
              className="lp-login-button"
              aria-expanded={login.open}
              aria-controls="login-options"
              onClick={() => login.setOpen((v) => !v)}
            >
              دخول
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </button>
            <ul id="login-options" className="lp-pop" data-open={login.open}>
              {LOGINS.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}
            </ul>
          </div>

          <Link to="/teacher/login?register" className="lp-btn lp-btn-navy lp-btn-sm">ابدأ مجاناً</Link>

          <div ref={menu.box} className="lp-menu">
            <button
              ref={menu.button}
              type="button"
              className="lp-menu-button"
              aria-expanded={menu.open}
              aria-controls="mobile-menu"
              aria-label={menu.open ? 'اقفل القايمة' : 'افتح القايمة'}
              onClick={() => menu.setOpen((v) => !v)}
            >
              <span className="lp-burger" aria-hidden="true"><i /><i /><i /></span>
            </button>
            <nav id="mobile-menu" className="lp-pop" aria-label="القايمة" data-open={menu.open}>
              {SECTIONS.map(([href, label]) => <a key={href} href={home + href} onClick={() => menu.setOpen(false)}>{label}</a>)}
              <hr />
              {LOGINS.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
