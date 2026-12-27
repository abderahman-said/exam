import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const HEADER = 64;

/**
 * حركات الصفحة الرئيسية. الملف ده بيتحمّل بعد ما الصفحة تظهر، ومش بيتحمّل أصلاً مع تقليل الحركة.
 * القاعدة: transform و opacity بس. وأي حركة مش مربوطة بالسكرول بتشتغل CSS أو element.animate،
 * لأن المتصفح بيشغّلها على كارت الشاشة حتى لو الصفحة لسه بتتجهز.
 */
export function startStory(root) {
  const mm = gsap.matchMedia(root);
  let opened = window.scrollY >= 80; // حركة الافتتاح بتشتغل مرة واحدة بس

  mm.add({ wide: '(min-width: 1024px)', narrow: '(max-width: 1023px)' }, ({ conditions }) => {
    const stop = story(root, conditions.wide, !opened);
    opened = true;
    return stop;
  });

  // أماكن الورق محسوبة من عرض الشاشة، فلو اتغيّر بنحسبها من الأول. الطول لأ: شريط عنوان الموبايل بيغيّره وقت السكرول
  let width = window.innerWidth;
  let wait;
  const onResize = () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      gsap.matchMediaRefresh();
    }, 200);
  };
  window.addEventListener('resize', onResize);

  return () => {
    clearTimeout(wait);
    window.removeEventListener('resize', onResize);
    mm.revert();
  };
}

/** الأقسام اللي تحت المشهد. بتتنادى بعد ما تتحط في الصفحة */
export function startSections(root) {
  const stopPen = redPen(root);
  const ctx = gsap.context(tidyStack, root);

  // الأسعار بتيجي من السيرفر وبتغيّر طول الصفحة
  let height = document.body.offsetHeight;
  const settle = gsap.delayedCall(0.2, () => ScrollTrigger.refresh()).pause();
  const watcher = new ResizeObserver(() => {
    const next = document.body.offsetHeight;
    if (next === height) return;
    height = next;
    settle.restart(true);
  });
  watcher.observe(document.body);

  return () => {
    watcher.disconnect();
    settle.kill();
    stopPen();
    ctx.revert();
  };
}

function story(root, wide, withOpening) {
  const section = root.querySelector('.story');
  const lead = root.querySelector('.lead');
  const stageEl = root.querySelector('.story-stage');
  const heroText = root.querySelector('.story-hero .story-wrap');
  const k = (el) => Number(el.dataset.k);

  // كل القياسات بتتقري مرة واحدة هنا. لو كل حركة قاست لنفسها المتصفح بيعيد التخطيط عشرات المرات
  let m;
  const measure = () => {
    const screen = window.innerWidth;
    const stage = stageEl.offsetHeight;
    const paper = lead.offsetWidth;
    const paperHeight = lead.offsetHeight;
    const textEnd = heroText.offsetTop + heroText.offsetHeight + (wide ? 40 : 28);
    // الورق مفرود تحت الكلام: مقاسه بيملى المساحة اللي فاضلة، ودايماً تحت الأزرار، وآخره خارج من تحت الشاشة.
    // وعلى الموبايل بيسيب مكان لأختام الورقتين اللي جنبه
    const size = gsap.utils.clamp(0.85, wide ? 1.5 : (screen * 0.58) / paper, (stage - textEnd) / (paperHeight * 0.82));
    const w = paper * size;
    const h = paperHeight * size;
    m = {
      screen,
      stage,
      paper,
      size,
      // 0.23 و 0.5 و 0.37 من مكان .story-anchor في landing.css
      heroX: wide ? screen * 0.23 : 0,
      heroY: Math.max(textEnd + h / 2, stage - h * 0.42) - stage * (wide ? 0.5 : 0.37),
      gap: Math.max(screen * 0.175, Math.min(w * 0.46, screen * 0.5 - w * 0.49)),
    };
  };
  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);
  const stage = () => m.stage;

  gsap.set('.prop', { xPercent: -50, yPercent: -50, x: 0, y: 0 });
  gsap.set('.phone', { y: () => stage() * 1.1 });
  gsap.set(['.ans', '.verdict', '.stamp', '.phone-chat', '.chat-msg', '.chat-reply', '.viewfinder', '.scanline', '.keybar', '.key-letter'], { autoAlpha: 0 });

  let isMoving = false;
  const moving = (on) => {
    if (on !== isMoving) section.classList.toggle('story-moving', (isMoving = on));
  };

  // وحدة الوقت = شاشة سكرول واحدة. الخطوة رقم n بتكون في نص الشاشة عند الوقت n
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: section, start: `top ${HEADER}px`, end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true,
      // وقت الحركة بس كل قطعة بتبقى طبقة لوحدها، فالكارت بيحرّكها من غير إعادة رسم. ولما تقف بترجع حادة
      onUpdate: () => moving(true),
      onScrubComplete: () => moving(false) },
  });

  // 1. الورق اللي اتصحح بيخرج من الجنبين، وورقة عمر تفضل
  tl.fromTo('.pile',
      { x: (i, el) => m.heroX + k(el) * m.gap, y: (i, el) => m.heroY + k(el) ** 2 * m.paper * 0.055, rotation: (i, el) => k(el) * 5, scale: () => m.size * 0.94 },
      { x: (i, el) => m.heroX + k(el) * m.gap + Math.sign(k(el)) * m.screen * 0.95, y: () => m.heroY + m.stage * 0.3, rotation: (i, el) => k(el) * 14, duration: 0.45, ease: 'power1.in' }, 0.02)
    .fromTo('.lead', { x: () => m.heroX, y: () => m.heroY, rotation: 0, scale: () => m.size }, { x: 0, y: () => stage() * 0.03, scale: 1.08, duration: 0.7 }, 0.1)
    .set('.pile', { autoAlpha: 0 }, 0.5)
    .to('.keybar', { autoAlpha: 1, duration: 0.12 }, 0.68)
    .fromTo('.key-letter', { y: 14 }, { y: 0, autoAlpha: 1, duration: 0.08, stagger: 0.025, ease: 'power2.out' }, 0.7)
    // الطالب بيحل
    .to('.keybar', { autoAlpha: 0, y: '-=20', duration: 0.12 }, 1.12)
    .fromTo('.ans', { scale: 0.3 }, { scale: 1, autoAlpha: 1, duration: 0.09, stagger: 0.03, ease: 'back.out(2)' }, 1.1)
    // 2. الموبايل بيتحط فوق الورقة
    .to('.story-shade', { opacity: 1, duration: 0.45, ease: 'none' }, 1.3)
    .to(['.phone-back', '.phone-front'], { y: 0, duration: 0.5, ease: 'power3.out' }, 1.35)
    .to('.lead', { y: () => -stage() * 0.03, scale: 0.86, duration: 0.45 }, 1.38)
    .to('.viewfinder', { autoAlpha: 1, duration: 0.1 }, 1.8)
    // 3. القراءة والتصحيح والختم
    .set('.scanline', { autoAlpha: 1 }, 2.1)
    .fromTo('.scanline', { yPercent: -100 }, { yPercent: 0, duration: 0.5, ease: 'none' }, 2.1)
    .fromTo('.verdict', { scale: 0.5 }, { scale: 1, autoAlpha: 1, duration: 0.08, stagger: 0.045, ease: 'back.out(2)' }, 2.2)
    .to('.scanline', { autoAlpha: 0, duration: 0.05 }, 2.62)
    .fromTo('.stamp', { scale: 2.4, rotation: 8 }, { scale: 1, rotation: -10, autoAlpha: 1, duration: 0.14, ease: 'power4.in' }, 2.66)
    // 4. نفس النتيجة بتوصل لولي الأمر
    .to('.viewfinder, .shutter', { autoAlpha: 0, duration: 0.1 }, 3.15)
    .set('.phone-chat', { y: 0 }, 3.15)
    .to('.phone-chat', { autoAlpha: 1, duration: 0.2, ease: 'none' }, 3.2)
    .to('.story-shade', { opacity: 0, duration: 0.4, ease: 'none' }, 3.2)
    .to('.lead', { scale: 0.22, y: () => -stage() * 0.06, rotation: -4, duration: 0.32 }, 3.22)
    .to('.lead', { autoAlpha: 0, duration: 0.08 }, 3.48)
    .fromTo('.chat-msg', { scale: 0.6 }, { scale: 1, autoAlpha: 1, duration: 0.18, ease: 'back.out(1.6)' }, 3.46)
    .fromTo('.chat-reply', { scale: 0.6 }, { scale: 1, autoAlpha: 1, duration: 0.14, ease: 'back.out(1.6)' }, 3.72)
    .to({}, { duration: 0.01 }, 3.99);

  section.dataset.motion = 'on';
  const stopOpening = withOpening ? opening(section, m) : null;

  // على الموبايل الكلام بيعدّي فوق المشهد، فبيختفي قبل ما يغطيه
  if (!wide) {
    gsap.utils.toArray('.caption').forEach((el, i) => {
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'none' }, i + 0.7);
      if (i < 3) tl.to(el, { autoAlpha: 0, duration: 0.14, ease: 'none' }, i + 1.06);
    });
    tl.to('.story-hero .story-wrap', { autoAlpha: 0, duration: 0.2, ease: 'none' }, 0.18);
  }

  return () => {
    ScrollTrigger.removeEventListener('refreshInit', measure);
    section.classList.remove('story-moving');
    stopOpening?.();
  };
}

// أول ما الصفحة تفتح: الورق بيتفرد، وبعدها يتصحح ورقة ورقة من اليمين للشمال
function opening(section, { screen, stage }) {
  const running = [];
  const play = (el, from, options) => running.push(el.animate([from, {}], { fill: 'backwards', ...options }));

  section.querySelectorAll('.deal').forEach((el) => {
    const k = Number(el.parentElement.dataset.k || 0);
    play(el, { transform: `translate(${-k * screen * 0.14}px, ${stage * 0.75}px) rotate(${-k * 5}deg)` }, { duration: 850, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  });
  [...section.querySelectorAll('.pile')].sort((a, b) => b.dataset.k - a.dataset.k).forEach((el, i) => {
    const delay = 700 + i * 130;
    play(el.querySelector('.graded'), { opacity: 0 }, { duration: 200, delay });
    play(el.querySelector('.fan-stamp'), { opacity: 0, scale: 2.2 }, { duration: 220, delay: delay + 60, easing: 'cubic-bezier(0.7, 0, 0.84, 0)' });
  });
  return () => running.forEach((a) => a.cancel());
}

// القلم الأحمر: الحركة نفسها في landing.css، وهنا بس بنقول إمتى
function redPen(root) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.remove('unseen');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -22% 0px' });
  const rows = [...root.querySelectorAll('.chapter')].filter((row) => row.getBoundingClientRect().top > window.innerHeight * 0.78);
  rows.forEach((row) => {
    row.classList.add('unseen');
    io.observe(row);
  });
  return () => {
    io.disconnect();
    rows.forEach((row) => row.classList.remove('unseen'));
  };
}

// آخر الصفحة: نفس الورق، بس مرصوص
function tidyStack() {
  gsap.from('.tidy .plain-paper', {
    x: (i) => (i % 2 ? 1 : -1) * (60 + i * 26),
    y: (i) => 90 - i * 24,
    rotation: (i) => (i % 2 ? 1 : -1) * (14 + i * 7),
    ease: 'none',
    scrollTrigger: { trigger: '.tidy', start: 'top bottom', end: 'max', scrub: 0.6 },
  });
}
