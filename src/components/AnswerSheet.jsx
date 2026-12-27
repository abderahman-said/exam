import React from 'react';
import PrintDocument from './PrintDocument';

const OPTIONS = ['أ', 'ب', 'ج', 'د'];

function SheetPage({ examCode, modelLabel, page, pagesCount, from, to, forPrint }) {
  return (
    <section className={forPrint ? 'print-page' : 'border-2 border-slate-900 p-4 sm:p-6 rounded-xl bg-white'}>
      <div className="space-y-4 text-right">
        <div className="flex items-center justify-between gap-2 border-b-2 border-slate-900 pb-3">
          <div>
            {/* الاسم من غير علامة اللوجو: فقاعاتها ممكن تتقري إجابة وقت التصحيح بالصورة */}
            <h4 className="font-black text-[18px] leading-[28px] text-ink">كَنترول | KONTROL</h4>
            <p className="text-[12px] leading-4 text-ink-600">ورقة إجابة وتصحيح إلكتروني (بابل شيت)</p>
          </div>
          <div className="text-center text-ink">
            <p className="font-black text-[18px] leading-[28px] border-2 border-slate-900 rounded-lg px-3 py-1 whitespace-nowrap">نموذج ({modelLabel})</p>
            {pagesCount > 1 && <p className="mt-1 text-[12px] leading-4 font-bold">صفحة {page} من {pagesCount}</p>}
          </div>
          <div className="text-left font-mono text-[12px] leading-4 border border-rule-strong p-2 rounded-lg">
            <p className="font-bold">EXAM: {examCode}</p>
            <p className="text-[10px] text-ink-500">Q {from}-{to}</p>
          </div>
        </div>

        {/* الاسم في كل صفحة، لأن الصفحات ممكن تتفرق بعد الامتحان */}
        <div className="grid grid-cols-3 gap-3 text-[12px] leading-4 bg-paper p-3 rounded-xl border border-rule">
          {['اسم الطالب:', 'المجموعة / السنتر:', 'رقم الجلوس:'].map((label) => (
            <div key={label}>
              <span className="block text-ink-500 font-bold mb-1">{label}</span>
              <div className="border-b border-dotted border-slate-400 h-5"></div>
            </div>
          ))}
        </div>

        <div className={`grid gap-3 text-[12px] leading-4 pt-2 ${forPrint ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((number) => (
            <div key={number} className="flex items-center justify-between p-1.5 border border-rule rounded-lg bg-paper/50">
              <span className="font-bold text-ink-700 min-w-5">({number})</span>
              <div className="flex items-center gap-1">
                {OPTIONS.map((opt) => (
                  <div key={opt} className="w-5 h-5 rounded-full border border-slate-400 flex items-center justify-center font-bold text-[10px] text-ink-600">
                    {opt}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="border-t border-rule pt-3 text-[11px] text-ink-500">
          تعليمات: ظلل الدائرة بالكامل بالقلم الجاف أو الرصاص بدون شطب.
          {pagesCount > 1 && ' اكتب اسمك في كل صفحة.'}
        </p>
      </div>
    </section>
  );
}

/** ورقة إجابة البابل شيت: معاينة على الشاشة + نسخة للطباعة */
export default function AnswerSheet({ examCode, modelLabel, questionsCount, pageSize }) {
  const pagesCount = Math.max(1, Math.ceil(questionsCount / pageSize));
  const renderPages = (forPrint) => Array.from({ length: pagesCount }, (_, i) => (
    <SheetPage
      key={i}
      examCode={examCode}
      modelLabel={modelLabel}
      page={i + 1}
      pagesCount={pagesCount}
      from={i * pageSize + 1}
      to={Math.min((i + 1) * pageSize, questionsCount)}
      forPrint={forPrint}
    />
  ));

  return (
    <>
      <div className="space-y-4">{renderPages(false)}</div>
      <PrintDocument>{renderPages(true)}</PrintDocument>
    </>
  );
}
