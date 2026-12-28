import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Header from '../components/landing/Header';
import Footer from '../components/landing/Footer';
import Faq from '../components/landing/Faq';
import { GUIDES } from '../components/landing/guides';
import { pageAt, updatedLabel } from '../seo/pages';
import { usePageTitle } from '../seo/usePageTitle';
import '../components/landing/landing.css';

/** صفحة شرح مفتوحة لجوجل. الكلام وترتيب الأقسام في components/landing/guides.jsx والعنوان في seo/pages.js */
export default function GuidePage({ path }) {
  const { h1, lead, cta, art: Art, under: Under, toc, sections, faq } = GUIDES[path];
  const page = pageAt(path);
  usePageTitle(path);
  const { hash, key } = useLocation();
  // رابط لنفس الصفحة بيرجّع لأولها، ورابط لقسم جواها بيسيب المتصفح يروحله
  useEffect(() => { if (!hash) window.scrollTo({ top: 0, behavior: 'instant' }); }, [path, key, hash]);

  return (
    <div dir="rtl" className="lp">
      <Header />
      <main>
        <section className="lp-sky lp-guide-head">
          <div className="lp-wrap" data-art={Art ? true : undefined}>
            <div>
              <h1>{h1}</h1>
              <p>{lead}</p>
              {cta && <Link to="/teacher/login?register" className="lp-btn lp-btn-blue">{cta}</Link>}
              <p className="lp-soft">آخر تحديث: <time dateTime={page.updated}>{updatedLabel(page)}</time></p>
            </div>
            {Art && <Art />}
          </div>
          {Under && <div className="lp-wrap lp-guide-under"><Under /></div>}
        </section>
        <div className="lp-wrap lp-guide" data-toc={toc}>
          {toc && (
            <nav className="lp-toc" aria-labelledby="toc-title">
              <h2 id="toc-title">في الصفحة دي</h2>
              <ol role="list">{sections.map((s, i) => <li key={s.title}><a href={`#part-${i + 1}`}>{s.title}</a></li>)}</ol>
            </nav>
          )}
          <article>
            {sections.map((s, i) => <Part key={s.title || i} id={`part-${i + 1}`} {...s} />)}
          </article>
        </div>
        {faq && <Faq key={path} title="أسئلة بتتكرر" items={faq} />}
      </main>
      <Footer />
    </div>
  );
}

function Part({ id, title, intro, wide, art: Art, body }) {
  return (
    <section id={id} className="lp-part" data-wide={wide || !title || undefined} data-doubt={Art ? true : undefined}>
      {title && <div className="lp-part-title"><h2>{title}</h2>{intro && <p>{intro}</p>}</div>}
      <div className="lp-part-body">{body}</div>
      {Art && <Art />}
    </section>
  );
}
