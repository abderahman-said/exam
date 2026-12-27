import React, { useEffect, useMemo, useRef, useState } from 'react';

const OPTIONS = ['أ', 'ب', 'ج', 'د'];
const LATIN = { a: 0, b: 1, c: 2, d: 3 };
const ARABIC = { 'أ': 0, 'ا': 0, 'إ': 0, 'ب': 1, 'ج': 2, 'د': 3 };
const MAX_Q = 10;

function parseKey(raw) {
  return raw
    .trim()
    .split(/[\s,،-]+/)
    .filter(Boolean)
    .slice(0, MAX_Q)
    .map((t) => {
      const c = t.trim().toLowerCase();
      if (c in LATIN) return LATIN[c];
      if (c in ARABIC) return ARABIC[c];
      return null;
    });
}

// إجابات طالب افتراضية لعرض التصحيح
const SAMPLE_STUDENT = [0, 1, 1, 3, 1, 0, 2, 0, 2, 1];
const SCAN_AT = 500;
const SCAN_MS = 1300;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * ورقة إجابة حقيقية في أول الصفحة: بتتصور وتتصحح مرة واحدة لوحدها،
 * والزائر يقدر يكتب مفتاحه أو يبدّل بين المفتاح وورقة الطالب.
 */
export default function DemoSheet() {
  const [rawKey, setRawKey] = useState('أ ب ج د ب أ ج د');
  const [mode, setMode] = useState(() => (reducedMotion() ? 'graded' : 'key')); // 'key' | 'graded'
  const [scanning, setScanning] = useState(false);
  const timers = useRef([]);
  const card = useRef(null);
  const seen = useRef(null);

  const stopDemo = () => {
    seen.current?.disconnect();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setScanning(false);
  };

  useEffect(() => {
    if (reducedMotion()) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      timers.current = [
        setTimeout(() => setScanning(true), SCAN_AT),
        setTimeout(() => {
          setScanning(false);
          setMode('graded');
        }, SCAN_AT + SCAN_MS),
      ];
    }, { threshold: 0.6 });
    io.observe(card.current);
    seen.current = io;
    return () => {
      io.disconnect();
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const key = useMemo(() => parseKey(rawKey), [rawKey]);
  const validCount = key.filter((k) => k !== null).length;
  const graded = key.map((k, i) => ({ key: k, student: SAMPLE_STUDENT[i] }));
  const score = graded.filter((g) => g.key !== null && g.key === g.student).length;

  const show = (next) => {
    stopDemo();
    setMode(next);
  };

  return (
    <div ref={card} className="relative bg-white text-ink rounded-sheet shadow-lift">
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <p className="font-bold text-base truncate">فيزياء، الوحدة الثالثة</p>
          <p className="text-xs text-ink-500">الصف الثالث الثانوي، مجموعة السبت</p>
        </div>
        <div role="tablist" aria-label="طريقة العرض" className="segmented shrink-0">
          <button type="button" role="tab" aria-selected={mode === 'key'} onClick={() => show('key')}>المفتاح</button>
          <button type="button" role="tab" aria-selected={mode === 'graded'} onClick={() => show('graded')}>ورقة طالب</button>
        </div>
      </div>

      <div className="px-5 pt-4">
        <label htmlFor="hero-key" className="field-label">جرّب تكتب مفتاح إجابة</label>
        <div className="relative">
          <input
            id="hero-key"
            type="text"
            value={rawKey}
            onChange={(e) => { stopDemo(); setRawKey(e.target.value); }}
            className="field tracking-[0.2em] pl-20"
            placeholder="أ ب ج د أو a b c d"
            autoComplete="off"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-500 tabular">
            {validCount} {validCount === 1 ? 'سؤال' : 'أسئلة'}
          </span>
        </div>
      </div>

      <div className="relative mt-4 overflow-hidden">
        <ol
          className="ruled px-5 grid grid-cols-1 min-[400px]:grid-cols-2 min-[400px]:grid-flow-col gap-x-8 min-[400px]:[grid-template-rows:repeat(var(--rows),auto)]"
          style={{ '--rows': Math.max(1, Math.ceil(key.length / 2)) }}
          aria-label="معاينة ورقة الإجابة"
        >
          {key.length === 0 && <li className="h-8 text-sm text-ink-500 col-span-2">اكتب أول إجابة وهتظهر هنا.</li>}
          {graded.map((g, i) => (
            <li key={i} className="flex items-center justify-between h-8">
              <span className="text-xs text-ink-500 tabular w-6">{i + 1}</span>
              <span className="flex items-center gap-2">
                {OPTIONS.map((opt, oi) => {
                  let cls = '';
                  if (mode === 'key') {
                    if (g.key === oi) cls = 'bubble-filled animate-bubble-fill';
                  } else if (g.student === oi) {
                    cls = `${g.key === oi ? 'bubble-right' : 'bubble-wrong'} animate-bubble-fill`;
                  } else if (g.key === oi) {
                    cls = 'border-grade text-grade border-dashed';
                  }
                  return (
                    <span
                      key={`${mode}-${opt}`}
                      className={`bubble w-6 h-6 text-xs ${cls}`}
                      style={cls.includes('animate') ? { animationDelay: `${i * 45}ms` } : undefined}
                    >
                      {opt}
                    </span>
                  );
                })}
              </span>
            </li>
          ))}
        </ol>
        {scanning && <span aria-hidden="true" className="absolute inset-0 animate-scan border-b-2 border-grade bg-grade/10" />}
      </div>

      <div className="relative flex items-center justify-between gap-3 px-5 min-h-[72px]">
        {mode === 'key' ? (
          <p className="text-sm text-ink-600">
            {scanning ? 'بيقرا الورقة…' : validCount > 0 ? 'المفتاح جاهز. اطبع الورقة أو انشر الامتحان أونلاين.' : 'استخدم الحروف أ ب ج د أو a b c d.'}
          </p>
        ) : (
          <>
            <p className="text-xs text-ink-600">الغلط بالأحمر، والدايرة المنقّطة هي الإجابة الصح.</p>
            <span
              key={score}
              className="shrink-0 inline-flex items-baseline gap-1 font-bold text-pen border-2 border-pen rounded-full px-4 py-1 tabular animate-stamp"
              aria-label={`الدرجة ${score} من ${validCount}`}
            >
              <span className="text-xl">{score}</span>
              <span className="text-sm">من {validCount}</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}
