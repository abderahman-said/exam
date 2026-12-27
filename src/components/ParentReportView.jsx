import React, { useState, useEffect } from 'react';
import MathText, { MathBlock } from './MathText';
import { answersLabel, marksLabel } from '../utils/arabicCount';
import { ArrowRight, Printer } from 'lucide-react';
import { examsAPI } from '../services/api';
import Certificate from './Certificate';
import Logo from './Logo';
import PrintDocument from './PrintDocument';
import { PrintableCertificate, PrintableReport } from './PrintableResults';
import { answersNote } from '../utils/examDates';
import { answerText } from '../utils/answerText';
import { gradingLabel, useAutoGrading } from '../utils/useAutoGrading';

/** نص الاختيار جنب حرفه. متخزنة {أ: ...} أو [..., ...] بالترتيب */
const optionText = (options, letter) => {
  const text = options?.[letter] || options?.[['أ', 'ب', 'ج', 'د'].indexOf(letter)];
  return text ? <> (<MathText>{text}</MathText>)</> : null;
};

export default function ParentReportView({ attemptId, onBack }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (attemptId) {
      loadReport();
    }
  }, [attemptId]);

  // إجابة اتصحّحت وولي الأمر فاتح التقرير: بنجيبه تاني بدرجته الجديدة
  useAutoGrading(attemptId, report?.autoGrading || 0, async (after) => {
    if (after.ungraded >= report.ungraded) return;
    try { setReport((await examsAPI.getParentReport(attemptId)).data.report); } catch { /* التقرير القديم لسه ظاهر */ }
  });

  const loadReport = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await examsAPI.getParentReport(attemptId);
      setReport(res.data.report);
    } catch (err) {
      console.error(err);
      setError('راجع الرابط أو اطلبه تاني من المدرس.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div role="status" aria-label="جارٍ تحميل التقرير" className="max-w-3xl mx-auto space-y-4">
        <div className="skeleton h-9 w-40" />
        <div className="skeleton h-56 rounded-sheet" />
        <div className="skeleton h-80 rounded-sheet" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="max-w-md mx-auto my-16 text-center">
        <h1 className="text-xl font-bold text-ink">التقرير مش متاح</h1>
        <p className="mt-2 text-sm text-ink-600">{error || 'مالقيناش النتيجة دي.'}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button onClick={loadReport} className="btn-primary">حاول تاني</button>
          {onBack && <button onClick={onBack} className="btn-outline">الرئيسية</button>}
        </div>
      </div>
    );
  }

  const { percentage, isHonored } = report;
  const ungraded = report.ungraded || 0; // من غير درجة، فالمجموع لسه ناقص
  const passed = percentage >= 50;
  const wrongCount = report.wrongCount ?? report.answers.filter((a) => !a.isCorrect).length;
  const level = percentage >= 85 ? 'ممتاز' : percentage >= 70 ? 'جيد جداً' : passed ? 'ناجح' : 'محتاج متابعة';

  return (
    <div className="max-w-3xl mx-auto text-right animate-fade-in">
      <PrintDocument>
        <PrintableReport report={report} />
        {isHonored && (
          <PrintableCertificate
            studentName={report.studentName}
            examTitle={report.examTitle}
            score={report.score}
            totalDegree={report.totalDegree}
            percentage={percentage}
            teacherName={report.teacherName}
            centerName={report.centerName}
            date={report.submittedAt}
          />
        )}
      </PrintDocument>

      <div className="flex items-center justify-between gap-3 mb-5">
        <Logo size="sm" />
        <button onClick={handlePrint} className="btn-outline">
          <Printer className="w-4 h-4" />
          {isHonored ? 'اطبع التقرير والشهادة' : 'اطبع التقرير'}
        </button>
      </div>

      {/* النتيجة */}
      <section className="sheet">
        <div className="p-5 sm:p-8 flex items-center justify-between gap-5">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-ink">{report.studentName}</h1>
            <p className="mt-1 text-sm text-ink-600">{report.examTitle}</p>
            <p className="mt-3 text-xs text-ink-500">
              {report.teacherName}{report.centerName ? `، ${report.centerName}` : ''}
              <br />
              {new Date(report.submittedAt).toLocaleDateString('ar-EG-u-nu-latn', { dateStyle: 'long' })}
            </p>
          </div>
          <div
            role="img"
            aria-label={ungraded > 0 ? gradingLabel(report) : `الدرجة ${report.score} من ${report.totalDegree}، ${level}`}
            className={`w-28 h-28 sm:w-36 sm:h-36 shrink-0 rounded-full border-[3px] -rotate-6 flex flex-col items-center justify-center ${ungraded > 0 ? 'text-ink border-ink' : passed ? 'text-grade-700 border-grade' : 'text-pen border-pen'}`}
          >
            {ungraded > 0 ? (
              <span className="px-2 text-center text-sm sm:text-base font-bold">{gradingLabel(report)}</span>
            ) : (
              <>
                <span className="text-2xl sm:text-3xl font-bold leading-none tabular">{report.score}</span>
                <span className="mt-1 text-xs sm:text-sm tabular">من {report.totalDegree}</span>
                <span className="mt-1 text-xs font-semibold tabular">{percentage}%</span>
              </>
            )}
          </div>
        </div>
        <dl className="border-t border-rule grid grid-cols-3 text-center">
          {[
            ['التقدير', ungraded > 0 ? '-' : level, passed || ungraded > 0 ? 'text-ink' : 'text-pen'],
            ['أسئلة غلط', wrongCount, wrongCount ? 'text-pen' : 'text-grade-700'],
            ['خروج من الصفحة', report.tabSwitchCount || 'مفيش', report.tabSwitchCount ? 'text-pen' : 'text-grade-700'],
          ].map(([label, value, tone], i) => (
            <div key={label} className={`px-2 py-3 sm:py-4 border-rule ${i ? 'border-r' : ''}`}>
              <dt className="text-xs text-ink-500">{label}</dt>
              <dd className={`text-base font-bold tabular ${tone}`}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {ungraded > 0 && (
        <p className="note mt-4">
          {answersLabel(ungraded)} {report.autoGrading > 0 ? 'لسه بتتصحّح' : 'مستنية المدرس يصحّحها'}، والدرجة هتظهر هنا أول ما تخلص.
        </p>
      )}
      {report.pendingReview > 0 && ungraded === 0 && (
        <p className="note mt-4">{answersLabel(report.pendingReview)} لسه المدرس هيراجعها، والدرجة ممكن تتغيّر بعدها.</p>
      )}

      {isHonored && (
        <div className="mt-4">
          <Certificate
            studentName={report.studentName}
            examTitle={report.examTitle}
            score={report.score}
            totalDegree={report.totalDegree}
            percentage={percentage}
            teacherName={report.teacherName}
            centerName={report.centerName}
            date={report.submittedAt}
          />
        </div>
      )}

      {/* الإجابات */}
      <section className="sheet mt-4" aria-labelledby="answers-title">
        <h2 id="answers-title" className="px-4 sm:px-6 py-4 text-base font-bold text-ink border-b border-rule">إجابات الأسئلة</h2>
        {report.answersHidden && <p className="px-4 sm:px-6 py-5 text-sm text-ink-600">{answersNote(report.answersAt)}</p>}
        <ol className="divide-y divide-rule">
          {report.answers.map((ans) => {
            const isMcq = ans.questionType === 'MCQ';
            const isEssay = ans.questionType === 'ESSAY';
            return (
              <li key={ans.questionIndex} className="px-4 sm:px-6 py-4 flex gap-3">
                <span className={`bubble w-8 h-8 text-xs shrink-0 tabular ${ans.ungraded ? '' : ans.isCorrect ? 'bubble-right' : 'bubble-wrong'}`} aria-label={ans.ungraded ? 'لسه ماتصحّحتش' : ans.isCorrect ? 'صح' : 'غلط'}>
                  {ans.questionIndex}
                </span>
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  {ans.questionText && <MathBlock className="font-semibold text-ink whitespace-pre-line">{ans.questionText}</MathBlock>}
                  <p className="text-ink-600 whitespace-pre-line">
                    إجابة الطالب:{' '}
                    <span className={`font-semibold ${ans.ungraded ? 'text-ink' : ans.isCorrect ? 'text-grade-700' : 'text-pen'}`}>
                      <MathText>{answerText(ans.studentAnswer, ans.hasAnswerPhoto, 'ساب السؤال')}</MathText>
                      {isMcq && optionText(ans.options, ans.studentAnswer)}
                    </span>
                  </p>
                  {!ans.isCorrect && ans.correctAnswer && (
                    <p className="text-ink-600 whitespace-pre-line">
                      الإجابة الصح:{' '}
                      <span className="font-semibold text-grade-700">
                        <MathText>{ans.correctAnswer}</MathText>
                        {isMcq && optionText(ans.options, ans.correctAnswer)}
                      </span>
                    </p>
                  )}
                  {isEssay && ans.modelSteps && ans.modelSteps !== ans.correctAnswer && (
                    <p className="text-ink-600 whitespace-pre-line">خطوات الحل: <MathText>{ans.modelSteps}</MathText></p>
                  )}
                  {ans.explanation && ans.explanation !== ans.correctAnswer && ans.explanation !== ans.modelSteps && (
                    <p className="text-ink-500 whitespace-pre-line"><MathText>{ans.explanation}</MathText></p>
                  )}
                </div>
                <span className={`shrink-0 text-sm font-semibold tabular ${ans.isCorrect ? 'text-grade-700' : 'text-ink-500'}`}>
                  {ans.ungraded ? 'لسه' : ans.degreeEarned > 0 && ans.degreeEarned < ans.maxDegree
                    ? `${ans.degreeEarned} من ${ans.maxDegree}`
                    : ans.degreeEarned ? marksLabel(ans.degreeEarned) : '0'}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {onBack && (
        <button onClick={onBack} className="btn-ghost btn-sm mt-4">
          <ArrowRight className="w-4 h-4" />
          الرئيسية
        </button>
      )}
    </div>
  );
}
