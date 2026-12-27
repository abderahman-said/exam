import React, { useRef, useState } from 'react';

const LETTERS = ['أ', 'ب', 'ج', 'د'];
const PICKED = [0, 1, 1, 3, 1, 0];
const WRONG = [4, 9, 15];

/**
 * رحلة الورقة: أربع مشاهد. من غير حركة كلها في شكلها النهائي.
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
              <Scene {...scene(0)} title="1. اكتب المفتاح واطبع" body="سطر واحد زي «أ ب ج د» يكفي، وورقة الإجابة تطلع جاهزة.">
                <div className="lp-sheet" data-a="sheet">
                  <div className="lp-sheet-title">فيزياء، الوحدة الثالثة</div>
                  <div className="lp-sheet-name">الاسم:</div>
                  {PICKED.map((_, row) => (
                    <div key={row} className="lp-sheet-row">
                      <span>{row + 1}</span>
                      {LETTERS.map((l) => <i key={l}>{l}</i>)}
                    </div>
                  ))}
                </div>
              </Scene>

              <Scene {...scene(1)} title="2. صوّرها بموبايلك" body="من غير سكانر ومن غير جهاز تصحيح.">
                <div className="lp-phone" data-a="phone">
                  <div className="lp-screen">
                    <div className="lp-screen-hint">حط الورقة جوه الإطار</div>
                    <div className="lp-finder">
                      <svg data-a="frame" viewBox="0 0 152 220" width="152" height="220" fill="none" stroke="var(--lp-mint)" strokeWidth="4">
                        <path d="M2 30V2h28M122 2h28v28M150 190v28h-28M30 218H2v-28" />
                      </svg>
                      <div className="lp-beam" data-a="beam" />
                      <MarkedPaper data-a="scan" />
                    </div>
                    <div className="lp-shutter" />
                  </div>
                </div>
              </Scene>

              <Scene {...scene(2)} title="3. الدرجة تطلع قدامك" body="ولو القراية مش مؤكدة، بتراجعها قبل ما تتسجل.">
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

            {/* الورقة المتظللة اللي بتطير للموبايل. جوه العنصر المتثبت عشان تتحرك معاه */}
            <MarkedPaper className="lp-ghost" data-a="ghost" aria-hidden="true" />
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

function MarkedPaper({ className = '', ...rest }) {
  return (
    <div className={`lp-mini ${className}`} {...rest}>
      <b />
      {PICKED.map((picked, row) => (
        <div key={row}>
          {LETTERS.map((l, i) => <i key={l} data-on={i === picked || undefined} />)}
        </div>
      ))}
    </div>
  );
}
