import React, { useRef, useState } from 'react';
import { Check } from 'lucide-react';

const WRONG = [4, 9, 15];

/**
 * رحلة الورقة من صورتها لحد ولي الأمر: أربع مشاهد. من غير حركة كلها في شكلها النهائي.
 * على الموبايل المشاهد في مكان واحد وبتتبدل لوحدها مرة، وأي خطوة تدوس عليها بتتعرض تاني
 */
export default function PaperJourney({ motion }) {
  const root = useRef(null);
  const play = useRef(null); // بتتملي من JourneyMotion على الموبايل
  const [step, setStep] = useState(0);
  const scene = (i) => ({ active: step === i, onPick: () => (play.current ? play.current(i) : setStep(i)) });

  return (
    <>
      <section id="how-it-works" ref={root} className="lp-sky lp-journey" aria-labelledby="journey-title">
        <h2 id="journey-title" className="sr-only">طريقة العمل</h2>
        <div className="lp-wrap">
          <div className="lp-stage" data-a="stage">
            <ol className="lp-scenes" role="list">
              <Scene {...scene(0)} title="1. صوّر ورقة الامتحان" body="بكاميرا موبايلك، أو ارفع الورقة PDF.">
                <div className="lp-phone" data-a="phone">
                  <div className="lp-screen">
                    <div className="lp-screen-hint">حط الورقة جوه الإطار</div>
                    <div className="lp-finder">
                      <svg data-a="frame" viewBox="0 0 152 220" width="152" height="220" fill="none" stroke="var(--lp-mint)" strokeWidth="4">
                        <path d="M2 30V2h28M122 2h28v28M150 190v28h-28M30 218H2v-28" />
                      </svg>
                      <div className="lp-beam" data-a="beam" />
                      <ExamPaper data-a="scan" />
                    </div>
                    <div className="lp-shutter" />
                  </div>
                </div>
              </Scene>

              <Scene {...scene(1)} title="2. الأسئلة تتكتب بإجاباتها" body="بيعلّم على الإجابة الصح، والسؤال اللي مش متأكد منه بينبّهك عليه تراجعه.">
                <div className="lp-key" data-a="key">
                  <div data-a="question">
                    <p>1. وحدة قياس القوة هي</p>
                    <div className="lp-key-options">
                      <span>جول</span>
                      <span data-right><Tick />نيوتن</span>
                      <span>وات</span>
                    </div>
                  </div>
                  <div data-a="question">
                    <p>2. الوزن = الكتلة × ......</p>
                    <div className="lp-key-options"><span data-right><Tick />عجلة الجاذبية</span></div>
                  </div>
                  <div data-a="question" className="lp-key-doubt">
                    <p>3. كتلة الجسم في الشكل</p>
                    <b data-a="doubt">مش متأكد من الإجابة، راجعها</b>
                  </div>
                </div>
              </Scene>

              <Scene {...scene(2)} title="3. التصحيح أوتوماتيك" body="الطلبة تحل بكود من الموبايل، أو على بابل شيت تصوّره.">
                <div className="lp-score" data-a="score">
                  <div>
                    <div className="lp-score-name">عمر خالد</div>
                    <div className="lp-soft">فيزياء، الوحدة الثالثة</div>
                  </div>
                  <div className="lp-grade">
                    <span className="lp-grade-number">
                      <svg viewBox="0 0 150 116" fill="none" stroke="var(--lp-red)" strokeWidth="4" strokeLinecap="round">
                        <path data-a="ring" pathLength="1" d="M108 12C62-2 10 18 8 58c-2 40 48 54 86 48 36-6 54-30 48-56C136 20 98 8 60 16" />
                      </svg>
                      <span data-a="grade">17</span>
                    </span>
                    <span>من 20</span>
                  </div>
                  <div className="lp-marks">
                    {Array.from({ length: 20 }, (_, i) => <i key={i} data-a="mark" data-wrong={WRONG.includes(i) || undefined} />)}
                  </div>
                  <div className="lp-soft" data-a="sum">17 صح و 3 غلط</div>
                </div>
              </Scene>

              <Scene {...scene(3)} title="4. ولي الأمر يعرف" body="رابط تقرير لكل طالب على واتساب، وكشف Excel للسنتر.">
                <div className="lp-chat" data-a="chat">
                  <div className="lp-msg" data-a="msg">
                    تقرير عمر خالد في امتحان فيزياء، الوحدة الثالثة.
                    <div><b>17 من 20</b><br />افتح التقرير الكامل</div>
                  </div>
                  <div className="lp-msg lp-msg-reply" data-a="msg">وصل، شكراً يا مستر</div>
                </div>
              </Scene>
            </ol>

            {/* الورقة اللي بتطير من الموبايل وتبقى أسئلة. جوه العنصر المتثبت عشان تتحرك معاه */}
            <ExamPaper className="lp-ghost" data-a="ghost" aria-hidden="true" />
          </div>
        </div>
      </section>
      {motion && <motion.JourneyMotion scope={root} play={play} onStep={setStep} />}
    </>
  );
}

function Scene({ title, body, active, onPick, children }) {
  return (
    <li data-active={active}>
      <div className="lp-scene-art" aria-hidden="true">{children}</div>
      <div className="lp-step">
        <h3>{title}</h3>
        <p>{body}</p>
        <button type="button" className="lp-step-tap" aria-pressed={active} aria-label={`اعرض مشهد ${title}`} onClick={onPick} />
      </div>
    </li>
  );
}

const Tick = () => <Check data-a="tick" strokeWidth={3} />;

/** ورقة امتحان مرسومة: تلات أسئلة، واحد منهم برسمة */
function ExamPaper({ className = '', ...rest }) {
  return (
    <div className={`lp-paper ${className}`} {...rest}>
      <svg viewBox="0 0 104 168" fill="none" stroke="var(--lp-bubble)" strokeWidth="3" strokeLinecap="round">
        <path stroke="var(--lp-navy)" strokeWidth="5" d="M32 4h40" />
        <path d="M102 24H30M102 34H58M94 46h-14M64 46h-14M34 46h-14" />
        <path d="M102 66H22M102 76H46" />
        <path d="M102 98H36M102 108H64" />
        <path stroke="var(--lp-navy)" strokeWidth="2" strokeLinejoin="round" d="M26 158h60L26 120zM26 150h8v8" />
      </svg>
    </div>
  );
}
