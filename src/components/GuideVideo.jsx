import React, { useEffect, useRef } from 'react';
import Modal, { ModalHeader } from './Modal';

// فيديو الشرح في public/videos. لو الفيديو اتغيّر، غيّر الملفين هناك وأوقات الخطوات والمدة هنا
const VIDEO = '/videos/teacher-guide.mp4';
const POSTER = '/videos/teacher-guide.jpg';
export const GUIDE_LENGTH = 'دقيقتين ونص';
const CHAPTERS = [
  [5, 'افتح حسابك واشترك'],
  [56, 'ضيف طلابك'],
  [105, 'اعمل امتحان جديد'],
];

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** المشغّل وتحته الخطوات، وكل خطوة بتودّي لمكانها في الفيديو. الفيديو مابيتحمّلش غير لما يتشغّل */
export default function GuideVideo({ autoPlay = false }) {
  const video = useRef(null);
  const playFrom = (seconds) => {
    video.current.currentTime = seconds;
    video.current.play().catch(() => {});
  };

  // بيتفتح بضغطة، فالمتصفح بيسمح بالصوت. ولو منعه، زرار التشغيل قدامه
  useEffect(() => { if (autoPlay) video.current.play().catch(() => {}); }, [autoPlay]);

  return (
    <div className="guide-video">
      <video
        ref={video}
        src={VIDEO}
        poster={POSTER}
        width="1920"
        height="1080"
        controls
        playsInline
        preload="none"
        aria-label="فيديو شرح كنترول للمدرس، من غير كلام، والشرح مكتوب على الشاشة"
      />
      <ol role="list" aria-label="خطوات الفيديو">
        {CHAPTERS.map(([at, title], i) => (
          <li key={title}>
            <button type="button" onClick={() => playFrom(at)}>
              <b aria-hidden="true">{i + 1}</b>
              <span>{title}</span>
              <time>{clock(at)}</time>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function GuideVideoModal({ onClose }) {
  return (
    <Modal label="فيديو الشرح" onClose={onClose} className="sm:max-w-4xl space-y-4">
      <ModalHeader title="كنترول في 3 خطوات" description="من غير كلام، والشرح مكتوب على الشاشة." onClose={onClose} />
      <GuideVideo autoPlay />
    </Modal>
  );
}
