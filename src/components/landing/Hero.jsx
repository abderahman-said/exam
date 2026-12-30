import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CirclePlay, X } from 'lucide-react';
import { GUIDE_LENGTH, GuideVideoModal } from '../GuideVideo';

export default function Hero() {
  const [watching, setWatching] = useState(false);

  return (
    <>
    <section className="lp-sky lp-hero">
      <div className="lp-wrap">
        <h1>صوّر الامتحان، والباقي علينا</h1>
        <p>منصة امتحانات للمدرسين والسناتر. الأسئلة تتكتب لوحدها بإجاباتها، والتصحيح أوتوماتيك، وتقرير كل طالب جاهز لولي أمره على واتساب.</p>
        <HeroActions />
        <button type="button" onClick={() => setWatching(true)} className="lp-watch">
          <CirclePlay aria-hidden="true" />
          شوف الشرح في {GUIDE_LENGTH}
        </button>
      </div>
    </section>
    {watching && <GuideVideoModal onClose={() => setWatching(false)} />}
    </>
  );
}

/** الزرارين بيتبدلوا بخانة الكود في نفس المكان */
function HeroActions() {
  const navigate = useNavigate();
  const [entering, setEntering] = useState(false);
  const [used, setUsed] = useState(false); // أول ظهور للصفحة من غير حركة
  const [code, setCode] = useState('');

  const toggle = (open) => {
    setUsed(true);
    setEntering(open);
  };

  if (!entering) {
    return (
      <div className={`lp-hero-actions ${used ? 'lp-swap' : ''}`}>
        <Link to="/teacher/login?register" className="lp-btn lp-btn-blue">ابدأ مجاناً</Link>
        <button type="button" onClick={() => toggle(true)} autoFocus={used} className="lp-btn lp-btn-white">معايا كود امتحان</button>
      </div>
    );
  }

  return (
    <form
      className="lp-hero-actions lp-code lp-swap"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) navigate(`/student/exam/${code.trim().toUpperCase()}`);
      }}
    >
      <label htmlFor="direct-code" className="sr-only">كود الامتحان</label>
      <input
        id="direct-code"
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="الكود اللي معاك"
        autoComplete="off"
        autoFocus
      />
      <button type="submit" disabled={!code.trim()} className="lp-btn lp-btn-blue">ادخل</button>
      <button type="button" onClick={() => toggle(false)} className="lp-code-close" aria-label="رجوع"><X className="w-5 h-5" aria-hidden="true" /></button>
    </form>
  );
}
