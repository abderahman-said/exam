import React from 'react';
import { LogoMark } from './Logo';

/** شهادة التقدير على الشاشة. النسخة المطبوعة في PrintableResults.jsx */
export default function Certificate({ studentName, examTitle, score, totalDegree, percentage, teacherName, centerName, date }) {
  return (
    <section className="rounded-sheet border border-grade p-1.5 text-center bg-white">
      <div className="rounded-lg border border-grade-200 px-5 py-8 sm:px-10">
        <span className="inline-block"><LogoMark size={44} /></span>
        <h2 className="mt-4 text-xl font-bold text-ink">شهادة تفوق</h2>
        <p className="mt-3 text-sm text-ink-600">
          يشهد {teacherName ? `الأستاذ ${teacherName}` : 'المعلم'}{centerName ? ` وإدارة ${centerName}` : ''} بأن
        </p>
        <p className="mt-2 text-xl sm:text-2xl font-bold text-grade-700">{studentName}</p>
        <p className="mt-3 text-sm text-ink-600">
          اجتاز امتحان <strong className="font-semibold text-ink">{examTitle}</strong> بدرجة{' '}
          <strong className="font-semibold text-ink tabular">{score} من {totalDegree} ({percentage}%)</strong>
        </p>
        <p className="mt-6 text-xs text-ink-500">{new Date(date).toLocaleDateString('ar-EG-u-nu-latn', { dateStyle: 'long' })}</p>
      </div>
    </section>
  );
}
