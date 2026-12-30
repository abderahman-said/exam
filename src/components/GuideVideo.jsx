import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Modal, { ModalHeader } from './Modal';

// الفيديوهات في public/videos، كل واحد mp4 وصورته webp بنفس الاسم.
// لو فيديو اتغيّر، غيّر الملفين هناك وأوقات خطواته وطوله (seconds) بالثواني هنا.
// والصفحة الرئيسية بتعرض لقطة منه: نفس الاسم وآخره ‎-frame.webp
export const TEACHER_VIDEOS = [
  {
    id: 'teacher-guide',
    title: 'البداية',
    seconds: 156,
    chapters: [[5, 'افتح حسابك واشترك'], [56, 'ضيف طلابك'], [105, 'اعمل امتحان جديد']],
  },
  {
    id: 'paper-grader',
    title: 'مصحح الورق',
    seconds: 317,
    chapters: [
      [5, 'اعمل مرجع الإجابات'], [66, 'صحّح ورق الفصل'], [101, 'راجع وسجّل الدرجات'],
      [161, 'البابل شيت'], [207, 'ورقة واحدة'], [267, 'سؤال مقالي'],
    ],
  },
];
// فيديو الطالب بالطول ومتسجّل من موبايل، علشان الطلبة بتتفرج منه
export const STUDENT_VIDEOS = [
  {
    id: 'student-guide',
    title: 'شرح الطالب',
    seconds: 326,
    portrait: true,
    chapters: [[5, 'انضم وادخل حسابك'], [62, 'حل الامتحان'], [121, 'لو حصلت مشكلة'], [224, 'النتيجة والمراجعة']],
  },
];
export const GUIDE_LENGTH = 'دقيقتين ونص'; // أول فيديو للمدرس

export const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** اختيار الفيديو، والمشغّل، وتحته الخطوات.
 * الفيديو مابيتحمّلش غير لما يتشغّل، وصورته وأزراره لما الصفحة توصل قريب منه */
export default function GuideVideo({ student = false, start, autoPlay = false }) {
  const videos = student ? STUDENT_VIDEOS : TEACHER_VIDEOS;
  const [id, setId] = useState(start || videos[0].id);
  const [playing, setPlaying] = useState(autoPlay);
  const [near, setNear] = useState(autoPlay);
  const video = useRef(null);
  const { title, chapters, portrait } = videos.find((v) => v.id === id);

  // بيتفتح بضغطة، فالمتصفح بيسمح بالصوت. ولو منعه، زرار التشغيل قدامه
  useEffect(() => { if (playing) video.current.play().catch(() => {}); }, [id, playing]);

  useEffect(() => {
    if (near) return undefined;
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true); }, { rootMargin: '300px' });
    seen.observe(video.current);
    return () => seen.disconnect();
  }, [near]);

  const pick = (next) => {
    setId(next);
    setPlaying(true);
  };
  const playFrom = (seconds) => {
    video.current.currentTime = seconds;
    video.current.play().catch(() => {});
  };

  return (
    <div className="guide-video" data-portrait={portrait}>
      {videos.length > 1 && (
        <div className="guide-tabs" role="group" aria-label="اختار الفيديو">
          {videos.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === id} onClick={() => pick(v.id)}>{v.title}</button>
          ))}
        </div>
      )}
      <video
        key={id}
        ref={video}
        src={`/videos/${id}.mp4`}
        poster={near ? `/videos/${id}.webp` : undefined}
        width={portrait ? 1080 : 1920}
        height={portrait ? 1920 : 1080}
        controls={near}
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

export function GuideVideoModal({ student, start, onClose }) {
  return (
    <Modal label="فيديو الشرح" onClose={onClose} className={`${student ? 'sm:max-w-2xl' : 'sm:max-w-4xl'} space-y-4`}>
      <ModalHeader title="فيديو الشرح" description="من غير كلام، والشرح مكتوب على الشاشة." onClose={onClose} />
      <GuideVideo student={student} start={start} autoPlay />
    </Modal>
  );
}

/** سطر «شوف الشرح» تحت فورم الطالب: الدخول، والكود، والانضمام */
export function StudentGuideLink({ children = 'أول مرة؟' }) {
  const [watching, setWatching] = useState(false);
  return (
    <>
      <p className="lp-auth-more">
        {children}{' '}
        <button type="button" onClick={() => setWatching(true)} className="lp-auth-link lp-auth-tap">شوف الشرح في فيديو</button>
      </p>
      {watching && createPortal(<GuideVideoModal student onClose={() => setWatching(false)} />, document.body)}
    </>
  );
}
