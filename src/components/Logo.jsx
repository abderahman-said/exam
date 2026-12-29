import React from 'react';

// علامة كَنترول: أربع فقاعات من ورقة الإجابة، واحدة متظللة صح. public/icon.svg نسخة مبسطة للحجم الصغير
const SIZES = {
  xs: { mark: 24, text: 'text-base', gap: 'gap-2' },
  sm: { mark: 30, text: 'text-lg', gap: 'gap-2' },
  md: { mark: 34, text: 'text-xl', gap: 'gap-2' },
  lg: { mark: 44, text: 'text-2xl', gap: 'gap-2.5' },
  xl: { mark: 54, text: 'text-3xl', gap: 'gap-3' },
};

export function LogoMark({ size = 26, onDark = false, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0.5 1 46.5 46.5" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <g stroke={onDark ? '#fff' : 'var(--logo-ring, #03243F)'} strokeWidth="4.5">
        <circle cx="36" cy="12" r="7.5" />
        <circle cx="12.5" cy="12" r="7.5" />
        <circle cx="36" cy="35.5" r="7.5" />
      </g>
      <circle cx="12.5" cy="35.5" r="11" fill={onDark ? 'var(--logo-dot-dark, #3DB592)' : 'var(--logo-dot, #027F5E)'} />
      <path d="M7.5 35.8l3.7 3.7 6.6-7.5" stroke={onDark ? 'var(--logo-tick-dark, #03243F)' : '#fff'} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ size = 'md', variant = 'light', showText = true, asLink = true, className = '' }) {
  const s = SIZES[size] || SIZES.md;
  const onDark = variant === 'dark';

  const content = (
    <>
      <LogoMark size={s.mark} onDark={onDark} />
      {showText && (
        <span className={`font-bold leading-none ${s.text} ${onDark ? 'text-white' : 'text-ink'}`}>
          كَنترول
        </span>
      )}
    </>
  );

  const classes = `inline-flex items-center ${s.gap} select-none rounded-lg min-h-9 ${className}`;

  if (!asLink) {
    return <span className={classes} aria-label="كَنترول">{content}</span>;
  }

  return (
    <a href="/" className={classes} aria-label="كَنترول، الصفحة الرئيسية">
      {content}
    </a>
  );
}
