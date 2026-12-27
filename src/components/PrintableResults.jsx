import React from 'react';
import Logo, { LogoMark } from './Logo';
import { answersNote } from '../utils/examDates';
import { gradingLabel } from '../utils/useAutoGrading';

const formatDate = (date) => (date ? new Date(date).toLocaleDateString('ar-EG-u-nu-latn') : '-');

/** شهادة التقدير المطبوعة: صفحة A4 واحدة، لولي الأمر وللطالب */
export function PrintableCertificate({ studentName, examTitle, score, totalDegree, percentage, teacherName, centerName, date }) {
  return (
    <section className="print-page">
      <div className="border-4 border-amber-400 rounded-xl p-2">
        <div className="border border-amber-400 rounded-lg px-10 py-16 text-center space-y-8">
          <LogoMark size={64} className="mx-auto" />
          <h1 className="text-[36px] leading-[40px] font-black leading-tight">شهادة تقدير وتفوق</h1>
          <p className="text-[18px] leading-[28px]">
            {teacherName
              ? `يشهد الأستاذ / ${teacherName}${centerName ? ` - ${centerName}` : ''} بأن الطالب:`
              : 'تتقدّم إدارة المنصة والمعلم بخالص التهاني للطالب:'}
          </p>
          <p className="text-[36px] leading-[40px] font-black leading-relaxed border-b-2 border-amber-400 inline-block px-8 pb-2">{studentName}</p>
          <p className="text-[18px] leading-[28px] leading-loose">
            اجتاز امتحان <strong>{examTitle}</strong> بتفوق
            <br />
            بدرجة <strong>{score} من {totalDegree}</strong> ونسبة <strong>{percentage}%</strong>
          </p>
          <div className="flex items-end justify-between pt-16 text-[16px] leading-[24px]">
            <div>
              <p className="font-bold">توقيع المعلم</p>
              <div className="mt-10 w-48 border-b border-slate-400" />
            </div>
            <div className="text-left">
              <p className="font-bold">منصة كَنترول</p>
              <p>التاريخ: {formatDate(date)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** تقرير الدرجات المطبوع: نتيجة كل سؤال برقمه فقط، بدون نص السؤال أو الإجابة النموذجية */
export function PrintableReport({ report }) {
  const correctCount = report.answers.filter((a) => a.isCorrect).length;
  const rows = [
    ['الطالب', report.studentName],
    ['الامتحان', report.examTitle],
    ['المعلم', [report.teacherName, report.centerName].filter(Boolean).join(' - ')],
    ['تاريخ التسليم', formatDate(report.submittedAt)],
    ['الالتزام', report.tabSwitchCount === 0 ? 'لم يغادر شاشة الامتحان' : `غادر شاشة الامتحان ${report.tabSwitchCount} مرات`],
  ];

  return (
    <section className="print-page space-y-6">
      <header className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
        <h1 className="text-[24px] leading-[32px] font-black">تقرير نتيجة الطالب</h1>
        <Logo size="lg" asLink={false} />
      </header>

      <div className="flex items-stretch gap-6">
        <dl className="flex-1 text-[14px] leading-[20px]">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-3 py-1.5 border-b border-slate-300">
              <dt className="w-28 shrink-0 text-slate-600">{label}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="w-44 shrink-0 border-2 border-slate-900 rounded-xl flex flex-col items-center justify-center text-center">
          {report.ungraded > 0 ? (
            <p className="text-[18px] leading-[28px] font-bold">{gradingLabel(report)}</p>
          ) : (
            <>
              <p className="text-[36px] leading-[40px] font-black">{report.score}</p>
              <p className="text-[16px] leading-[24px]">من {report.totalDegree}</p>
              <p className="mt-1 text-[20px] leading-[28px] font-bold">{report.percentage}%</p>
            </>
          )}
        </div>
      </div>

      <div>
        <h2 className="text-[18px] leading-[28px] font-bold">نتيجة الأسئلة</h2>
        <p className="text-[14px] leading-[20px] text-slate-600">
          {report.answersHidden
            ? answersNote(report.answersAt)
            : `${correctCount} إجابة صحيحة من ${report.answers.length}. تفاصيل الأسئلة وشرحها على رابط التقرير.`}
        </p>
        <ol className="mt-3 grid grid-cols-5 gap-2 text-[14px] leading-[20px]">
          {report.answers.map((a) => (
            <li key={a.questionIndex} className="flex items-center justify-between border border-slate-300 rounded-lg px-2 py-1.5">
              <span className="font-bold">{a.questionIndex}</span>
              <span>{a.ungraded ? 'لسه ماتصحّحش' : a.isCorrect ? '✓ صح' : a.degreeEarned > 0 ? 'جزئي' : '✗ خطأ'}</span>
              {!a.ungraded && <span>{a.degreeEarned}</span>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
