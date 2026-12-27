import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft } from 'lucide-react';
import { answersLabel, papersLabel, studentsLabel, timesLabel } from '../../utils/arabicCount';

const REGISTER = '/teacher/login?register';
const money = (n) => n.toLocaleString('en', { maximumFractionDigits: 1 });

/** الأسعار بتيجي من السيرفر، فأي تعديل من لوحة الأدمن بيظهر هنا */
export default function Pricing({ motion }) {
  const root = useRef(null);
  const [pricing, setPricing] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let left = false;
    // الـ API بيتحمّل لوحده عشان مايتقّلش أول ظهور للصفحة
    import('../../services/api')
      .then(({ plansAPI }) => plansAPI.get())
      .then((res) => { if (!left) setPricing(res.data); })
      .catch(() => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, []);

  return (
    <>
      <section id="pricing" ref={root} className="lp-sky lp-pricing" aria-labelledby="pricing-title">
        <div className="lp-wrap">
          <h2 id="pricing-title" className="lp-h2">اختار باقتك على عدد طلابك</h2>
          <p className="lp-lead">جرّب مجاناً الأول. ولما تكبر، كل الباقات المدفوعة فيها نفس المميزات، والفرق في عدد الطلاب وإجابات المقالي.</p>

          {failed && (
            <div className="lp-price-failed">
              <p role="alert">الأسعار ماظهرتش. حدّث الصفحة، أو سجّل مجاناً وهتلاقيها في صفحة «الاشتراك».</p>
              <Link to={REGISTER} className="lp-btn lp-btn-blue">ابدأ مجاناً</Link>
            </div>
          )}
          {!pricing && !failed && <div className="lp-price-wait" role="status"><span className="sr-only">الأسعار بتتحمّل</span></div>}
          {pricing && <Plans {...pricing} />}
        </div>
      </section>
      {motion && pricing && <motion.PricingMotion scope={root} />}
    </>
  );
}

function Plans({ plans, freeStudents, freePapers, freeEssays, aiMonthlyLimit }) {
  const perStudent = (p) => p.price / p.students;
  const base = plans.length ? perStudent(plans[0]) : 0;

  return (
    <div className="lp-prices">
      <div className="lp-free">
        <h3>المجانية</h3>
        <p>للتجربة، {freeStudents === 1 ? 'بطالب واحد' : `لحد ${studentsLabel(freeStudents)}`}</p>
        <div className="lp-price">مجاني</div>
        <Ticks items={[
          `تصحيح ${papersLabel(freePapers)} بالكاميرا في الشهر`,
          freeEssays > 0 && `تصحيح ${answersLabel(freeEssays)} مقالي في الشهر`,
          'امتحان أونلاين بكود',
          '4 نماذج وورقة إجابة للطباعة',
          'تقرير ولي الأمر على واتساب',
          'كشف درجات Excel وشهادات',
        ].filter(Boolean)} />
        <Link to={REGISTER} className="lp-btn lp-btn-white">ابدأ مجاناً</Link>
      </div>

      <div className="lp-paid">
        <h3>المدفوعة</h3>
        <p>اشتراك شهري، من غير تجديد تلقائي</p>
        <div className="lp-plans" data-a="plans">
          {plans.map((p, i) => {
            const saving = Math.round((1 - perStudent(p) / base) * 100);
            return (
              <article key={p.students} data-a="plan">
                <h4>لحد {studentsLabel(p.students)}</h4>
                <div className="lp-price">{money(p.price)}</div>
                <div className="lp-unit">ج.م في الشهر</div>
                <div className="lp-per">
                  {money(perStudent(p))} ج.م للطالب
                  {i === 0 && <b>السعر الأساسي</b>}
                  {saving > 0 && <b>أوفر {saving}% للطالب</b>}
                  {p.essays > 0 && <span className="lp-essays">{answersLabel(p.essays)} مقالي</span>}
                </div>
                <Link to={REGISTER} className="lp-btn lp-btn-blue lp-btn-sm" aria-label={`اختار باقة ${studentsLabel(p.students)}`}>
                  <span>اختار الباقة</span>
                  <ChevronLeft aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
        <h4>أي باقة منهم فيها كل اللي في المجانية، وكمان:</h4>
        <Ticks items={[
          'تصحيح بالكاميرا من غير حد',
          'استخراج الأسئلة من صورة',
          'كشف أسماء من صورة',
          'تصحيح مقالي أكتر، على حسب الباقة',
          aiMonthlyLimit > 0 && `مستر كنترول، ${timesLabel(aiMonthlyLimit)} في الشهر للطالب`,
        ].filter(Boolean)} />
      </div>
    </div>
  );
}

function Ticks({ items }) {
  return (
    <ul className="lp-ticks">
      {items.map((text) => <li key={text}><Check aria-hidden="true" strokeWidth={2.8} />{text}</li>)}
    </ul>
  );
}
