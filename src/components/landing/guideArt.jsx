import React from 'react';
import { Check, X } from 'lucide-react';

// رسومات صفحات الشرح. كلها للتوضيح بس ومخفية عن قارئ الشاشة، والكلام المهم مكتوب في الصفحة نفسها

const LETTERS = ['أ', 'ب', 'ج', 'د'];
const SHADED = [1, 0, 3, 2, 1, 0, 2, 3];

/** ورقة بابل شيت جوه كاميرا الموبايل، ودرجتها */
export function ScanArt() {
  return (
    <div className="lp-art lp-art-scan" aria-hidden="true">
      <div className="lp-phone">
        <div className="lp-screen">
          <div className="lp-screen-hint">حط الورقة جوه الإطار</div>
          <div className="lp-finder">
            <svg viewBox="0 0 152 220" width="152" height="220" fill="none" stroke="var(--lp-mint)" strokeWidth="4">
              <path d="M2 30V2h28M122 2h28v28M150 190v28h-28M30 218H2v-28" />
            </svg>
            <div className="lp-beam" />
            <div className="lp-paper">
              <svg viewBox="0 0 104 168">
                <path fill="var(--lp-navy)" d="M0 0h9v9H0zM95 0h9v9h-9zM0 159h9v9H0zM95 159h9v9h-9z" />
                {SHADED.map((right, row) => LETTERS.map((letter, i) => (
                  <circle
                    key={row + letter} cx={86 - i * 20} cy={24 + row * 17} r="6" strokeWidth="1.6"
                    stroke={i === right ? 'var(--lp-navy)' : 'var(--lp-bubble)'} fill={i === right ? 'var(--lp-navy)' : 'none'}
                  />
                )))}
              </svg>
            </div>
          </div>
          <div className="lp-shutter" />
        </div>
      </div>
      <div className="lp-result"><span>عمر خالد</span><b>17 من 20</b></div>
    </div>
  );
}

const POINTS = [['القانون', 1], ['التعويض', 1], ['الناتج', 1], ['وحدة القياس', 0]];

/** إجابة مقالي، ودرجة كل نقطة فيها */
export function EssayArt() {
  return (
    <div className="lp-art lp-art-essay" aria-hidden="true">
      <p><b>احسب القوة: الكتلة 2 كجم، والعجلة 3 م/ث²</b></p>
      <p className="lp-art-answer">القوة = الكتلة × العجلة<br />ق = 2 × 3 = 6</p>
      <ul>
        {POINTS.map(([name, mark]) => (
          <li key={name} data-lost={!mark || undefined}>
            {mark ? <Check strokeWidth={3} /> : <X strokeWidth={3} />}{name}<b>{mark}</b>
          </li>
        ))}
      </ul>
      <p className="lp-art-total">3 من 4</p>
    </div>
  );
}

/** سؤال طلع من صورة الورقة برسمته. note: تنبيه المدرس اللي تحته */
export function AskedQuestion({ note = 'اتأكد إن الرسمة مقصوصة صح' }) {
  return (
    <div className="lp-asked" aria-hidden="true">
      <p className="lp-asked-text">7. في الشكل المقابل، قراءة الأميتر تساوي</p>
      <svg viewBox="0 0 260 104" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M84 24H20v66h98M130 90h110V24h-48M168 24h-34M118 76v28M130 82v16" strokeLinejoin="round" />
        <path d="M84 24l5-8 9 16 9-16 9 16 9-16 5 8h4" strokeLinejoin="round" />
        <circle cx="180" cy="24" r="12" />
        <text x="180" y="28.5">A</text>
        <text x="109" y="50">6 Ω</text>
        <text x="124" y="70">12 V</text>
      </svg>
      <div className="lp-key-options">
        <span>1 أمبير</span><span data-right><Check strokeWidth={3} />2 أمبير</span><span>3 أمبير</span>
      </div>
      {note && <p className="lp-asked-note">{note}</p>}
    </div>
  );
}

/** السؤال، ومعاه كود الامتحان */
export function ExamArt() {
  return (
    <div className="lp-art lp-art-exam" aria-hidden="true">
      <AskedQuestion />
      <div className="lp-result"><span>كود الامتحان</span><b dir="ltr">K7M2XP</b></div>
    </div>
  );
}

/** الطالب جاوب السؤال وشاف درجته */
export function AnswerArt() {
  return (
    <div className="lp-art lp-art-exam" aria-hidden="true">
      <AskedQuestion note={null} />
      <div className="lp-result"><span>درجتك</span><b>17 من 20</b></div>
    </div>
  );
}

/** رسالة النتيجة على موبايل ولي الأمر */
export function ReportArt() {
  return (
    <div className="lp-art lp-chat" aria-hidden="true">
      <div className="lp-msg">
        تقرير عمر خالد في امتحان فيزياء، الوحدة الثالثة.
        <div><b>17 من 20</b><br />افتح التقرير الكامل</div>
      </div>
      <div className="lp-msg lp-msg-reply">وصل، شكراً يا مستر</div>
    </div>
  );
}

// نفس إجابات نموذج أ بترتيب كل نموذج، زي ما المنصة بتطلعها
const FORMS = [['أ', 'أ ب ج د ب'], ['ب', 'ج د ب أ ب'], ['ج', 'ب أ د ج ب'], ['د', 'ب د ج ب أ']];

export function FourForms() {
  return (
    <div className="lp-forms" aria-hidden="true">
      {FORMS.map(([name, key]) => (
        <div key={name} data-a="form"><b>نموذج {name}</b><span>{key}</span></div>
      ))}
    </div>
  );
}

/** سؤال متظلل فيه دايرتين، راجع للمدرس */
export function DoubtBubbles() {
  return (
    <div className="lp-doubt-art" aria-hidden="true">
      {[[6, [0]], [7, [1, 2]], [8, [3]]].map(([n, shaded]) => (
        <div key={n} data-doubt={shaded.length > 1 || undefined}>
          <b>{n}</b>
          {LETTERS.map((letter, i) => <i key={letter} data-on={shaded.includes(i) || undefined}>{letter}</i>)}
        </div>
      ))}
      <p>سؤال 7 فيه دايرتين. اختار الإجابة</p>
    </div>
  );
}

/** إجابة مقالي مستنية قرار المدرس */
export function DoubtEssay() {
  return (
    <div className="lp-doubt-art" aria-hidden="true">
      <span>إجابات مستنية قرارك</span>
      <b className="lp-doubt-name">ملك سامي، سؤال 3</b>
      <p>الخط مش واضح في آخر سطر. راجع الإجابة</p>
    </div>
  );
}
