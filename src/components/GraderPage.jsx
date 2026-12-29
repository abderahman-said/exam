import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from './AppShell';
import EssayGrader from './EssayGrader';
import PaperGrader from './PaperGrader';

const MODES = [['paper', 'ورقة كاملة'], ['question', 'سؤال مقالي واحد']];

/**
 * صفحة «مصحح الورق»: ورقة امتحان كاملة من صورتها، أو سؤال مقالي واحد لأوراق كتير.
 * examSubject و fromExam: لو المدرس جه من صفحة امتحان، وساعتها بيصحّح سؤال مقالي منه
 */
export default function GraderPage({ examSubject, fromExam, onBack }) {
  const [mode, setMode] = useState(fromExam ? 'question' : 'paper');
  useEffect(() => {
    if (fromExam) setMode('question');
  }, [fromExam]);

  return (
    <div className="text-right">
      <button type="button" onClick={onBack} className={`btn-ghost btn-sm -mr-2 mb-3 ${fromExam ? '' : 'lg:hidden'}`}>
        <ArrowRight className="w-4 h-4" />
        {fromExam ? 'رجوع للامتحان' : 'رجوع'}
      </button>
      <PageHeader
        title="مصحح الورق"
        description={mode === 'paper'
          ? 'صوّر ورقة الامتحان المحلولة، وهنقرا أسئلتها وإجابات الطالب ونصحّحها ونحسب المجموع. والقرار الأخير ليك.'
          : 'اكتب السؤال مرة واحدة، وصوّر إجابات طلابك واحدة ورا التانية. الذكاء الاصطناعي بيقرا الخط ويقترح الدرجة، والقرار الأخير ليك.'}
      />
      <div className="segmented mb-5" role="group" aria-label="هتصحّح إيه">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      {/* الاتنين بيفضلوا مكانهم، فاللي اتكتب مايضيعش لو بدّل بينهم */}
      <div hidden={mode !== 'paper'}><PaperGrader /></div>
      <div hidden={mode !== 'question'}><EssayGrader examSubject={examSubject} /></div>
    </div>
  );
}
