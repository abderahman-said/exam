import React, { useEffect, useRef, useState } from 'react';
import { Clock, FileSpreadsheet, Link2, Type } from 'lucide-react';
import ModelsDemo from './ModelsDemo';
import ResultsDemo from './ResultsDemo';

const PAID = 'في الباقات المدفوعة';

/* كل مميزات المنصة، بترتيب شغل المدرس. كل سطر هنا موجود فعلاً في المنصة */
const CHAPTERS = [
  {
    id: 'prepare',
    when: 'قبل الامتحان',
    problem: 'الطلبة بتنقل من بعض',
    title: 'امتحان واحد، 4\u00a0نماذج جاهزة للطباعة',
    Visual: ModelsDemo,
    panel: 'bg-grade-100',
    features: [
      ['مفتاح في سطر واحد', 'اكتب «أ ب ج د» وخلاص، من غير ما تكتب الأسئلة.'],
      ['ورقة إجابة A4', 'بتطلع بعدد أسئلتك، ولو أكتر من 40 سؤال بتكمّل في صفحة تانية.'],
      ['أسئلة من صورة', 'صوّر الامتحان، والأسئلة تتكتب لوحدها وتراجعها.', PAID],
      ['نسخة لكل مجموعة', 'كرّر الامتحان لمجموعات تانية بكود جديد.'],
    ],
  },
  {
    id: 'during',
    when: 'وقت الامتحان',
    problem: 'طالب ماقدرش ييجي السنتر',
    title: 'ورق في السنتر، أو أونلاين من البيت',
    Visual: OnlineExam,
    panel: 'bg-ink-200',
    features: [
      ['تصحيح بالكاميرا', 'من موبايلك، من غير سكانر. والقراءة اللي مش مؤكدة بتتعرض عليك الأول.'],
      ['امتحان أونلاين بكود', 'اختياري وأكمل ومقالي، بوقت محدد.'],
      ['متابعة الخروج من الصفحة', 'بيتسجّل كل خروج، وبعد 3 مرات الامتحان بيتسلّم لوحده.'],
      ['النت قطع؟', 'إجابات الطالب محفوظة على جهازه، ويكمّل لما يرجع.'],
    ],
  },
  {
    id: 'after',
    when: 'بعد التصحيح',
    problem: 'سؤال طلع غلط بعد الامتحان',
    title: 'عدّل درجة سؤال، والمجاميع تتظبط لوحدها',
    Visual: ResultsDemo,
    panel: 'bg-warn-100',
    features: [
      ['أصعب الأسئلة', 'تعرف الطلبة وقعت فين، وتشرح إيه الحصة الجاية.'],
      ['كشف درجات Excel', 'بضغطة، بأسماء الطلبة ودرجاتهم.'],
      ['تصحيح المقالي', 'صوّر إجابة الطالب، والذكاء الاصطناعي يقترح الدرجة وانت تقرر.', PAID],
      ['طلبات المراجعة', 'الطالب يعترض على سؤال، وانت توافق أو توضّحله.'],
    ],
  },
  {
    id: 'families',
    when: 'الطالب وولي الأمر',
    problem: 'ولي الأمر بيسأل: ابني جاب كام؟',
    title: 'النتيجة توصله، والطالب يفهم غلطه',
    Visual: FamilyView,
    panel: 'bg-grade-200',
    features: [
      ['تقرير على واتساب', 'رابط فيه الدرجة وكل سؤال، من غير تطبيق ولا حساب.'],
      ['شهادة تقدير', 'باسم الطالب واسمك، جاهزة للطباعة.'],
      ['بنك الأخطاء', 'كل سؤال الطالب غلط فيه متجمّع في مكان واحد يراجعه.'],
      ['مستر كَنترول', 'بيشرح السؤال خطوة بخطوة بالذكاء الاصطناعي.', 'عدد مرات محدد لكل طالب'],
    ],
  },
  {
    id: 'center',
    when: 'إدارة السنتر',
    problem: 'بتكتب أسماء الطلبة واحد واحد',
    title: 'الطلبة يسجلوا نفسهم، وانت توافق',
    Visual: GroupView,
    panel: 'bg-ink-200',
    features: [
      ['رابط وكود QR لكل مجموعة', 'الطالب يكتب اسمه ورقم ولي أمره، ويستنى موافقتك.'],
      ['استيراد الأسماء', 'من ملف Excel، أو الصق الكشف مرة واحدة.'],
      ['كشف ورقي بالكاميرا', 'صوّر الكشف، والأسماء تتكتب لوحدها وتراجعها.', PAID],
      ['مصاريف الطلبة', 'رقم فودافون كاش أو انستاباي بتاعك بيظهر للطالب، والمبلغ كله ليك.'],
    ],
  },
];

/** المميزات: فهرس ثابت على الجنب بفقاعات، والفقاعة بتتظلل مع المرحلة اللي قدامك */
export default function Chapters() {
  const [active, setActive] = useState(0);
  const list = useRef(null);

  useEffect(() => {
    const items = [...list.current.children];
    const io = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting);
      if (hit) setActive(items.indexOf(hit.target));
    }, { rootMargin: '-45% 0px -54% 0px' });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="features" className="bg-white scroll-mt-16" aria-labelledby="features-title">
      <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-28">
        <div className="max-w-2xl">
          <h2 id="features-title" className="font-bold text-3xl lg:text-4xl text-balance">من كتابة الامتحان لحد رسالة ولي الأمر</h2>
          <p className="mt-4 text-base lg:text-lg text-ink-700">كل اللي المنصة بتعمله، بترتيب شغلك.</p>
        </div>

        <div className="mt-12 lg:mt-20 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-16">
          <nav className="hidden lg:block" aria-label="مراحل الامتحان">
            <ol className="sticky top-28 space-y-1">
              {CHAPTERS.map((c, i) => (
                <li key={c.id}>
                  <a href={`#${c.id}`} className="rail-link" aria-current={i === active ? 'true' : undefined}>
                    <span className="rail-bubble" aria-hidden="true" />
                    {c.when}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div ref={list} className="space-y-20 lg:space-y-32">
            {CHAPTERS.map((c) => <Chapter key={c.id} {...c} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

function Chapter({ id, when, problem, title, Visual, panel, features }) {
  return (
    <article id={id} className="chapter scroll-mt-24" aria-labelledby={`${id}-title`}>
      <p className="lg:hidden mb-3 flex items-center gap-2 text-sm font-semibold text-ink-700">
        <span className="rail-bubble rail-bubble-on" aria-hidden="true" />
        {when}
      </p>
      <p className="flex items-center gap-3 text-base lg:text-lg">
        <span><span className="strike">{problem}</span></span>
        <svg className="tick" viewBox="0 0 48 40" fill="none" aria-hidden="true">
          <path d="M4 22c5 3 8 8 11 14C22 20 31 9 45 3" pathLength="1" />
        </svg>
      </p>
      <h3 id={`${id}-title`} className="chapter-title mt-2 lg:mt-3 font-bold text-2xl lg:text-3xl text-balance">{title}</h3>

      <div className={`mt-6 lg:mt-8 rounded-sheet ${panel} p-4 sm:p-8 lg:p-12 flex items-center justify-center lg:min-h-[27rem]`}>
        <Visual />
      </div>

      <dl className="mt-6 lg:mt-8 grid sm:grid-cols-2 gap-x-10">
        {features.map(([name, body, tag]) => (
          <div key={name} className="py-4 border-b border-rule">
            <dt className="font-bold text-base flex flex-wrap items-center gap-x-3 gap-y-1">
              {name}
              {tag && <span className="chip-ink">{tag}</span>}
            </dt>
            <dd className="mt-1 text-sm text-ink-700">{body}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

/* ---------- أشكال من شاشات المنصة ---------- */

function OnlineExam() {
  return (
    <div className="w-full max-w-2xl grid sm:grid-cols-[minmax(0,17rem)_1fr] gap-4 sm:gap-6 items-center" aria-hidden="true">
      <div className="mock w-full">
        <div className="flex items-center justify-between px-4 h-12 bg-ink text-white text-sm rounded-t-[inherit]">
          <span className="font-bold">سؤال 5 من 20</span>
          <span className="flex items-center gap-1.5 tabular"><Clock className="w-4 h-4" /> 18:42</span>
        </div>
        <div className="p-4">
          <p className="font-bold text-sm">جسم كتلته 2 كجم وعجلته 3 م/ث². القوة المؤثرة عليه:</p>
          <ul className="mt-3 space-y-2 text-sm">
            {[['أ', '1.5 نيوتن'], ['ب', '6 نيوتن'], ['ج', '5 نيوتن'], ['د', '9 نيوتن']].map(([l, t]) => (
              <li key={l} className={`flex items-center gap-3 rounded-lg border px-3 h-11 ${l === 'ب' ? 'border-ink bg-ink-100 font-semibold' : 'border-rule'}`}>
                <span className={`bubble w-6 h-6 text-xs ${l === 'ب' ? 'bubble-filled' : ''}`}>{l}</span>{t}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mock w-full">
        <p className="px-4 sm:px-5 py-3 font-bold text-sm border-b border-rule">مجموعة السبت</p>
        <ul className="px-4 sm:px-5 text-sm">
          {[['ملك سامي', 'ورقة بالكاميرا', 'chip-grade', '19 من 20'], ['عمر خالد', 'ورقة بالكاميرا', 'chip-grade', '17 من 20'], ['جنى محمود', 'أونلاين، خرجت مرة', 'chip-warn', '12 من 20'], ['زياد حسن', 'ورقة بالكاميرا', 'chip-ink', 'راجع القراءة']].map(([name, how, chip, state]) => (
            <li key={name} className="flex items-center gap-3 py-3 border-b border-rule last:border-0">
              <span className="flex-1 min-w-0">
                <span className="block font-semibold">{name}</span>
                <span className="block text-xs text-ink-600">{how}</span>
              </span>
              <span className={`${chip} tabular`}>{state}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function FamilyView() {
  return (
    <div className="w-full max-w-2xl grid sm:grid-cols-2 gap-4 sm:gap-6 items-center" aria-hidden="true">
      <div className="mock w-full p-5">
        <p className="text-xs text-ink-600">تقرير نتيجة</p>
        <p className="mt-1 font-bold text-lg">عمر خالد</p>
        <p className="text-sm text-ink-700">فيزياء، الوحدة الثالثة</p>
        <p className="mt-4 font-bold tabular"><span className="text-3xl text-grade-700">17</span> <span className="text-base">من 20</span></p>
        <ul className="mt-4 grid grid-cols-10 gap-1.5">
          {Array.from({ length: 20 }, (_, i) => (
            <li key={i} className={`bubble aspect-square text-[0.6875rem] tabular ${[4, 6, 14].includes(i) ? 'bubble-wrong' : 'bubble-right'}`}>{i + 1}</li>
          ))}
        </ul>
      </div>
      <div className="mock w-full overflow-hidden">
        <p className="bg-ink text-white font-bold text-sm px-5 py-3">مستر كَنترول</p>
        <div className="p-4 space-y-3 text-sm">
          <p className="bg-ink text-white rounded-lg px-3.5 py-2.5 w-fit ml-8">ليه إجابة سؤال 5 مش ج؟</p>
          <div className="bg-ink-100 rounded-lg px-3.5 py-2.5 mr-8 space-y-1">
            <p>القوة = الكتلة × العجلة.</p>
            <p className="font-bold tabular">2 × 3 = 6 نيوتن</p>
            <p>انت جمعتهم بدل ما تضربهم، علشان كده طلعت 5.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GroupView() {
  return (
    <div className="mock w-full max-w-2xl" aria-hidden="true">
      <div className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 border-b border-rule">
        <div>
          <p className="font-bold text-base">السبت 5 مساءً</p>
          <p className="text-xs text-ink-600">تالتة ثانوي، فيزياء، 38 طالب</p>
        </div>
        <ul className="flex flex-wrap gap-2 text-xs font-semibold">
          {[[Link2, 'رابط التسجيل'], [FileSpreadsheet, 'ملف Excel'], [Type, 'لصق الأسماء']].map(([Icon, label]) => (
            <li key={label} className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-rule-strong"><Icon className="w-4 h-4 text-ink-600" />{label}</li>
          ))}
        </ul>
      </div>
      <p className="px-4 sm:px-5 pt-4 font-bold text-sm">3 طلاب مستنيين موافقتك</p>
      <ul className="px-4 sm:px-5 pb-2 text-sm">
        {['سلمى إبراهيم', 'كريم وائل', 'نور الدين أشرف'].map((name) => (
          <li key={name} className="flex items-center gap-3 py-2.5 border-b border-rule last:border-0">
            <span className="flex-1 min-w-0 truncate">{name}</span>
            <span className="flex items-center h-9 px-3 rounded-lg text-xs font-semibold text-ink-600">ارفض</span>
            <span className="flex items-center h-9 px-3 rounded-lg text-xs font-semibold bg-grade text-white">اقبل</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
