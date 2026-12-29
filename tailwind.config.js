/** @type {import('tailwindcss').Config} */

// كَنترول — نظام التصميم
// ink   : حبر الورقة (كحلي اللوجو)         — النصوص والقائمة الجانبية
// brand : الإجراء الأساسي والاختيار والروابط
// grade : لون التظليل الصحيح (أخضر اللوجو) — الإجابة الصح والحاجة اللي تمت
// pen   : قلم التصحيح الأحمر                 — الأخطاء والحذف فقط
// warn  : قلم التحديد                        — محتاج انتباه أو مراجعة
// paper / rule : خلفية الورقة وخطوط الكراسة — الخلفية والحدود
const fontStack = ['"IBM Plex Sans Arabic"', 'system-ui', '-apple-system', '"Segoe UI"', 'Tahoma', 'sans-serif'];

// قيم ink وbrand وpaper وrule في index.css، علشان صفحات المدرس والطالب تغيّرها (components/theme.css)
const tone = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    // مقياس واحد من 8 درجات لكل المنصة. ما تستخدمش مقاس بالبكسل جوه الشاشات.
    fontSize: {
      xs: ['0.8125rem', { lineHeight: '1.25rem' }],    // 13 — تفاصيل ثانوية وشارات
      sm: ['0.9375rem', { lineHeight: '1.5rem' }],     // 15 — النص الأساسي في اللوحات
      base: ['1.0625rem', { lineHeight: '1.75rem' }],  // 17 — نص الموقع وعناوين الكروت
      lg: ['1.25rem', { lineHeight: '1.875rem' }],     // 20 — عناوين الأقسام
      xl: ['1.5rem', { lineHeight: '2.125rem' }],      // 24 — عنوان الصفحة على الموبايل
      '2xl': ['1.875rem', { lineHeight: '2.5rem' }],   // 30 — عنوان الصفحة
      '3xl': ['2.375rem', { lineHeight: '3.125rem' }], // 38 — عناوين الموقع
      '4xl': ['3.25rem', { lineHeight: '4.125rem' }],  // 52 — العنوان الرئيسي
    },
    // 3 درجات بس: عنصر صغير، زرار وحقل، سطح
    borderRadius: {
      none: '0',
      sm: '4px',
      md: '6px',
      DEFAULT: '6px',
      lg: '10px',
      xl: '10px',
      '2xl': '16px',
      '3xl': '16px',
      sheet: 'var(--r-sheet)',
      full: '9999px',
    },
    // الظل للحاجة اللي طايرة فوق الصفحة بس (نافذة، قائمة، ورقة الهيرو)
    boxShadow: {
      none: 'none',
      lift: '0 2px 4px rgba(3, 36, 63, 0.06), 0 18px 40px -16px rgba(3, 36, 63, 0.28)',
      bar: '0 -1px 0 #D9E2DF',
    },
    extend: {
      fontFamily: {
        sans: fontStack,
        display: fontStack,
        mono: fontStack,
      },
      colors: {
        ink: { DEFAULT: tone('ink-900'), ...Object.fromEntries([900, 800, 700, 600, 500, 400, 300, 200, 100].map((n) => [n, tone(`ink-${n}`)])) },
        brand: { DEFAULT: tone('brand-500'), 700: tone('brand-700'), 600: tone('brand-600'), 300: tone('brand-300') },
        grade: {
          DEFAULT: '#027F5E',
          700: '#01543E',
          600: '#026B4F',
          500: '#027F5E',
          400: '#3DB592',
          300: '#7FD3B8',
          200: '#BFE6D8',
          100: '#E0F3EC',
          50: '#F1FAF6',
        },
        pen: {
          DEFAULT: '#C8372D',
          700: '#9A251D',
          200: '#F1C5C0',
          100: '#FCEDEB',
        },
        warn: {
          DEFAULT: '#A56C08',
          700: '#74490A',
          600: '#A56C08',
          400: '#E0A72E',
          300: '#EFC868',
          200: '#F5DFA8',
          100: '#FCF0D0',
          50: '#FFFAEE',
        },
        paper: tone('paper'),
        rule: { DEFAULT: tone('rule'), strong: tone('rule-strong') },
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
      keyframes: {
        'bubble-fill': {
          '0%': { transform: 'scale(0.7)' },
          '70%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)' },
        },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        pop: {
          from: { opacity: '0', transform: 'translateY(8px) scale(0.985)' },
          to: { opacity: '1', transform: 'none' },
        },
        scan: { from: { transform: 'translateY(-100%)' }, to: { transform: 'translateY(0)' } },
        stamp: {
          '0%': { opacity: '0', transform: 'rotate(-6deg) scale(1.7)' },
          '100%': { opacity: '1', transform: 'rotate(-6deg) scale(1)' },
        },
      },
      animation: {
        'bubble-fill': 'bubble-fill 280ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'fade-in': 'fade-in 180ms ease-out backwards',
        pop: 'pop 200ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards',
        scan: 'scan 1300ms linear both',
        stamp: 'stamp 260ms cubic-bezier(0.3, 1.3, 0.5, 1) both',
      },
    },
  },
  plugins: [],
};
