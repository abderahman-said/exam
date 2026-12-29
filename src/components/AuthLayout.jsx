import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Brand from './landing/Brand';
import AuthScene, { SceneStrip } from './AuthScene';
import './landing/landing.css';
import './auth.css';

// طرق الدخول بالترتيب من اليمين. كل واحدة ليها مشهدها في AuthScene
const TABS = [
  { id: 'teacher', to: '/teacher/login', label: 'معلم' },
  { id: 'student', to: '/student/login', label: 'طالب' },
  { id: 'code', to: '/student/login?code', label: 'كود امتحان' },
];

// المعلم والطالب صفحتين منفصلتين، فبنفتكر كنا فين علشان التنقل بينهم يكمّل حركته
let lastTab = null;

/**
 * تخطيط صفحات الدخول والتسجيل. tab: طريقة الدخول، ومعاها الشاشة بتتقسم فورم ومشهد متحرك.
 * من غيرها (تأكيد الاسم، الانضمام، الأدمن) الفورم بيبقى ورقة في النص.
 * action: رابط الهيدر { to, label }
 */
export default function AuthLayout({ title, description, tab, showTabs = true, caption, action = { to: '/', label: 'الرئيسية' }, children }) {
  const index = TABS.findIndex((t) => t.id === tab);
  // جاي منين: 1 من اليمين للشمال، -1 العكس، 0 أول فتحة
  const direction = useMemo(() => (lastTab === null || !tab ? 0 : Math.sign(index - lastTab)), [index, tab]);

  return (
    <div dir="rtl" className="lp lp-auth" data-split={tab ? true : undefined}>
      <div className="lp-auth-pane">
        <header className="lp-auth-header">
          <Brand />
          <Link to={action.to} className="lp-auth-action">{action.label}</Link>
        </header>

        <main className="lp-auth-main">
          <div className="lp-auth-head" key={title}>
            <h1>{title}</h1>
            {description && <p>{description}</p>}
            {tab && <SceneStrip scene={tab} />}
          </div>
          <div className="lp-auth-sheet">
            {tab && showTabs && <Tabs index={index} />}
            <div className="lp-auth-body" key={tab} style={{ '--from': `${direction * -28}px` }}>{children}</div>
          </div>
        </main>
      </div>

      {tab && (
        <aside className="lp-auth-side">
          <AuthScene key={tab} scene={tab} />
          {caption && <p key={caption}>{caption}</p>}
        </aside>
      )}
    </div>
  );
}

function Tabs({ index }) {
  // المؤشر بيبدأ من المكان القديم وبعدين يتزحلق للجديد
  const [at, setAt] = useState(lastTab ?? index);
  useEffect(() => {
    lastTab = index;
    const frame = requestAnimationFrame(() => setAt(index));
    return () => cancelAnimationFrame(frame);
  }, [index]);

  return (
    <nav className="lp-roles" aria-label="طريقة الدخول" style={{ '--at': at }}>
      {TABS.map((t, i) => (
        <Link key={t.id} to={t.to} replace aria-current={i === index ? 'page' : undefined} data-on={i === at || undefined}>{t.label}</Link>
      ))}
    </nav>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <p role="alert" className="lp-auth-error">{children}</p>;
}

/** زرار الفورم. وقت الانتظار فقاعاته بتتظلل ورا بعض */
export function SubmitButton({ loading, busy, children }) {
  return (
    <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
      {loading ? <>{busy}<span className="lp-busy" aria-hidden="true"><i /><i /><i /></span></> : children}
    </button>
  );
}

/** خانة في الفورم زي سؤال في ورقة الإجابة: فقاعتها بتتظلل لما الخانة تكمل */
export function AuthField({ id, letter, label, done, hint, error, children }) {
  return (
    <div className="lp-field" data-error={error ? true : undefined}>
      <label htmlFor={id}>
        <i aria-hidden="true" data-on={done || undefined}>{letter}</i>
        {label}
      </label>
      {children}
      {error ? <p id={`${id}-note`} className="lp-field-error">{error}</p> : hint && <div id={`${id}-note`} className="field-hint">{hint}</div>}
    </div>
  );
}
