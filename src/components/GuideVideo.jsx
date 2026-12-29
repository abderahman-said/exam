import React, { useEffect, useRef, useState } from 'react';
import Modal, { ModalHeader } from './Modal';

// الفيديوهات في public/videos، كل واحد mp4 وصورته jpg بنفس الاسم.
// لو فيديو اتغيّر، غيّر الملفين هناك وأوقات خطواته بالثواني هنا
const VIDEOS = [
  {
    id: 'teacher-guide',
    title: 'البداية',
    chapters: [[5, 'افتح حسابك واشترك'], [56, 'ضيف طلابك'], [105, 'اعمل امتحان جديد']],
  },
  {
    id: 'paper-grader',
    title: 'مصحح الورق',
    chapters: [[5, 'اختار مرجع الإجابات'], [23, 'ارفع ورق الطلبة'], [38, 'راجع وسجّل الدرجات']],
  },
  {
    id: 'assistant',
    title: 'المساعد',
    chapters: [[5, 'اسأل عن الفصل كله'], [35, 'اسأل عن طالب باسمه'], [52, 'انسخ الرد وابعته']],
  },
];
export const GUIDE_LENGTH = 'دقيقتين ونص'; // أول فيديو

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** اختيار الفيديو، والمشغّل، وتحته الخطوات. الفيديو مابيتحمّلش غير لما يتشغّل */
export default function GuideVideo({ start = VIDEOS[0].id, autoPlay = false }) {
  const [id, setId] = useState(start);
  const [playing, setPlaying] = useState(autoPlay);
  const video = useRef(null);
  const { title, chapters } = VIDEOS.find((v) => v.id === id);

  // بيتفتح بضغطة، فالمتصفح بيسمح بالصوت. ولو منعه، زرار التشغيل قدامه
  useEffect(() => { if (playing) video.current.play().catch(() => {}); }, [id, playing]);

  const pick = (next) => {
    setId(next);
    setPlaying(true);
  };
  const playFrom = (seconds) => {
    video.current.currentTime = seconds;
    video.current.play().catch(() => {});
  };

  return (
    <div className="guide-video">
      <div className="guide-tabs" role="group" aria-label="اختار الفيديو">
        {VIDEOS.map((v) => (
          <button key={v.id} type="button" aria-pressed={v.id === id} onClick={() => pick(v.id)}>{v.title}</button>
        ))}
      </div>
      <video
        key={id}
        ref={video}
        src={`/videos/${id}.mp4`}
        poster={`/videos/${id}.jpg`}
        width="1920"
        height="1080"
        controls
        playsInline
        preload="none"
        aria-label={`فيديو «${title}»، من غير كلام، والشرح مكتوب على الشاشة`}
      />
      <ol role="list" aria-label="خطوات الفيديو">
        {chapters.map(([at, step], i) => (
          <li key={step}>
            <button type="button" onClick={() => playFrom(at)}>
              <b aria-hidden="true">{i + 1}</b>
              <span>{step}</span>
              <time>{clock(at)}</time>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function GuideVideoModal({ start, onClose }) {
  return (
    <Modal label="فيديو الشرح" onClose={onClose} className="sm:max-w-4xl space-y-4">
      <ModalHeader title="فيديو الشرح" description="من غير كلام، والشرح مكتوب على الشاشة." onClose={onClose} />
      <GuideVideo start={start} autoPlay />
    </Modal>
  );
}
