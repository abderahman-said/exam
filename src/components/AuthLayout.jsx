import React from 'react';
import { Link } from 'react-router-dom';
import Brand from './landing/Brand';
import './landing/landing.css';
import './auth.css';

/**
 * تخطيط صفحات الدخول والتسجيل، بنفس شكل الصفحة الرئيسية: العنوان على السماوي والفورم في ورقة بيضا.
 * art: رسمة جنب الفورم على الشاشة الكبيرة، وcaption جملة تحتها. من غيرهم الفورم بيبقى في النص
 * action: رابط الهيدر { to, label }
 */
export default function AuthLayout({ title, description, art: Art, caption, action = { to: '/', label: 'الرئيسية' }, children }) {
  return (
    <div dir="rtl" className="lp lp-auth">
      <header className="lp-wrap lp-header">
        <Brand />
        <Link to={action.to} className="lp-auth-action">{action.label}</Link>
      </header>

      <main className="lp-wrap lp-auth-main" data-solo={!Art || undefined}>
        <div className="lp-auth-head">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        <div className="lp-auth-sheet">{children}</div>
        {Art && (
          <div className="lp-auth-side">
            <Art />
            {caption && <p>{caption}</p>}
          </div>
        )}
      </main>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <p role="alert" className="lp-auth-error">{children}</p>;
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

/** معلم ولا طالب: اللي دخل الصفحة الغلط ينقل بدوسة */
export function RoleSwitch({ role }) {
  return (
    <nav className="lp-roles" aria-label="نوع الحساب">
      <Link to="/teacher/login" replace aria-current={role === 'teacher' ? 'page' : undefined}>معلم</Link>
      <Link to="/student/login" replace aria-current={role === 'student' ? 'page' : undefined}>طالب</Link>
    </nav>
  );
}
