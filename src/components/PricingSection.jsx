import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { plansAPI } from '../services/api';
import { papersLabel, studentsLabel, timesLabel } from '../utils/arabicCount';

function Included({ items, className = '' }) {
  return (
    <ul className={`space-y-2.5 text-sm ${className}`}>
      {items.map((text) => (
        <li key={text} className="flex items-start gap-2.5">
          <Check className="w-4 h-4 mt-1 text-grade shrink-0" strokeWidth={2.5} />
          {text}
        </li>
      ))}
    </ul>
  );
}

/** أسعار الصفحة الرئيسية. بتيجي من السيرفر، فأي تعديل من لوحة الأدمن بيظهر هنا */
export default function PricingSection({ onStart }) {
  const [pricing, setPricing] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    plansAPI.get().then((res) => setPricing(res.data)).catch(() => setFailed(true));
  }, []);

  return (
    <section id="pricing" className="scroll-mt-16" aria-labelledby="pricing-title">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <h2 id="pricing-title" className="font-bold text-xl sm:text-3xl">
          جرّب مجاناً، وادفع على قد طلابك
        </h2>
        <p className="mt-3 text-base text-ink-600 max-w-xl">
          سعر شهري ثابت حسب عدد الطلاب. اللي بتحصّله من طلابك كله ليك.
        </p>

        {failed && (
          <p role="alert" className="mt-10 text-sm text-ink-600">
            الأسعار ماظهرتش. حدّث الصفحة، أو سجّل مجاناً وهتلاقيها في صفحة «الاشتراك».
          </p>
        )}
        {!pricing && !failed && <div className="mt-10 h-[420px] rounded-sheet skeleton" aria-hidden="true" />}

        {pricing && (
          <div className="sheet mt-10 grid lg:grid-cols-[minmax(0,340px)_1fr] animate-fade-in">
            {/* المجاني */}
            <div className="p-6 sm:p-8 flex flex-col border-b lg:border-b-0 lg:border-l border-rule">
              <h3 className="font-bold text-base">مجاني</h3>
              <p className="mt-2 font-bold text-2xl">0 <span className="text-base font-normal text-ink-500">ج.م</span></p>
              <p className="mt-2 text-sm text-ink-600">من غير مدة. جرّب من المفتاح لحد تقرير ولي الأمر.</p>
              <Included
                className="mt-6 mb-8"
                items={[
                  studentsLabel(pricing.freeStudents),
                  `تصحيح ${papersLabel(pricing.freePapers)} في الشهر`,
                  'تقرير ولي الأمر على واتساب',
                ]}
              />
              <button type="button" onClick={onStart} className="btn-primary btn-lg w-full mt-auto">
                ابدأ مجاناً
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            {/* المدفوع: نفس المميزات، والفرق في عدد الطلاب بس */}
            <div className="p-6 sm:p-8 grid md:grid-cols-2 gap-8">
              <div>
                <h3 className="font-bold text-base">الباقات الشهرية</h3>
                <dl className="mt-3 divide-y divide-rule">
                  {pricing.plans.map((p) => (
                    <div key={p.students} className="flex items-baseline justify-between gap-3 py-3.5">
                      <dt className="text-sm text-ink-700">لحد {studentsLabel(p.students)}</dt>
                      <dd className="font-bold text-lg tabular whitespace-nowrap">
                        {p.price.toLocaleString('en')} <span className="text-sm font-normal text-ink-500">ج.م</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <h3 className="font-bold text-base">كل الباقات فيها</h3>
                <Included
                  className="mt-5"
                  items={[
                    'امتحانات وتصحيح ورق من غير حد شهري',
                    'تقرير ولي الأمر على واتساب',
                    'استخراج الأسئلة من صورة الامتحان',
                    'تصحيح المقالي بالذكاء الاصطناعي',
                    pricing.aiMonthlyLimit > 0 && `شرح الأخطاء بالذكاء الاصطناعي: ${timesLabel(pricing.aiMonthlyLimit)} لكل طالب في الشهر`,
                  ].filter(Boolean)}
                />
                <p className="mt-6 text-xs text-ink-500">
                  من غير تجديد تلقائي: بتدفع الشهر اللي محتاجه بس. سجّل مجاناً، ولما تحب تكبر اختار باقتك من صفحة «الاشتراك».
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
