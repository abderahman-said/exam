import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export const HOME_FAQ = [
  ['استخراج الأسئلة من الصورة بيغلط؟', 'ممكن، زي أي قراية. علشان كده السؤال اللي فيه شك بيبقى تحته ملاحظة، وانت بتراجع وتعدّل قبل ما الامتحان يتنشر. والميزة دي في التجربة وفي كل الباقات المدفوعة.'],
  ['محتاج أشتري سكانر أو جهاز تصحيح؟', 'لأ. موبايلك وطابعة عادية كفاية. ولو الامتحان أونلاين، مش محتاج طابعة كمان.'],
  ['لو الكاميرا قرت إجابة غلط؟', 'القراية اللي مش مؤكدة بتظهرلك تراجعها بنفسك قبل ما الدرجة تتسجل.'],
  ['بيصحّح المقالي كمان؟', 'أيوه، بالذكاء الاصطناعي على إجابتك النموذجية، درجة لكل نقطة. واللي مش متأكد منه بيرجعلك.'],
  ['ولي الأمر لازم ينزّل تطبيق؟', 'لأ. التقرير بيوصله رابط على واتساب، يفتحه من غير حساب.'],
  ['بدفع الاشتراك إزاي؟', 'تحوّل بانستاباي أو فودافون كاش، والباقة بتتفعّل أول ما نراجع التحويل.'],
  ['الاشتراك بيتجدد لوحده؟', 'لأ، مفيش تجديد تلقائي.'],
  ['لو التجربة أو الاشتراك خلص، امتحاناتي ودرجات الطلبة بتروح؟', 'لأ، كله بيفضل موجود. حسابك بيرجع للباقة المجانية لحد ما تختار باقة.'],
];

export default function Faq({ title = 'أسئلة قبل ما تبدأ', items = HOME_FAQ }) {
  return (
    <section id="faq" className="lp-faq" aria-labelledby="faq-title">
      <h2 id="faq-title" className="lp-h2">{title}</h2>
      {items.map(([q, a], i) => <Question key={q} id={`faq-${i}`} q={q} a={a} startOpen={i === 0} />)}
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
