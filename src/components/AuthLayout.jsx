import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Logo from './Logo';
import { BubbleDecor } from './AppShell';

const OPTIONS = ['أ', 'ب', 'ج', 'د'];
// صفوف ورقة إجابة زخرفية للوحة الجانبية
const DECOR = [1, 3, 0, 2, 2, 1, 3, 0, 1, 2];

/**
 * تخطيط صفحات الدخول الموحّد
 * aside: { title, body, points: [] }
 */
export default function AuthLayout({ title, description, badge, aside, children }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-paper grid lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      {/* النموذج — على الموبايل: رأس كحلي منحني والنموذج كارت أبيض فوقه */}
      <div className="flex flex-col">
        <div className="relative overflow-hidden bg-ink text-white lg:bg-transparent lg:text-ink rounded-b-[32px] lg:rounded-none px-5 sm:px-10 pt-4 lg:pt-6 pb-16 lg:pb-0">
          <div className="lg:hidden"><BubbleDecor /></div>
          <div className="relative flex items-center justify-between">
            <span className="lg:hidden"><Logo size="sm" variant="dark" /></span>
            <span className="hidden lg:inline-flex"><Logo size="sm" /></span>
            <button
              onClick={() => navigate('/')}
              className="btn btn-sm text-ink-200 hover:text-white hover:bg-white/10 lg:text-ink-600 lg:hover:text-ink lg:hover:bg-ink-100"
            >
              <ArrowRight className="w-4 h-4" />
              الرئيسية
            </button>
          </div>
          <div className="hero-band relative lg:hidden mt-8">
            {badge && <div className="mb-3">{badge}</div>}
            <h1 className="font-display font-bold text-[28px] leading-tight text-white">{title}</h1>
            {description && <p className="mt-2 text-[15px] leading-[1.8] text-ink-300">{description}</p>}
          </div>
        </div>

        <div className="flex-1 flex items-start lg:items-center justify-center px-4 sm:px-10 -mt-10 lg:mt-0 pb-10 lg:py-10">
          <div className="relative w-full max-w-[400px] bg-white lg:bg-transparent rounded-3xl lg:rounded-none p-5 sm:p-7 lg:p-0 border border-rule lg:border-0 shadow-lift lg:shadow-none">
            <div className="hidden lg:block mb-8">
              {badge && <div className="mb-4">{badge}</div>}
              <h1 className="font-display font-bold text-[28px] leading-tight text-ink">{title}</h1>
              {description && <p className="mt-2 text-[15px] leading-[1.8] text-ink-600">{description}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>

      {/* اللوحة الجانبية */}
      <aside className="hidden lg:flex relative overflow-hidden bg-ink text-white flex-col justify-between p-12">
        <ol className="absolute -left-10 top-10 opacity-[0.12] space-y-4 pointer-events-none" aria-hidden="true">
          {DECOR.map((ans, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="font-display text-sm w-6 text-left tabular">{i + 1}</span>
              {OPTIONS.map((o, oi) => (
                <span
                  key={o}
                  className={`w-9 h-9 rounded-full border-2 border-white flex items-center justify-center font-display text-sm ${
                    oi === ans ? 'bg-white text-ink' : ''
                  }`}
                >
                  {o}
                </span>
              ))}
            </li>
          ))}
        </ol>

        <div />
        {aside && (
          <div className="relative max-w-sm">
            <h2 className="font-display font-bold text-[28px] leading-snug">{aside.title}</h2>
            {aside.body && <p className="mt-3 text-[15px] leading-[1.9] text-ink-300">{aside.body}</p>}
            {aside.points && (
              <ul className="mt-8 space-y-3">
                {aside.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[15px] text-ink-200">
                    <span className="mt-1.5 w-3 h-3 rounded-full bg-grade-400 shrink-0" aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="mb-5 px-4 py-3 rounded-xl bg-pen-100 text-pen text-sm leading-relaxed">
      {children}
    </div>
  );
}
