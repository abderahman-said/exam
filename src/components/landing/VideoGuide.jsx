import React from 'react';
import GuideVideo from '../GuideVideo';

export default function VideoGuide() {
  return (
    <section id="video" className="lp-video" aria-labelledby="video-title">
      <div className="lp-wrap">
        <h2 id="video-title" className="lp-h2">شوف كنترول وهو شغال</h2>
        <p className="lp-lead">إزاي تبدأ وتعمل أول امتحان، وتصحّح ورق الفصل من صوره، وتسأل المساعد عن النتايج.</p>
        <GuideVideo />
      </div>
    </section>
  );
}
