import React from 'react';

// علامة كَنترول: فقاعة إجابة مظللة بعلامة صح + الاسم بخط Alexandria
const SIZES = {
  xs: { mark: 22, text: 'text-[17px]', gap: 'gap-1.5' },
  sm: { mark: 26, text: 'text-[20px]', gap: 'gap-2' },
  md: { mark: 30, text: 'text-[23px]', gap: 'gap-2' },
  lg: { mark: 40, text: 'text-[30px]', gap: 'gap-2.5' },
  xl: { mark: 54, text: 'text-[40px]', gap: 'gap-3' },
};

export function LogoMark({ size = 26, onDark = false, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="16" cy="16" r="14.5" fill="none" stroke={onDark ? '#3DB592' : '#02936C'} strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="11" fill={onDark ? '#3DB592' : '#02936C'} />
      <path d="M11.2 16.3l3.2 3.2 6.4-6.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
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
        <span className={`font-display font-bold leading-none ${s.text} ${onDark ? 'text-white' : 'text-ink'}`}>
          كَنترول
        </span>
      )}
    </>
  );

  const classes = `inline-flex items-center ${s.gap} select-none rounded-lg ${className}`;

  if (!asLink) {
    return <span className={classes} aria-label="كَنترول">{content}</span>;
  }

  return (
    <a href="/" className={classes} aria-label="كَنترول — الصفحة الرئيسية">
      {content}
    </a>
  );
}
