import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, MessageCircle } from 'lucide-react';
import { pageAt } from '../../seo/pages';
import SupportLink from '../SupportLink';
import Brand from './Brand';

// أسماء الصفحات من seo/pages.js. أي صفحة جديدة هناك لازم تتحط هنا في مجموعتها
const GROUPS = [
  ['كنترول بيعمل إيه', ['/online-exams', '/bubble-sheet', '/essay-grading', '/bubble-sheet-template']],
  ['قبل ما تشترك', ['/about', '/compare', '/privacy']],
];

export default function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-start">
          <div>
            <h2>خلّص ورق الأسبوع ده</h2>
            <p>اعمل حسابك دلوقتي، ومن غير ما تدفع حاجة.</p>
          </div>
          <Link to="/teacher/login?register" className="lp-btn lp-btn-white">ابدأ مجاناً</Link>
        </div>

        <div className="lp-foot">
          <div className="lp-foot-brand">
            <Brand />
            <p>منصة مصرية للمدرسين والسناتر: الأسئلة من صورة الورقة، والتصحيح أوتوماتيك، والنتيجة لولي الأمر.</p>
            <SupportLink className="lp-foot-support"><MessageCircle aria-hidden="true" />كلّمنا على واتساب</SupportLink>
          </div>
          {GROUPS.map(([title, paths]) => (
            <Group key={title} title={title}>
              {title === 'قبل ما تشترك' && <li><a href="/#pricing">الباقات والأسعار</a></li>}
              {paths.map((path) => <li key={path}><Link to={path}>{pageAt(path).name}</Link></li>)}
            </Group>
          ))}
          <Group title="حسابك">
            <li><Link to="/teacher/login">دخول المعلم</Link></li>
            <li><Link to="/student/login">دخول الطالب</Link></li>
          </Group>
        </div>

        <div className="lp-foot-end">
          <span suppressHydrationWarning>© {new Date().getFullYear()} كنترول</span>
          <Link to="/owner-portal" aria-label="لوحة الإدارة" title="لوحة الإدارة"><Lock className="w-4 h-4" aria-hidden="true" /></Link>
        </div>
      </div>
    </footer>
  );
}

function Group({ title, children }) {
  return (
    <nav aria-label={title}>
      <h3>{title}</h3>
      <ul>{children}</ul>
    </nav>
  );
}
