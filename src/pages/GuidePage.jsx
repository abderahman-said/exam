import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/landing/Header';
import Footer from '../components/landing/Footer';
import Faq from '../components/landing/Faq';
import { GUIDES } from '../components/landing/guides';
import { pageAt, updatedLabel } from '../seo/pages';
import { usePageTitle } from '../seo/usePageTitle';
import '../components/landing/landing.css';

/** صفحة شرح مفتوحة لجوجل. الكلام في components/landing/guides.jsx والعنوان في seo/pages.js */
export default function GuidePage({ path }) {
  const { h1, lead, cta, tool: Tool, body, faq } = GUIDES[path];
  usePageTitle(path);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [path]);

  return (
    <div dir="rtl" className="lp">
      <Header />
      <main>
        <section className="lp-sky lp-guide-head">
          <div className="lp-wrap">
            <h1>{h1}</h1>
            <p>{lead}</p>
            {cta && !Tool && <Link to="/teacher/login?register" className="lp-btn lp-btn-blue">{cta}</Link>}
          </div>
        </section>
        {Tool && <Tool />}
        <article className="lp-guide">
          {body}
          <p className="lp-updated">آخر تحديث: <time dateTime={pageAt(path).updated}>{updatedLabel(pageAt(path))}</time></p>
          {cta && <Link to="/teacher/login?register" className="lp-btn lp-btn-blue">{cta}</Link>}
        </article>
        {faq && <Faq key={path} title="أسئلة بتتكرر" items={faq} />}
      </main>
      <Footer />
    </div>
  );
}
