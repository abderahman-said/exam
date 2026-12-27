import React, { useState } from 'react';
import { ArrowLeft, Camera, X } from 'lucide-react';
import { KEY, LeadPaper, PlainPaper, SCORE } from './Paper';

const STEPS = [
  ['اكتب المفتاح واطبع الورقة', 'سطر واحد زي «أ ب ج د» يكفي. وورقة الإجابة تطلع جاهزة للطباعة، بـ 4 نماذج لو عايز.'],
  ['صوّرها بموبايلك', 'من غير سكانر ومن غير جهاز تصحيح. افتح الكاميرا، وحط الورقة جوه الإطار.'],
  ['الدرجة تطلع قدامك', 'كل إجابة بتتقارن بمفتاحك. ولو القراءة مش مؤكدة، بتراجعها بنفسك قبل ما الدرجة تتسجل.'],
  ['ولي الأمر يعرف', 'رابط تقرير لكل طالب على واتساب، وكشف درجات Excel للسنتر بضغطة.'],
];

// الورق المفرود حوالين ورقة عمر: [المكان من النص، الأسئلة الغلط]. الأبعد الأول علشان الأقرب يبقى فوقه
const FAN = [[-3, [2]], [3, [1, 5]], [-2, [0, 3, 6]], [2, []], [-1, [4]], [1, [2, 7]]];

/**
 * أول الصفحة وطريقة العمل في مشهد واحد: المسرح ثابت، والكلام بيعدّي جنبه.
 * الحركة نفسها في motion.js. من غيرها (أو مع تقليل الحركة) الكومة بتفضل ثابتة والخطوات بتتقري عادي.
 */
export default function PaperStory({ still, onStart, onEnterCode }) {
  return (
    <section className="story on-ink bg-ink text-white" data-motion={still ? 'off' : undefined}>
      <div className="story-stage" aria-hidden="true">
        <div className="story-shade" />
        <div className="story-anchor">
          {FAN.map(([k, wrong]) => (
            <div key={k} className="prop pile" data-k={k} style={{ '--k': k }}>
              <div className="deal"><PlainPaper wrong={wrong} stampSide={k > 0 ? 'right' : 'left'} /></div>
            </div>
          ))}
          <div className="prop phone phone-back" />
          <div className="prop phone phone-chat">
            <p className="chat-head">ولي أمر عمر</p>
            <div className="chat-msg">
              <p>السلام عليكم، دي نتيجة عمر في امتحان الفيزياء.</p>
              <p className="chat-score">{SCORE} <span>من {KEY.length}</span></p>
              <p className="chat-link">افتح التقرير</p>
            </div>
            <p className="chat-reply">تمام، شكراً جداً</p>
          </div>
          <div className="prop lead"><div className="deal"><LeadPaper /></div></div>
          <div className="prop phone phone-front">
            <div className="viewfinder"><i /><i /><i /><i /><b className="scanline" /></div>
            <span className="shutter"><Camera /></span>
          </div>
          <div className="prop keybar">
            {KEY.map((k, i) => <span key={i} className="key-letter">{'أبجد'[k]}</span>)}
          </div>
        </div>
      </div>

      <div className="story-hero">
        <div className="story-wrap">
          <h1 className="hero-title">
            <span className="rise"><span>الورق عليك،</span></span>{' '}
            <span className="rise"><span>والتصحيح علينا</span></span>
          </h1>
          <div className="mt-4 md:mt-5 flex flex-col md:flex-row md:items-start md:justify-between gap-6 md:gap-10">
            <p className="text-base lg:text-lg text-ink-200 max-w-md lg:max-w-xl">
              كَنترول منصة امتحانات للمدرسين والسناتر. اطبع الورق أو امتحن أونلاين، صحّح بكاميرا موبايلك، والنتيجة توصل لولي الأمر على واتساب.
            </p>
            <HeroActions onStart={onStart} onEnterCode={onEnterCode} />
          </div>
        </div>
      </div>

      <h2 id="how-it-works" className="sr-only">طريقة العمل</h2>
      <ol className="story-steps">
        {STEPS.map(([title, body], i) => (
          <li key={title} className="story-step">
            <div className="story-wrap">
              <div className="caption">
                <h3 className="font-bold text-2xl lg:text-4xl"><span className="tabular">{i + 1}. </span>{title}</h3>
                <p className="mt-2 lg:mt-4 text-base lg:text-lg text-ink-200 max-w-md">{body}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** الزرارين بيتبدلوا بخانة الكود في نفس المكان، من غير ما الصفحة تتحرك */
function HeroActions({ onStart, onEnterCode }) {
  const [entering, setEntering] = useState(false);
  const [code, setCode] = useState('');

  if (!entering) {
    return (
      <div className="flex flex-wrap gap-3 min-h-[52px] shrink-0">
        <button type="button" onClick={onStart} className="btn-primary btn-lg">
          ابدأ مجاناً
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => setEntering(true)} className="btn-outline btn-lg">معايا كود امتحان</button>
      </div>
    );
  }

  return (
    <form
      className="flex gap-2 w-full max-w-md md:w-80 lg:w-96 min-h-[52px] shrink-0 animate-fade-in"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) onEnterCode(code.trim().toUpperCase());
      }}
    >
      <label htmlFor="direct-code" className="sr-only">كود الامتحان</label>
      <input
        id="direct-code"
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="الكود اللي معاك"
        className="field h-[52px] flex-1 min-w-0 uppercase"
        autoComplete="off"
        autoFocus
      />
      <button type="submit" disabled={!code.trim()} className="btn-primary btn-lg">ادخل</button>
      <button type="button" onClick={() => setEntering(false)} className="btn-icon h-[52px]" aria-label="رجوع"><X className="w-5 h-5" /></button>
    </form>
  );
}
