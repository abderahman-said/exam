import React from 'react';
import { Check } from 'lucide-react';
import { AskedQuestion } from './landing/guideArt';

// مشاهد صفحات الدخول. للتوضيح بس ومخفية عن قارئ الشاشة، والحركة كلها في auth.css.
// كل عنصر مكتوب بشكله النهائي، فاللي مقفّل الحركة على جهازه بيشوف المشهد كامل

const LETTERS = ['أ', 'ب', 'ج', 'د'];
const SHADED = [1, 0, 3, 2, 1, 0, 2, 3];
const WRONG_ROW = 5;
const RESULTS = [['عمر خالد', 17], ['ملك سامي', 19], ['يوسف علي', 14]];
const CODE = [...'K7M2XP'];

/** رقم بيعدّ لحد قيمته */
const Count = ({ to }) => <span className="lp-count" style={{ '--to': to }} />;

function TeacherScene() {
  return (
    <div className="lp-scene lp-scene-teacher">
      <div className="lp-scene-paper">
        <svg viewBox="0 0 104 168">
          <path fill="var(--lp-navy)" d="M0 0h9v9H0zM95 0h9v9h-9zM0 159h9v9H0zM95 159h9v9h-9z" />
          {SHADED.map((right, row) => LETTERS.map((letter, i) => (
            <circle
              key={row + letter} cx={86 - i * 20} cy={24 + row * 17} r="6" strokeWidth="1.4"
              stroke={i === right ? 'var(--lp-navy)' : 'var(--lp-bubble)'}
              className={i === right ? (row === WRONG_ROW ? 'lp-mark-wrong' : 'lp-mark-right') : undefined}
              fill="none" style={{ '--row': row }}
            />
          )))}
        </svg>
        <div className="lp-scene-beam" />
      </div>
      <ul className="lp-scene-results">
        {RESULTS.map(([name, mark], i) => (
          <li key={name} style={{ '--n': i }}>{name}<b><Count to={mark} /> من 20</b></li>
        ))}
      </ul>
    </div>
  );
}

function StudentScene() {
  return (
    <div className="lp-scene lp-scene-student">
      <AskedQuestion note={null} />
      <div className="lp-scene-chip">درجتك<b><Count to={17} /> من 20</b></div>
    </div>
  );
}

function CodeScene() {
  return (
    <div className="lp-scene lp-scene-code">
      <CodeBoxes />
      <div className="lp-scene-name">هتدخل باسم<b>عمر خالد</b></div>
      <div className="lp-scene-chip"><Check strokeWidth={3} />ابدأ الامتحان</div>
    </div>
  );
}

const CodeBoxes = () => (
  <div className="lp-code-boxes" dir="ltr">{CODE.map((c, i) => <i key={c} style={{ '--n': i }}><b>{c}</b></i>)}</div>
);

const SCENES = { teacher: TeacherScene, student: StudentScene, code: CodeScene };

/** المشهد الكبير جنب الفورم على الشاشة الواسعة */
export default function AuthScene({ scene }) {
  const Scene = SCENES[scene];
  return <div aria-hidden="true" className="lp-auth-scene"><Scene /></div>;
}

/** نفس الفكرة في سطر تحت العنوان على الموبايل: فقاعات بتتصحّح، أو كود بيتكتب */
export function SceneStrip({ scene }) {
  return (
    <div className="lp-strip" aria-hidden="true">
      {scene === 'code' ? <CodeBoxes /> : (
        <>
          {SHADED.map((right, i) => <i key={i} data-wrong={i === WRONG_ROW || undefined} style={{ '--n': i }}>{LETTERS[right]}</i>)}
          <b><Count to={7} /> من 8</b>
        </>
      )}
    </div>
  );
}
