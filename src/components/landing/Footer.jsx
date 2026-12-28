import React from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { PAGES } from '../../seo/pages';
import SupportLink from '../SupportLink';

const GUIDES = PAGES.filter((p) => p.path !== '/' && p.path !== '/privacy');

export default function Footer() {
  return (
    <footer className="lp-footer">
      <h2>خلّص ورق الأسبوع ده</h2>
      <Link to="/teacher/login?register" className="lp-btn lp-btn-white">ابدأ مجاناً</Link>
      <nav className="lp-footer-guides" aria-label="اعرف أكتر">
        {GUIDES.map((p) => <Link key={p.path} to={p.path}>{p.name}</Link>)}
      </nav>
      <div className="lp-footer-end">
        <span suppressHydrationWarning>© {new Date().getFullYear()} كنترول، منصة امتحانات السناتر المصرية</span>
        <nav aria-label="التواصل والحسابات">
          <SupportLink>كلّمنا على واتساب</SupportLink>
          <Link to="/privacy">الخصوصية</Link>
          <Link to="/teacher/login">لوحة المعلم</Link>
          <Link to="/student/login">حساب الطالب</Link>
          <Link to="/owner-portal" aria-label="لوحة الإدارة" title="لوحة الإدارة"><Lock className="w-4 h-4" aria-hidden="true" /></Link>
        </nav>
      </div>
    </footer>
  );
}
