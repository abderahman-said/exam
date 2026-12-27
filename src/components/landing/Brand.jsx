import React from 'react';

/** لوجو كنترول بألوان الصفحة الرئيسية. باقي المنصة على components/Logo.jsx */
export default function Brand() {
  return (
    <a href="/" className="lp-brand" aria-label="كنترول، الصفحة الرئيسية">
      <svg width="32" height="32" viewBox="0.5 1 46.5 46.5" fill="none" aria-hidden="true">
        <g stroke="var(--lp-navy)" strokeWidth="4.5">
          <circle cx="36" cy="12" r="7.5" />
          <circle cx="12.5" cy="12" r="7.5" />
          <circle cx="36" cy="35.5" r="7.5" />
        </g>
        <circle cx="12.5" cy="35.5" r="11" fill="var(--lp-blue)" />
        <path d="M7.5 35.8l3.7 3.7 6.6-7.5" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      كنترول
    </a>
  );
}
