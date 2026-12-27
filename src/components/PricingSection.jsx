import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { plansAPI } from '../services/api';
import { papersLabel, studentsLabel, timesLabel } from '../utils/arabicCount';

/** أسعار الصفحة الرئيسية. بتيجي من السيرفر، فأي تعديل من لوحة الأدمن بيظهر هنا */
export default function PricingSection({ onStart }) {
  const [pricing, setPricing] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    plansAPI.get().then((res) => setPricing(res.data)).catch(() => setFailed(true));
  }, []);

  return (
    <section id="pricing" className="bg-paper scroll-mt-16" aria-labelledby="pricing-title">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-28">
        <h2 id="pricing-title" className="font-bold text-3xl lg:text-4xl">كام طالب عندك؟</h2>
        <p className="mt-3 text-base text-ink-700 max-w-xl">
          حرّك المؤشر لعدد طلابك، وهنعلّم على الباقة اللي تكفيك.
        </p>

        {failed && (
          <p role="alert" className="mt-10 text-base text-ink-700">
            الأسعار ماظهرتش. حدّث الصفحة، أو سجّل مجاناً وهتلاقيها في صفحة «الاشتراك».
          </p>
        )}
        {!pricing && !failed && <div className="mt-8 lg:mt-12 h-[820px] lg:h-[430px] rounded-sheet skeleton" aria-hidden="true" />}
        {pricing && <Plans pricing={pricing} onStart={onStart} />}
      </div>
    </section>
  );
}

const money = (n) => n.toLocaleString('en', { maximumFractionDigits: 1 });

function Plans({ pricing, onStart }) {
  const { plans, freeStudents, freePapers, aiMonthlyLimit } = pricing;
  const stops = [{ students: freeStudents, price: 0 }, ...plans];
  const most = stops[stops.length - 1].students;
  // عدد الطلاب هو الأصل، والباقة بتتحدد منه: أصغر باقة تكفيه
  const [count, setCount] = useState(plans[0]?.students ?? freeStudents);
  const group = useRef(null);
  const selected = stops.findIndex((s) => s.students >= count);
  const plan = stops[selected];
  const isFree = selected === 0;

  // زي أي مجموعة راديو: الأسهم بتنقل الاختيار
  const onKeyDown = (e) => {
    const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (selected + step + stops.length) % stops.length;
    setCount(stops[next].students);
    group.current.children[next].focus();
  };

  return (
    <div className="animate-fade-in">
      <div className="mt-8 lg:mt-12 bg-white rounded-sheet border border-rule overflow-hidden">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 lg:items-center p-5 sm:p-8 lg:p-10">
          <div>
            <label htmlFor="students-count" className="block text-base text-ink-700">عدد طلابك</label>
            <p className="mt-1 font-bold text-3xl lg:text-4xl tabular" aria-hidden="true">{studentsLabel(count)}</p>
            <input
              id="students-count"
              type="range"
              min={1}
              max={most}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              aria-valuetext={studentsLabel(count)}
              className="count mt-3"
              style={{ '--fill': `${most > 1 ? ((count - 1) / (most - 1)) * 100 : 100}%` }}
            />
          </div>
          <div className="lg:border-s border-rule lg:ps-16">
            <div aria-live="polite" className="min-h-[7.5rem]">
              <p className="text-base text-ink-700">{isFree ? 'تكفيك الباقة المجانية' : `تكفيك باقة لحد ${studentsLabel(plan.students)}`}</p>
              <p key={selected} className="mt-1 font-bold text-3xl lg:text-4xl tabular animate-pop">
                {isFree ? 'مجاناً' : <>{money(plan.price)}<span className="text-lg font-normal text-ink-700"> ج.م في الشهر</span></>}
              </p>
              <p className="mt-1 text-sm text-ink-600 tabular">
                {isFree ? `${papersLabel(freePapers)} في الشهر، من غير مدة ومن غير كارت بنك.` : `يعني ${money(plan.price / count)} ج.م على كل طالب. من غير تجديد تلقائي.`}
              </p>
            </div>
            <button type="button" onClick={onStart} className="btn-primary btn-lg mt-4 w-full sm:w-auto">
              ابدأ مجاناً
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={group}
          role="radiogroup"
          aria-labelledby="pricing-title"
          onKeyDown={onKeyDown}
          className="plans border-t border-rule"
          style={{ '--cols': stops.length > 6 ? Math.ceil(stops.length / 2) : stops.length }}
        >
          {stops.map((s, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={i === selected}
              aria-label={`${i === 0 ? '' : 'لحد '}${studentsLabel(s.students)}، ${s.price ? `${s.price} جنيه في الشهر` : 'مجاني'}`}
              tabIndex={i === selected ? 0 : -1}
              onClick={() => setCount(s.students)}
              className="plan"
            >
              <span className="plan-bubble"><Check className="w-3.5 h-3.5" strokeWidth={3.5} /></span>
              <span className="plan-name">{i === 0 ? studentsLabel(s.students) : `لحد ${studentsLabel(s.students)}`}</span>
              <span className="plan-cost">
                <span className="plan-price">{s.price ? money(s.price) : 'مجاني'}{s.price > 0 && <span className="plan-soft text-sm font-normal"> ج.م</span>}</span>
                <span className="plan-soft block text-sm tabular">{s.price ? `${money(s.price / s.students)} ج.م للطالب` : 'للتجربة'}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <Compare freePapers={freePapers} aiMonthlyLimit={aiMonthlyLimit} />
    </div>
  );
}

/** مقارنة على شكل ورقة إجابة. الباقات المدفوعة مميزاتها واحدة (requirePaidPlan في السيرفر)، فعمود واحد يكفيها */
function Compare({ freePapers, aiMonthlyLimit }) {
  const rows = [
    ['تصحيح الورق بالكاميرا', `${papersLabel(freePapers)} في الشهر`, 'من غير حد'],
    ['امتحان أونلاين بكود', true, true],
    ['4 نماذج وورقة إجابة للطباعة', true, true],
    ['تقرير ولي الأمر على واتساب', true, true],
    ['كشف درجات Excel وشهادات', true, true],
    ['استخراج الأسئلة من صورة', false, true],
    ['كشف أسماء من صورة', false, true],
    ['تصحيح المقالي بالذكاء الاصطناعي', false, true],
    aiMonthlyLimit > 0 && ['مستر كَنترول يشرح للطالب غلطه', false, `${timesLabel(aiMonthlyLimit)} في الشهر للطالب`],
  ].filter(Boolean);

  return (
    <div className="mt-14 lg:mt-20 grid lg:grid-cols-[1fr_1.7fr] gap-6 lg:gap-16 items-start">
      <div className="lg:sticky lg:top-28">
        <h3 className="font-bold text-2xl text-balance">كل الباقات المدفوعة فيها نفس المميزات</h3>
        <p className="mt-3 text-base text-ink-700 max-w-sm">الفرق بينها في عدد الطلاب بس. سجّل مجاناً الأول، ولما تكبر اختار باقتك من صفحة «الاشتراك».</p>
      </div>
      <table className="compare">
        <thead>
          <tr><td><span className="sr-only">الميزة</span></td><th scope="col">المجانية</th><th scope="col">المدفوعة</th></tr>
        </thead>
        <tbody>
          {rows.map(([name, free, paid]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td><Answer value={free} /></td>
              <td><Answer value={paid} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Answer({ value }) {
  if (typeof value === 'string') return <span className="block text-sm font-semibold tabular">{value}</span>;
  return value
    ? <span className="has"><Check className="w-4 h-4" strokeWidth={3} /><span className="sr-only">متاح</span></span>
    : <span className="has-not"><span className="sr-only">مش متاح</span></span>;
}
