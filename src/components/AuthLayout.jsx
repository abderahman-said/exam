import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Logo from './Logo';

const OPTIONS = ['أ', 'ب', 'ج', 'د'];
// أول صفوف ورقة إجابة، باقيها مقصوص من تحت
const SHEET_ROWS = [1, 3, 0, 2, 1];

/**
 * تخطيط صفحات الدخول الموحّد
 * aside: { title, body, points: [] }
 */
export default function AuthLayout({ title, description, badge, aside, children }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white grid grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
      <div className="contents lg:flex lg:flex-col">
        <header className="on-ink lg:[&_.btn-ghost]:text-ink-600 lg:[&_.btn-ghost:hover]:bg-ink-100 lg:[&_.btn-ghost:hover]:text-ink bg-ink lg:bg-transparent text-white lg:text-ink px-4 sm:px-8 h-16 flex items-center justify-between">
          <span className="lg:hidden"><Logo size="sm" variant="dark" /></span>
          <span className="hidden lg:inline-flex"><Logo size="sm" /></span>
          <button onClick={() => navigate('/')} className="btn-ghost btn-sm">
            <ArrowRight className="w-4 h-4" />
            الرئيسية
          </button>
        </header>

        <main className="flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 py-8 sm:py-12 animate-fade-in">
          <div className="w-full max-w-[400px]">
            {badge && <div className="mb-3">{badge}</div>}
            <h1 className="font-bold text-xl sm:text-2xl text-ink">{title}</h1>
            {description && <p className="mt-1.5 text-sm text-ink-600">{description}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </main>
      </div>

      <aside className="hidden lg:flex flex-col justify-between bg-ink text-white overflow-hidden">
        {aside && (
          <div className="px-12 pt-20">
            <h2 className="font-bold text-2xl">{aside.title}</h2>
            {aside.body && <p className="mt-3 text-base text-ink-200">{aside.body}</p>}
            {aside.points && (
              <ul className="mt-6 space-y-2 text-base text-ink-200">
                {aside.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            )}
          </div>
        )}
        <div className="mx-12 -mb-6 rounded-t-sheet bg-white px-8 pt-8 space-y-4" aria-hidden="true">
          {SHEET_ROWS.map((ans, i) => (
            <div key={i} className="flex items-center justify-between">
              <span className="text-base text-ink-500 tabular">{i + 1}</span>
              <span className="flex gap-4">
                {OPTIONS.map((o, oi) => (
                  <span key={o} className={`bubble w-10 h-10 text-base ${oi === ans ? (i === 2 ? 'bubble-right' : 'bubble-filled') : ''}`}>{o}</span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <div role="alert" className="note note-pen mb-5">{children}</div>;
}
