import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft } from 'lucide-react';
import { livePlans } from '../../seo/livePlans';
import { answersLabel, daysLabel, papersLabel, studentsLabel, timesLabel } from '../../utils/arabicCount';

const REGISTER = '/teacher/login?register';
const money = (n) => n.toLocaleString('en', { maximumFractionDigits: 1 });

/** الأسعار بتيجي من السيرفر، فأي تعديل من لوحة الأدمن بيظهر هنا. ولحد ما توصل بتظهر أسعار آخر نشر */
export default function Pricing({ motion }) {
  const root = useRef(null);
  const [pricing, setPricing] = useState(livePlans);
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
          <p className="lp-lead">اشتراك شهري من غير تجديد تلقائي. كل الباقات فيها نفس المميزات، والفرق في عدد الطلاب وإجابات المقالي.</p>

          {failed && !pricing && (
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

function Plans({ plans, trialDays = 0, trialStudents, trialEssays, freeStudents, freePapers, freeEssays, aiMonthlyLimit }) {
  const perStudent = (p) => p.price / p.students;
  const base = plans.length ? perStudent(plans[0]) : 0;

  return (
    <div className="lp-prices">
      {trialDays > 0 ? (
        <div className="lp-free">
          <div>
            <h3>جرّب {daysLabel(trialDays)} مجاناً</h3>
            <p>كل المميزات مفتوحة، لحد {studentsLabel(trialStudents)}{trialEssays > 0 && ` و${answersLabel(trialEssays)} مقالي`}. ومن غير دفع.</p>
            <p className="lp-after">بعدها اختار باقة، أو كمّل على المجانية: {studentsLabel(freeStudents)} و{papersLabel(freePapers)} في الشهر.</p>
          </div>
          <Link to={REGISTER} className="lp-btn lp-btn-white">ابدأ التجربة</Link>
        </div>
      ) : (
        <div className="lp-free">
          <div>
            <h3>الباقة المجانية</h3>
            <p>{studentsLabel(freeStudents)}، وتصحيح {papersLabel(freePapers)} بالكاميرا{freeEssays > 0 && ` و${answersLabel(freeEssays)} مقالي`} في الشهر.</p>
          </div>
          <Link to={REGISTER} className="lp-btn lp-btn-white">ابدأ مجاناً</Link>
        </div>
      )}

      <div className="lp-plans" data-a="plans">
        {plans.map((p) => {
          const saving = Math.round((1 - perStudent(p) / base) * 100);
          return (
            <article key={p.students} data-a="plan">
              <h3>لحد {studentsLabel(p.students)}</h3>
              <div className="lp-price">{money(p.price)}</div>
              <div className="lp-unit">ج.م في الشهر</div>
              <div className="lp-per">
                {money(perStudent(p))} ج.م للطالب
                {saving > 0 && <b>أوفر {saving}%</b>}
              </div>
              {p.essays > 0 && <div className="lp-essays">{answersLabel(p.essays)} مقالي</div>}
              <Link to={REGISTER} className="lp-btn lp-btn-blue lp-btn-sm" aria-label={`اختار باقة ${studentsLabel(p.students)}`}>
                <span>اختار الباقة</span>
                <ChevronLeft aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </div>

      <div className="lp-all">
        <h3>كل الباقات دي فيها</h3>
        <Ticks items={[
          'تصحيح بالكاميرا من غير حد',
          'استخراج الأسئلة من صورة',
          'امتحان أونلاين بكود',
          '4 نماذج وورقة إجابة للطباعة',
          'تقرير ولي الأمر على واتساب',
          'كشف درجات Excel وشهادات',
          'كشف أسماء الطلبة من صورة',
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
