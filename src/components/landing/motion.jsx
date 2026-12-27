import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

// الملف ده بيتحمّل بعد ما الصفحة تظهر. كل component هنا مش بيرسم حاجة، بيحرّك القسم اللي في scope بس،
// و useGSAP بينضّف كل اللي اتعمل جواه لما القسم يتشال.
// لازم يتحط بعد القسم مش جواه: ref القسم بيبقى جاهز بعد ولاده
gsap.registerPlugin(ScrollTrigger, useGSAP);

export const refresh = () => ScrollTrigger.refresh();

const MOVES = '(prefers-reduced-motion: no-preference)';
const PINNED = '(min-width: 1000px) and (min-height: 600px)';
const PHONE = '(max-width: 639px)';

/** build(one, all, { pinned, phone }) بتشتغل من أول وجديد لو المقاس عدّى حد التثبيت */
function useMotion(scope, build) {
  useGSAP(() => {
    const all = gsap.utils.selector(scope);
    const pick = (name) => all(`[data-a="${name}"]`);
    gsap.matchMedia().add({ moves: MOVES, pinned: PINNED, phone: PHONE }, ({ conditions }) => (
      conditions.moves ? build((name) => pick(name)[0], pick, conditions) : undefined
    ));
  }, { scope });
}

export function JourneyMotion({ scope, play, onStep }) {
  useMotion(scope, (one, all, { pinned, phone }) => {
    const grade = one('grade');
    const count = { value: 0 };
    const show = () => { grade.textContent = Math.round(count.value); };

    const scan = (tl, at) => tl
      .fromTo(one('scan'), { opacity: 0 }, { opacity: 1, duration: 0.01 }, at)
      .fromTo(one('frame'), { scale: 1.22, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2)' }, at + 0.05)
      .set(one('beam'), { opacity: 1 }, at + 0.4)
      .fromTo(one('beam'), { y: 0 }, { y: 190, duration: 0.8, ease: 'none' }, at + 0.4)
      .set(one('beam'), { opacity: 0 }, at + 1.21);

    const score = (tl, at) => tl
      .fromTo(all('mark'), { scale: 0 }, { scale: 1, duration: 0.25, stagger: 0.05, ease: 'back.out(2)' }, at)
      .fromTo(count, { value: 0 }, { value: 17, duration: 1.1, ease: 'none', onUpdate: show }, at)
      .fromTo(one('sum'), { opacity: 0 }, { opacity: 1, duration: 0.3 }, at + 1.1)
      .fromTo(one('ring'), { strokeDasharray: 1, strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: 0.6 }, at + 1.2);

    const report = (tl, at) => tl
      .fromTo(all('msg'), { scale: 0.6, y: 24, opacity: 0, transformOrigin: '100% 100%' }, { scale: 1, y: 0, opacity: 1, duration: 0.45, stagger: 0.6, ease: 'back.out(1.6)' }, at);

    if (pinned) journeyPinned(one, { scan, score, report });
    else if (phone) play.current = journeyPhone(one, { scan, score, report }, onStep);
    else {
      // المشاهد تحت بعض، فكل مشهد بيشتغل مرة واحدة لما يظهر هو
      const when = (name) => gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: one(name), start: 'top 65%' } });
      scan(when('phone'), 0.2);
      score(when('score'), 0.2);
      report(when('chat'), 0.2);
    }
    show();

    return () => {
      play.current = null;
      grade.textContent = '17';
    };
  });
  return null;
}

/** مكان الورقة الطايرة فوق عنصر، بالنسبة للمشهد. بيتحسب تاني مع كل تغيير مقاس */
function placeOver(one) {
  const stage = one('stage');
  const ghost = one('ghost');
  return (name, axis) => () => {
    const el = one(name).getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    return axis === 'x'
      ? el.left - box.left + (el.width - ghost.offsetWidth) / 2
      : el.top - box.top + (el.height - ghost.offsetHeight) / 2;
  };
}

/** الموبايل: المشاهد في مكان واحد. بتشتغل ورا بعض مرة، ولو دست على خطوة بتقف عندها */
function journeyPhone(one, { scan, score, report }, onStep) {
  const ghost = one('ghost');
  const over = placeOver(one);
  const scenes = [0, 1, 2, 3].map(() => gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } }));
  let auto = true;

  scenes[0].to({}, { duration: 1.6 });
  scenes[1].set(ghost, { x: over('scan', 'x'), y: over('scan', 'y'), opacity: 1 }, 0)
    .fromTo(ghost, { scale: 1.6, rotation: -8 }, { scale: 1, rotation: 0, duration: 0.7 }, 0)
    .set(ghost, { opacity: 0 }, 0.72);
  scan(scenes[1], 0.7).to({}, { duration: 0.3 });
  score(scenes[2], 0.2).to({}, { duration: 0.7 });
  report(scenes[3], 0.2);

  const run = (i) => {
    scenes.forEach((s, k) => { if (k !== i) s.pause(); });
    if (i !== 1) gsap.set(ghost, { opacity: 0 });
    onStep(i);
    scenes[i].invalidate().restart();
  };
  scenes.forEach((s, i) => s.eventCallback('onComplete', () => { if (auto && i < 3) run(i + 1); }));
  ScrollTrigger.create({ trigger: one('phone'), start: 'center 92%', onEnter: () => { if (auto) run(0); } });

  return (i) => {
    auto = false;
    run(i);
  };
}

function journeyPinned(one, { scan, score, report }) {
  const stage = one('stage');
  const ghost = one('ghost');
  const over = placeOver(one);

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: stage, start: 'center center', end: '+=2000', pin: true, scrub: 0.6, invalidateOnRefresh: true },
  });
  tl.set(ghost, { opacity: 1 }, 0.01)
    .fromTo(ghost, { x: over('sheet', 'x'), y: over('sheet', 'y'), scale: 1.4 }, { x: over('scan', 'x'), y: over('scan', 'y'), scale: 1, duration: 1.2 }, 0.01)
    .fromTo(ghost, { rotation: 0 }, { rotation: -12, duration: 0.6, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.01)
    .set(ghost, { opacity: 0 }, 1.21);
  scan(tl, 1.2);
  score(tl, 2.4);
  report(tl, 4.2);
  tl.to({}, { duration: 0.5 });
}

/** بتبدأ فوق أول واحدة، وكل واحدة تروح مكانها */
const stackedOn = (items) => ({
  x: (i, el) => items[0].offsetLeft - el.offsetLeft,
  y: (i, el) => items[0].offsetTop - el.offsetTop,
});

export function FeaturesMotion({ scope }) {
  useMotion(scope, (one, all) => {
    const forms = all('form');
    gsap.from(forms, {
      ...stackedOn(forms),
      rotation: (i) => i * 4,
      ease: 'power2.out',
      scrollTrigger: { trigger: forms[0], start: 'top 85%', end: 'top 40%', scrub: 0.5, invalidateOnRefresh: true },
    });
    gsap.from(all('line'), {
      scale: 0.7, opacity: 0, transformOrigin: '100% 0%', duration: 0.45, stagger: 0.7, ease: 'back.out(1.6)',
      scrollTrigger: { trigger: one('tutor'), start: 'top 78%' },
    });
    gsap.from(all('bar'), {
      scaleX: 0, transformOrigin: '100% 50%', duration: 0.9, stagger: 0.1, ease: 'power3.out',
      scrollTrigger: { trigger: one('bars'), start: 'top 80%' },
    });
  });
  return null;
}

export function PricingMotion({ scope }) {
  useMotion(scope, (one, all) => {
    const plans = all('plan');
    if (plans.length < 2) return;
    gsap.from(plans, {
      ...stackedOn(plans),
      duration: 0.8, stagger: 0.08, ease: 'power3.out', clearProps: 'transform',
      scrollTrigger: { trigger: one('plans'), start: 'top 78%' },
    });
  });
  return null;
}
