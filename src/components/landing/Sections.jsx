import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import Logo from '../Logo';
import PricingSection from '../PricingSection';
import Chapters from './Chapters';
import DemoSheet from './DemoSheet';
import { PlainPaper } from './Paper';
import Questions from './Questions';

/** كل اللي تحت المشهد الأول. بيتحمّل بعد ما أول الصفحة تظهر */
export default function Sections({ onStart }) {
  const navigate = useNavigate();

  return (
    <>
      <Chapters />

      <section id="try" className="on-green scroll-mt-16">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-16 lg:py-28 grid lg:grid-cols-[1fr_minmax(0,480px)] gap-10 lg:gap-16 items-center">
          <div>
            <h2 className="font-bold text-3xl lg:text-4xl text-balance">اكتب مفتاحك، وشوفها بتتصحح</h2>
            <p className="mt-4 text-base lg:text-lg text-white max-w-md">
              جرّب من غير حساب. غيّر أي حرف في المفتاح، ودوس «ورقة طالب» تشوف الدرجة اتغيّرت إزاي.
            </p>
          </div>
          <DemoSheet />
        </div>
      </section>

      <PricingSection onStart={onStart} />

      <Questions />

      <section id="portals" className="on-ink bg-ink text-white overflow-clip scroll-mt-16">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 pt-16 lg:pt-28 grid lg:grid-cols-[1fr_auto] gap-12 lg:gap-24 items-end">
          <div className="lg:pb-28">
            <h2 className="display">خلّص ورق الأسبوع ده</h2>
            <button onClick={onStart} className="btn-primary btn-lg mt-6">
              ابدأ مجاناً
              <ArrowLeft className="w-4 h-4" />
            </button>
            <ul className="mt-12 grid sm:grid-cols-3 gap-x-8 gap-y-7">
              <Door title="للمعلم والسنتر" body="امتحاناتك ومجموعاتك ونتايج طلابك في لوحة واحدة." action="ادخل لوحة المعلم" onClick={() => navigate('/teacher/login')} />
              <Door title="للطالب" body="حساب واحد لكل امتحاناتك عند كل مدرسينك، ومعاه بنك أخطائك." action="ادخل حساب الطالب" onClick={() => navigate('/student/login')} />
              <Door title="لولي الأمر" body="التقرير بيوصلك على واتساب. افتح الرابط وهتلاقي الدرجة، من غير حساب." />
            </ul>
          </div>
          <div className="tidy mx-auto lg:mx-0 -mb-16 lg:-mb-10" aria-hidden="true">
            <PlainPaper /><PlainPaper /><PlainPaper wrong={[5]} />
          </div>
        </div>
      </section>

      <footer className="on-ink bg-ink text-ink-200 relative border-t border-white/15">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs">
          <Logo size="xs" variant="dark" />
          <div className="flex items-center gap-2">
            <span>© {new Date().getFullYear()} كَنترول، منصة امتحانات للسناتر المصرية</span>
            <button onClick={() => navigate('/owner-portal')} className="btn-icon" aria-label="لوحة الإدارة" title="لوحة الإدارة">
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}

function Door({ title, body, action, onClick }) {
  return (
    <li>
      <h3 className="font-bold text-lg">{title}</h3>
      <p className="mt-1 text-sm text-ink-200">{body}</p>
      {action && (
        <button onClick={onClick} className="mt-2 min-h-11 text-sm font-semibold underline underline-offset-4 decoration-white/50 hover:decoration-white">
          {action}
        </button>
      )}
    </li>
  );
}
