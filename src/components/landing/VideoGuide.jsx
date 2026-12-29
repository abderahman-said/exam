import React from 'react';
import GuideVideo, { GUIDE_LENGTH } from '../GuideVideo';

export default function VideoGuide() {
  return (
    <section id="video" className="lp-video" aria-labelledby="video-title">
      <div className="lp-wrap">
        <h2 id="video-title" className="lp-h2">شوف كنترول في {GUIDE_LENGTH}</h2>
        <p className="lp-lead">إزاي تشترك، وتضيف طلابك، وتعمل أول امتحان. كل خطوة متسجلة من المنصة نفسها.</p>
        <GuideVideo />
      </div>
    </section>
  );
}
