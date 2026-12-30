import React, { useEffect, useState } from 'react';
import { ArrowRight, CirclePlay } from 'lucide-react';
import { PageHeader } from './AppShell';
import ClassGrader from './ClassGrader';
import EssayGrader from './EssayGrader';
import { GuideVideoModal } from './GuideVideo';
import PaperBalance, { MorePapersButton, PaperPackModal, usePaperBalance } from './PaperBalance';
import PaperGrader from './PaperGrader';

const MODES = [['class', 'ورق الفصل'], ['paper', 'ورقة واحدة'], ['question', 'سؤال مقالي']];
const ABOUT = {
  class: 'اعمل مرجع إجابات للامتحان مرة واحدة، وارفع ورق كل الطلبة. كل ورقة بتتصحّح على نفس المرجع، والقرار الأخير ليك.',
  paper: 'صوّر ورقة الامتحان المحلولة، وهنقرا أسئلتها وإجابات الطالب ونصحّحها ونحسب المجموع. والقرار الأخير ليك.',
  question: 'اكتب السؤال مرة واحدة، وصوّر إجابات طلابك واحدة ورا التانية. الذكاء الاصطناعي بيقرا الخط ويقترح الدرجة، والقرار الأخير ليك.'
};

/**
 * صفحة «مصحح الورق»: ورق فصل كامل على مرجع واحد، أو ورقة واحدة من صورتها، أو سؤال مقالي.
 * examSubject و fromExam: لو المدرس جه من صفحة امتحان، وساعتها بيصحّح سؤال مقالي منه
 */
export default function GraderPage({ examSubject, fromExam, onBack, onSubscribe }) {
  const [mode, setMode] = useState(fromExam ? 'question' : 'class');
  const [watching, setWatching] = useState(false);
  const [balance, refreshBalance] = usePaperBalance();
  const [buying, setBuying] = useState(false);
  const morePapers = balance && <MorePapersButton balance={balance} onBuy={() => setBuying(true)} onSubscribe={onSubscribe} />;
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
        description={ABOUT[mode]}
        actions={(
          <button type="button" onClick={() => setWatching(true)} className="btn-outline">
            <CirclePlay className="w-4 h-4" />
            شوف الشرح
          </button>
        )}
      />
      <div className="segmented mb-5" role="group" aria-label="هتصحّح إيه">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      {watching && <GuideVideoModal start="paper-grader" onClose={() => setWatching(false)} />}
      {mode !== 'question' && <PaperBalance balance={balance} onBuy={() => setBuying(true)} onSubscribe={onSubscribe} />}
      {buying && <PaperPackModal onClose={() => setBuying(false)} onPaid={refreshBalance} />}
      {/* كلهم بيفضلوا مكانهم، فاللي اتكتب مايضيعش لو بدّل بينهم */}
      <div hidden={mode !== 'class'}><ClassGrader balance={balance} refreshBalance={refreshBalance} morePapers={morePapers} /></div>
      <div hidden={mode !== 'paper'}><PaperGrader refreshBalance={refreshBalance} morePapers={morePapers} /></div>
      <div hidden={mode !== 'question'}><EssayGrader examSubject={examSubject} /></div>
    </div>
  );
}
