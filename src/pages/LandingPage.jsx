import React, { useEffect, useRef, useState } from 'react';
import Header from '../components/landing/Header';
import Hero from '../components/landing/Hero';
import PaperJourney from '../components/landing/PaperJourney';
import VideoGuide from '../components/landing/VideoGuide';
import Features from '../components/landing/Features';
import Pricing from '../components/landing/Pricing';
import Faq from '../components/landing/Faq';
import Footer from '../components/landing/Footer';
import { usePageTitle } from '../seo/usePageTitle';
import '../components/landing/landing.css';

// GSAP بيتحمّل لوحده بعد ما الصفحة تظهر، فلو اتأخر أو فشل المحتوى كله ظاهر في شكله النهائي.
// ولو اتحمّل قبل كده (رجوع من صفحة تانية) بيبقى جاهز من أول رسمة
let loadedMotion = null;
const loadMotion = () => import('../components/landing/motion').then((m) => { loadedMotion = m; return m; });

const fontReady = () => Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 1em "Readex Pro"`, 'أب12')));

export default function LandingPage() {
  const [motion, setMotion] = useState(loadedMotion);
  const moved = useRef(false);
  usePageTitle('/');

  useEffect(() => {
    let left = false;
    if (!loadedMotion) loadMotion().then((m) => { if (!left) setMotion(m); }).catch(() => {});
    const onMove = () => { moved.current = true; };
    const events = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    events.forEach((e) => window.addEventListener(e, onMove, { passive: true, once: true }));
    return () => {
      left = true;
      events.forEach((e) => window.removeEventListener(e, onMove));
    };
  }, []);

  // الرابط اللي فيه #قسم: بننزل عليه أول ما الصفحة تظهر، وتاني بعد ما المشهد المتثبت ياخد مساحته
  useEffect(() => {
    let left = false;
    const toHash = () => {
      const id = window.location.hash.slice(1);
      if (id && !moved.current) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    };
    const settle = () => {
      if (left) return;
      motion?.refresh();
      toHash();
    };
    settle();
    fontReady().then(settle).catch(() => {});
    return () => { left = true; };
  }, [motion]);

  return (
    <div dir="rtl" className="lp">
      <Header />
      <main>
        <Hero />
        <PaperJourney motion={motion} />
        <VideoGuide />
        <Features motion={motion} />
        <Pricing motion={motion} />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}
