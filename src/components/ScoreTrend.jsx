import React, { useEffect, useRef, useState } from 'react';

const HEIGHT = 200;
const PAD = { top: 22, bottom: 28, start: 40, end: 16 };
const MAX_POINTS = 12;
const dayLabel = (date) => new Date(date).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' });

/**
 * درجات الطالب قدام متوسط المجموعة، من أقدم امتحان على اليمين لأحدث واحد على الشمال.
 * الجدول اللي تحته في الصفحة فيه نفس الأرقام
 */
export default function ScoreTrend({ exams }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const points = exams.slice(0, MAX_POINTS).reverse(); // الأقدم الأول
  const right = width - PAD.start;
  const step = points.length > 1 ? (right - PAD.end) / (points.length - 1) : 0;
  const x = (i) => right - i * step;
  const y = (value) => PAD.top + (1 - value / 100) * (HEIGHT - PAD.top - PAD.bottom);
  const line = (key) => {
    let started = false;
    return points.map((p, i) => {
      if (p[key] === null) { started = false; return ''; }
      const command = `${started ? 'L' : 'M'}${x(i)},${y(p[key])}`;
      started = true;
      return command;
    }).join('');
  };
  const hasClass = points.some((p) => p.classAverage !== null);
  const last = points.length - 1;
  const shown = active === null ? null : points[active];

  const pick = (e) => {
    const { left } = box.current.getBoundingClientRect();
    const i = Math.round((right - (e.clientX - left)) / step);
    setActive(Math.min(last, Math.max(0, i)));
  };
  const onKey = (e) => {
    const move = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? last + (move > 0 ? -1 : 1)) + move)));
  };

  return (
    <div>
      {hasClass && (
        <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-700">
          <li className="flex items-center gap-2"><span className="w-5 h-0.5 bg-grade" aria-hidden="true" />الطالب</li>
          <li className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-ink-400" aria-hidden="true" />متوسط اللي امتحنوا</li>
        </ul>
      )}
      <div
        ref={box}
        role="group"
        aria-label={`تطوّر الدرجات في آخر ${points.length} امتحانات. اتنقّل بالأسهم`}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        className="relative rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-grade"
        style={{ height: HEIGHT, touchAction: 'pan-y' }}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden="true" className="block">
            {[0, 50, 100].map((value) => (
              <g key={value}>
                <line x1={PAD.end} x2={right} y1={y(value)} y2={y(value)} className="stroke-rule" strokeWidth="1" />
                <text x={width} y={y(value) + 4} direction="ltr" textAnchor="end" className="fill-ink-500 text-xs tabular">{value}%</text>
              </g>
            ))}
            {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="stroke-ink-300" strokeWidth="1" />}
            {hasClass && <path d={line('classAverage')} fill="none" className="stroke-ink-400" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />}
            <path d={line('percentage')} fill="none" className="stroke-grade" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <circle key={p.attemptId} cx={x(i)} cy={y(p.percentage)} r={active === i ? 6 : 4.5} className="fill-grade stroke-white" strokeWidth="2" />
            ))}
            {active === null && (
              <text x={x(last)} y={y(points[last].percentage) + (points[last].classAverage > points[last].percentage && y(points[last].percentage) < HEIGHT - PAD.bottom - 24 ? 20 : -10)} direction="ltr" textAnchor="start" className="fill-ink stroke-white text-xs font-bold tabular" strokeWidth="4" style={{ paintOrder: 'stroke' }}>{points[last].percentage}%</text>
            )}
            <text x={x(0)} y={HEIGHT - 8} direction="rtl" textAnchor="start" className="fill-ink-500 text-xs tabular">{dayLabel(points[0].submittedAt)}</text>
            <text x={x(last)} y={HEIGHT - 8} direction="rtl" textAnchor="end" className="fill-ink-500 text-xs tabular">{dayLabel(points[last].submittedAt)}</text>
          </svg>
        )}
        {shown && (
          <div
            role="status"
            className="absolute top-0 z-10 w-44 rounded-lg border border-rule bg-white p-2.5 text-xs shadow-lift pointer-events-none"
            style={{ left: Math.min(width - 176, Math.max(0, x(active) > width / 2 ? x(active) - 188 : x(active) + 12)) }}
          >
            <p className="font-semibold text-ink truncate">{shown.title}</p>
            <p className="mt-1 text-ink-700 tabular">الطالب <strong className="text-ink">{shown.percentage}%</strong></p>
            {shown.classAverage !== null && <p className="text-ink-700 tabular">المتوسط <strong className="text-ink">{shown.classAverage}%</strong></p>}
          </div>
        )}
      </div>
    </div>
  );
}
