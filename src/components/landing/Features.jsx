import React, { useRef } from 'react';

// نفس إجابات نموذج أ بترتيب كل نموذج، زي ما المنصة بتطلعها
const FORMS = [['أ', 'أ ب ج د ب'], ['ب', 'ج د ب أ ب'], ['ج', 'ب أ د ج ب'], ['د', 'ب د ج ب أ']];
const STUDENTS = [['ملك سامي', 19], ['عمر خالد', 17], ['يوسف عادل', 14], ['منى محمود', 12], ['زياد حسن', 9]];

export default function Features({ motion }) {
  const root = useRef(null);

  return (
    <>
      <section id="features" ref={root} className="lp-features" aria-labelledby="features-title">
        <div className="lp-wrap">
          <h2 id="features-title" className="lp-h2">شغل السنتر كله، من كتابة الامتحان لحد رسالة ولي الأمر</h2>

          <div className="lp-cards">
            <article className="lp-card lp-card-wide lp-split">
              <div>
                <h3>امتحان واحد، 4 نماذج</h3>
                <p>المفتاح في سطر واحد، وورقة الإجابة A4 بتشيل 40 سؤال، ولو أكتر بتكمّل في صفحة تانية. صوّر امتحان قديم والأسئلة تتكتب لوحدها، وكرره لمجموعة تانية بميعاد جديد.</p>
              </div>
              <div className="lp-forms" aria-hidden="true">
                {FORMS.map(([name, key]) => (
                  <div key={name} data-a="form"><b>نموذج {name}</b><span>{key}</span></div>
                ))}
              </div>
            </article>

            <article className="lp-card lp-card-blue">
              <h3>أونلاين من البيت</h3>
              <p>الطالب يدخل بكود، اختياري أو مقالي وبوقت محدد. كل خروج من الصفحة بيتسجل، وبعد 3 مرات الامتحان بيتسلم. ولو النت قطع، إجاباته محفوظة.</p>
            </article>

            <article className="lp-card lp-card-navy">
              <h3>مستر كنترول بيشرح للطالب غلطه</h3>
              <p>خطوة بخطوة بالذكاء الاصطناعي، وكل أخطائه متجمّعة في بنك واحد يراجعه.</p>
              <div className="lp-tutor" data-a="tutor">
                <div data-a="line">ليه إجابة سؤال 5 مش ج؟</div>
                <div data-a="line">القوة = الكتلة × العجلة<br /><b>2 × 3 = 6 نيوتن</b><br />انت جمعتهم بدل ما تضربهم.</div>
              </div>
            </article>

            <article className="lp-card lp-card-wide lp-split">
              <div>
                <h3>تعرف الطلبة وقعت فين</h3>
                <p>أصعب الأسئلة قدامك، وتشرحها الحصة الجاية. سؤال طلع غلط؟ عدّل درجته والمجاميع تتظبط لوحدها، وكشف Excel بضغطة.</p>
              </div>
              <ul className="lp-bars" data-a="bars">
                {STUDENTS.map(([name, grade]) => (
                  <li key={name}>
                    <span>{name}</span><b>{grade} من 20</b>
                    <div aria-hidden="true"><i data-a="bar" style={{ width: `${grade * 5}%` }} /></div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="lp-card lp-card-line">
              <h3>الطلبة يسجلوا نفسهم، وانت توافق</h3>
              <p><b>رابط وكود QR لكل مجموعة</b><br />الطالب يكتب اسمه ورقم ولي أمره، ويستنى موافقتك.</p>
              <p><b>استيراد الأسماء</b><br />من ملف Excel، أو صوّر الكشف الورقي والأسماء تتكتب لوحدها.</p>
              <p><b>مصاريف الطلبة</b><br />الطالب يحوّل على حسابك ويرفع الإيصال، وانت توافق. المبلغ كله ليك.</p>
            </article>
          </div>
        </div>
      </section>
      {motion && <motion.FeaturesMotion scope={root} />}
    </>
  );
}
