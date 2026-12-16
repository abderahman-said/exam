/** @type {import('tailwindcss').Config} */

// كَنترول — Design tokens (v2 "Bubble sheet")
// ink   : حبر الورقة (كحلي اللوجو)         — النصوص والشريط الجانبي
// grade : لون التظليل الصحيح (أخضر اللوجو) — الإجراءات الأساسية والفقاعات المظللة
// paper : خلفية الورقة الباردة              — خلفية التطبيق
// rule  : خطوط الكراسة                      — الحدود والفواصل
// pen   : قلم التصحيح الأحمر                 — الأخطاء والحذف فقط
const bodyStack = ['"IBM Plex Sans Arabic"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'];

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // الخط العربي يحتاج حجماً أكبر من اللاتيني ليبقى مقروءاً: أصغر نص ثانوي 13px
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
      },
      fontFamily: {
        sans: bodyStack,
        // الاسم القديم محفوظ حتى تستفيد كل الشاشات الداخلية من الخط الجديد تلقائياً
        cairo: bodyStack,
        display: ['Alexandria', ...bodyStack],
      },
      colors: {
        ink: {
          DEFAULT: '#03243F',
          900: '#03243F',
          800: '#0A3153',
          700: '#183F63',
          600: '#3A5C7C',
          500: '#62809B',
          400: '#8FA6BA',
          300: '#BCCAD6',
          200: '#DCE4EB',
          100: '#EEF2F6',
        },
        grade: {
          DEFAULT: '#02936C',
          700: '#01694D',
          600: '#027D5C',
          500: '#02936C',
          400: '#3DB592',
          300: '#7FD3B8',
          200: '#BFE6D8',
          100: '#E3F4EE',
          50: '#F1FAF6',
        },
        paper: '#F4F7F6',
        rule: {
          DEFAULT: '#D9E2DF',
          strong: '#C3D0CC',
        },
        pen: {
          DEFAULT: '#C8372D',
          100: '#FBE9E7',
        },
        brand: {
          50: '#effbf7',
          100: '#d6f5eb',
          200: '#b0ecda',
          300: '#79dec2',
          400: '#3dc7a4',
          500: '#02936c',
          600: '#027d5c',
          700: '#03644b',
          800: '#05503d',
          900: '#064234',
        },
        navy: {
          50: '#f0f5fa',
          100: '#dbe5f0',
          200: '#bccfe3',
          300: '#94b2d1',
          400: '#648eb9',
          500: '#4170a0',
          600: '#305885',
          700: '#27476c',
          800: '#063154',
          900: '#03243f',
          950: '#02182b',
        },
      },
      boxShadow: {
        // كانت مستخدمة في الكود دون تعريف في Tailwind 3
        '2xs': '0 1px 0 rgba(3, 36, 63, 0.04)',
        xs: '0 1px 2px rgba(3, 36, 63, 0.06)',
        lift: '0 1px 2px rgba(3, 36, 63, 0.06), 0 8px 24px -12px rgba(3, 36, 63, 0.18)',
        nav: '0 -10px 30px -14px rgba(3, 36, 63, 0.28)',
        fab: '0 10px 22px -8px rgba(2, 147, 108, 0.65)',
      },
      borderRadius: {
        sheet: '14px',
      },
      keyframes: {
        'bubble-fill': {
          '0%': { transform: 'scale(0.4)', opacity: '0' },
          '70%': { transform: 'scale(1.08)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'bubble-fill': 'bubble-fill 320ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
      },
    },
  },
  plugins: [],
}
