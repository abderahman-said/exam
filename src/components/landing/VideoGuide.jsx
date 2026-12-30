import React, { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { STUDENT_VIDEOS, TEACHER_VIDEOS, clock } from '../GuideVideo';

const VIDEOS = [
  ...TEACHER_VIDEOS.map((v) => ({ ...v, who: 'للمدرس' })),
  ...STUDENT_VIDEOS.map((v) => ({ ...v, who: 'للطالب' })),
];

/** المشغّل، وجنبه التلات فيديوهات، وتحته خطوات الفيديو اللي شغال.
 * ملف الفيديو مابيتطلبش غير بعد ضغطة، والصور لقطات من الفيديوهات نفسها (‎-frame.webp)
 * وبتتحمّل لما الصفحة توصل قريب من القسم: loading="lazy" لوحدها بتجيبها مع فتح الصفحة لأن القسم مش بعيد */
export default function VideoGuide() {
  const [id, setId] = useState(VIDEOS[0].id);
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(0);
  const [near, setNear] = useState(false);
  const theatre = useRef(null);
  const player = useRef(null);
  const { title, chapters, seconds, portrait } = VIDEOS.find((v) => v.id === id);

  // التشغيل بييجي بعد ضغطة دايماً، فالمتصفح بيسمح بالصوت. ولو منعه، أزرار المشغّل ظاهرة
  useEffect(() => { if (started) player.current.play().catch(() => {}); }, [id, started]);

  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      seen.disconnect();
    }, { rootMargin: '300px' });
    seen.observe(theatre.current);
    return () => seen.disconnect();
  }, []);

  const start = () => {
    setStarted(true);
    player.current.focus({ preventScroll: true }); // زرار التشغيل بيختفي، فالكيبورد يكمّل من المشغّل
  };
  const pick = (next) => {
    setStarted(true);
    if (next === id) {
      player.current.play().catch(() => {});
      return;
    }
    setId(next);
    setTime(0);
  };
  const playFrom = (at) => {
    setStarted(true);
    player.current.currentTime = at;
    player.current.play().catch(() => {});
  };

  return (
    <section id="video" className="lp-video" aria-labelledby="video-title">
      <div className="lp-wrap">
        <h2 id="video-title" className="lp-h2">شوف كنترول وهو شغال</h2>
        <p className="lp-video-lead">تلات فيديوهات من الموقع نفسه. من غير كلام، والشرح مكتوب على الشاشة.</p>

        <div ref={theatre} className="lp-theatre">
          <div className="lp-screenbox" data-portrait={portrait}>
            <video
              key={id}
              ref={player}
              src={`/videos/${id}.mp4`}
              width={portrait ? 720 : 1600}
              height={portrait ? 1280 : 900}
              controls={started}
              playsInline
              preload="none"
              tabIndex={started ? 0 : -1}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              aria-label={`فيديو «${title}»، من غير كلام، والشرح مكتوب على الشاشة`}
            />
            {!started && (
              <button type="button" className="lp-play" onClick={start} aria-label={`شغّل فيديو «${title}»`}>
                <Frame id={id} portrait={portrait} near={near} />
                <span className="lp-play-dot"><Play aria-hidden="true" /></span>
              </button>
            )}
          </div>

          <ul className="lp-reel" role="list" aria-label="اختار الفيديو">
            {VIDEOS.map((v) => (
              <li key={v.id}>
                <button type="button" aria-pressed={v.id === id} onClick={() => pick(v.id)}>
                  <Frame id={v.id} portrait={v.portrait} near={near} />
                  <span>
                    <b>{v.title}</b>
                    <span>{v.who}<time>{clock(v.seconds)}</time></span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <ol className="lp-chapters" role="list" aria-label={`خطوات فيديو «${title}»`} style={{ '--count': chapters.length }}>
            {chapters.map(([at, step], i) => {
              const end = chapters[i + 1]?.[0] ?? seconds;
              const seen = Math.min(1, Math.max(0, (time - at) / (end - at)));
              return (
                <li key={step}>
                  <button type="button" onClick={() => playFrom(at)} aria-current={time >= at && time < end ? 'step' : undefined}>
                    <i aria-hidden="true"><i style={{ transform: `scaleX(${seen})` }} /></i>
                    <span>{step}</span>
                    <time>{clock(at)}</time>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Frame({ id, portrait, near }) {
  return (
    <img
      src={near ? `/videos/${id}-frame.webp` : undefined}
      width={portrait ? 540 : 960}
      height={portrait ? 960 : 540}
      decoding="async"
      alt=""
    />
  );
}
