import React from 'react';
import { ChevronDown } from 'lucide-react';

const QA = [
  ['محتاج أشتري سكانر أو جهاز تصحيح؟', 'لأ. موبايلك وطابعة عادية كفاية. ولو الامتحان أونلاين، مش محتاج طابعة كمان.'],
  ['لو الكاميرا قرت إجابة غلط؟', 'لو الصورة مش واضحة أو القراءة مش مؤكدة، الورقة بتتعرض عليك تراجعها قبل ما الدرجة تتسجل. وتقدر تعدّل درجة أي طالب بعد كده.'],
  ['ولي الأمر لازم ينزّل تطبيق؟', 'لأ. بيوصله رابط على واتساب، يفتحه ويشوف الدرجة على طول.'],
  ['الاشتراك بيتجدد لوحده؟', 'لأ. بتدفع الشهر اللي محتاجه بس، وبتختار باقتك من صفحة «الاشتراك» في حسابك.'],
  ['لو الاشتراك خلص، امتحاناتي ودرجات الطلبة بتروح؟', 'لأ، كله بيفضل موجود. حسابك بيرجع للباقة المجانية لحد ما تجدّد.'],
];

export default function Questions() {
  return (
    <section id="faq" className="bg-white scroll-mt-16" aria-labelledby="faq-title">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-28 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-8 lg:gap-16">
        <h2 id="faq-title" className="font-bold text-3xl lg:text-4xl text-balance">أسئلة قبل ما تبدأ</h2>
        <div className="border-t border-rule">
          {QA.map(([q, a], i) => (
            <details key={q} open={i === 0} className="faq border-b border-rule">
              <summary className="flex items-center justify-between gap-4 py-5 font-bold text-base lg:text-lg">
                {q}
                <ChevronDown className="w-5 h-5 shrink-0 text-ink-600" aria-hidden="true" />
              </summary>
              <p className="pb-6 text-base text-ink-700 max-w-2xl">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
