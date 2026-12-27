import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const QA = [
  ['محتاج أشتري سكانر أو جهاز تصحيح؟', 'لأ. موبايلك وطابعة عادية كفاية. ولو الامتحان أونلاين، مش محتاج طابعة كمان.'],
  ['لو الكاميرا قرت إجابة غلط؟', 'القراية اللي مش مؤكدة بتظهرلك تراجعها بنفسك قبل ما الدرجة تتسجل.'],
  ['ولي الأمر لازم ينزّل تطبيق؟', 'لأ. التقرير بيوصله رابط على واتساب، يفتحه من غير حساب.'],
  ['بدفع الاشتراك إزاي؟', 'تحوّل بانستاباي أو فودافون كاش، والباقة بتتفعّل أول ما نراجع التحويل.'],
  ['الاشتراك بيتجدد لوحده؟', 'لأ، مفيش تجديد تلقائي.'],
  ['لو الاشتراك خلص، امتحاناتي ودرجات الطلبة بتروح؟', 'لأ، كله بيفضل موجود. حسابك بيرجع للباقة المجانية لحد ما تجدّد.'],
];

export default function Faq() {
  return (
    <section id="faq" className="lp-faq" aria-labelledby="faq-title">
      <h2 id="faq-title" className="lp-h2">أسئلة قبل ما تبدأ</h2>
      {QA.map(([q, a], i) => <Question key={q} id={`faq-${i}`} q={q} a={a} startOpen={i === 0} />)}
    </section>
  );
}

function Question({ id, q, a, startOpen }) {
  const [open, setOpen] = useState(startOpen);

  return (
    <div className="lp-q" data-open={open}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {q}
          <ChevronDown aria-hidden="true" />
        </button>
      </h3>
      <div id={id} className="lp-a"><div><p>{a}</p></div></div>
    </div>
  );
}
