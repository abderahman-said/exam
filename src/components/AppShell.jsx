import React, { useLayoutEffect, useRef, useState } from 'react';
import { CirclePlay, KeyRound, LogOut } from 'lucide-react';
import ChangePasswordModal from './ChangePassword';
import Logo from './Logo';

/**
 * هيكل لوحات التحكم الموحّد (المعلم، الطالب، الأدمن)
 * - شاشات كبيرة: قائمة جانبية كحلية ثابتة على اليمين
 * - موبايل: شريط علوي كحلي + شريط تنقل سفلي فيه الإجراء الأساسي في النص
 *
 * nav   : [{ id, label, shortLabel?, icon, count?, active, onClick, dot?, sideOnly? }]  sideOnly: مش في شريط الموبايل
 * primaryAction : { label, shortLabel?, icon, onClick }
 * hero : رأس الصفحة، على الموبايل جوه الشريط الكحلي وفوق التنبيهات
 * view : اسم الصفحة المفتوحة. لما يتغيّر المحتوى بيظهر بهدوء بدل ما ينط
 * onGuide : بيفتح فيديو الشرح. تحت القائمة الجانبية، وأيقونة في شريط الموبايل
 * weakPassword : داخل بكلمة مرور سهلة، فبيظهر تنبيه لحد ما يغيّرها
 */
export default function AppShell({
  nav = [],
  primaryAction = null,
  user = null,
  context = null,
  badge = null,
  onGuide,
  weakPassword = false,
  onPasswordChanged,
  onLogout,
  onBrandClick,
  hero = null,
  view,
  children,
  contentClassName = '',
}) {
  const [changingPassword, setChangingPassword] = useState(false);
  const tokenKey = { طالب: 'student_token', إدارة: 'admin_token' }[badge] || 'teacher_token';
  const passwordButton = (
    <button type="button" onClick={() => setChangingPassword(true)} className="btn-icon" aria-label="غيّر كلمة المرور" title="غيّر كلمة المرور">
      <KeyRound className="w-[18px] h-[18px]" />
    </button>
  );
  const tabItems = nav.filter((item) => !item.sideOnly).slice(0, 4);
  const hasTabBar = tabItems.length > 1 || (primaryAction && tabItems.length > 0);
  const half = Math.ceil(tabItems.length / 2);

  const sheetRef = useRef(null);
  const contentRef = useRef(null);
  const heroRef = useRef(null);
  const shownView = useRef(view);
  const sheetTop = useRef(null); // مكان الورقة قبل الضغطة، علشان تتحرك منه

  useLayoutEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    const from = sheetTop.current;
    sheetTop.current = null;
    const sheet = sheetRef.current;
    sheet.parentElement.dataset.moved = '';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const appear = [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }];
    contentRef.current.animate(appear, { duration: 220, easing: 'ease-out' });
    heroRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });

    // الموبايل: الورقة بتطلع أو تنزل لمكانها الجديد تحت الشريط الكحلي
    if (from === null || window.matchMedia('(min-width: 1024px)').matches) return;
    const headerBottom = sheet.parentElement.previousElementSibling.getBoundingClientRect().bottom;
    const distance = Math.max(from, headerBottom) - Math.max(sheet.getBoundingClientRect().top, headerBottom);
    if (Math.abs(distance) < 8) return;
    sheet.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  }, [view]);

  return (
    <div className="min-h-screen bg-paper text-ink" onClickCapture={() => { sheetTop.current = sheetRef.current.getBoundingClientRect().top; }}>
      {changingPassword && <ChangePasswordModal tokenKey={tokenKey} onClose={() => setChangingPassword(false)} onChanged={onPasswordChanged} />}

      {/* ================= القائمة الجانبية (lg+) ================= */}
      <aside className="shell-side on-ink hidden lg:flex fixed inset-y-0 right-0 z-40 w-60 flex-col bg-ink text-white">
        <div className="h-16 px-5 flex items-center justify-between gap-2">
          <button type="button" onClick={onBrandClick} className="rounded-lg" aria-label="الرئيسية">
            <Logo size="sm" variant="dark" asLink={false} />
          </button>
          {badge && <span className="text-xs text-ink-300">{badge}</span>}
        </div>

        {primaryAction && (
          <div className="px-4 pt-3">
            <button onClick={primaryAction.onClick} className="btn-primary w-full">
              {primaryAction.icon && <primaryAction.icon className="w-[18px] h-[18px]" />}
              {primaryAction.label}
            </button>
          </div>
        )}

        <nav className="px-3 pt-5 flex-1 overflow-y-auto" aria-label="التنقل الرئيسي">
          <ul className="shell-nav space-y-0.5" style={{ '--at': nav.findIndex((item) => item.active) }}>
            {nav.map((item) => <li key={item.id}><SideItem item={item} /></li>)}
          </ul>
        </nav>

        {onGuide && (
          <div className="px-3 pb-3">
            <button type="button" onClick={onGuide} className="w-full h-11 px-4 rounded-full flex items-center gap-3 text-sm text-ink-200 hover:text-white hover:bg-white/5 transition-colors">
              <CirclePlay className="w-[18px] h-[18px] shrink-0 text-ink-300" />
              فيديو الشرح
            </button>
          </div>
        )}

        {user && (
          <div className="px-4 py-3 border-t border-white/10 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-ink-300 truncate">{context?.value || user.subtitle}</p>
            </div>
            {passwordButton}
            {onLogout && (
              <button onClick={onLogout} className="btn-icon -ml-2" aria-label="تسجيل الخروج" title="تسجيل الخروج">
                <LogOut className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        )}
      </aside>

      {/* ================= الشريط العلوي (< lg) ================= */}
      <header className="on-ink lg:hidden sticky top-0 z-40 bg-ink text-white pt-[env(safe-area-inset-top)]">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
          <button type="button" onClick={onBrandClick} className="h-10 rounded-lg inline-flex items-center" aria-label="الرئيسية">
            <Logo size="sm" variant="dark" asLink={false} />
          </button>
          <div className="flex items-center gap-1 min-w-0">
            {user && <span className="text-xs text-ink-200 truncate max-w-[160px]">{context?.value || user.name}</span>}
            {onGuide && (
              <button type="button" onClick={onGuide} className="btn-icon" aria-label="فيديو الشرح" title="فيديو الشرح">
                <CirclePlay className="w-[18px] h-[18px]" />
              </button>
            )}
            {passwordButton}
            {onLogout && (
              <button onClick={onLogout} className="btn-icon -ml-2" aria-label="تسجيل الخروج" title="تسجيل الخروج">
                <LogOut className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ================= المحتوى ================= */}
      <main className={`shell-main lg:mr-60 animate-fade-in ${contentClassName}`}>
        {hero && <div className="bg-ink lg:bg-transparent text-white lg:text-ink px-4 sm:px-6 lg:px-10 pt-3 pb-5 lg:pt-10 lg:pb-0"><div ref={heroRef} className="mx-auto max-w-6xl">{hero}</div></div>}
        <div ref={sheetRef} className={`shell-body px-4 sm:px-6 lg:px-10 py-5 sm:py-8 ${hasTabBar ? 'pb-28 lg:pb-12' : ''}`}>
        <div ref={contentRef} className="mx-auto max-w-6xl">
          {weakPassword && (
            <div className="note note-warn mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
              <p className="flex-1">كلمة المرور بتاعتك سهلة وأي حد يخمّنها. غيّرها علشان تحمي درجات طلابك.</p>
              <button type="button" onClick={() => setChangingPassword(true)} className="btn-ink btn-sm self-start sm:self-auto shrink-0">غيّر كلمة المرور</button>
            </div>
          )}
          {children}
        </div>
        </div>
      </main>

      {/* ================= التنقل السفلي (< lg) ================= */}
      {hasTabBar && (
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white shadow-bar pb-[env(safe-area-inset-bottom)]"
          aria-label="التنقل الرئيسي"
        >
          <ul className="flex items-stretch h-16 px-1">
            {tabItems.slice(0, half).map((item) => <TabItem key={item.id} item={item} />)}
            {primaryAction && (
              <li className="w-[72px] shrink-0 flex items-center justify-center">
                <button
                  onClick={primaryAction.onClick}
                  className="w-12 h-12 rounded-full bg-brand text-white flex items-center justify-center active:scale-95 transition-transform"
                  aria-label={primaryAction.label}
                >
                  {primaryAction.icon && <primaryAction.icon className="w-6 h-6" />}
                </button>
              </li>
            )}
            {tabItems.slice(half).map((item) => <TabItem key={item.id} item={item} />)}
          </ul>
        </nav>
      )}
    </div>
  );
}

function SideItem({ item }) {
  return (
    <button
      onClick={item.onClick}
      aria-current={item.active ? 'page' : undefined}
      className={`w-full h-11 px-3 rounded-lg flex items-center gap-3 text-sm transition-colors ${
        item.active ? 'bg-white/10 text-white font-semibold' : 'text-ink-200 hover:text-white hover:bg-white/5'
      }`}
    >
      <item.icon className={`w-[18px] h-[18px] shrink-0 ${item.active ? 'text-brand-300' : 'text-ink-300'}`} />
      <span className="flex-1 text-right truncate">{item.label}</span>
      {item.dot && <span className="w-2 h-2 rounded-full bg-brand-300" aria-hidden="true" />}
      {typeof item.count === 'number' && <span className="text-xs tabular text-ink-300">{item.count}</span>}
    </button>
  );
}

function TabItem({ item }) {
  return (
    <li className="flex-1 min-w-0">
      <button
        onClick={item.onClick}
        aria-current={item.active ? 'page' : undefined}
        className={`shell-tab relative w-full h-full flex flex-col items-center justify-center gap-1 text-xs transition-colors ${
          item.active ? 'text-brand font-semibold' : 'text-ink-500'
        }`}
      >
        <item.icon className="w-5 h-5" strokeWidth={item.active ? 2.4 : 2} />
        {item.dot && <span className="absolute top-2 right-1/2 mr-2 w-2 h-2 rounded-full bg-pen" aria-hidden="true" />}
        <span className="truncate max-w-full px-0.5">{item.shortLabel || item.label}</span>
      </button>
    </li>
  );
}

/* رأس الصفحة: العنوان والإجراءات في سطر، والأرقام تحتهم في شريط واحد */
export function PageHeader({ title, description, actions, meta, stats, children }) {
  return (
    <header className="mb-6 sm:mb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          {meta && <div className="mb-2 flex flex-wrap items-center gap-2">{meta}</div>}
          <h1 className="font-bold text-xl sm:text-2xl text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-ink-600 max-w-2xl">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
      </div>
      {children}
      {stats && <div className="mt-5 sm:mt-6"><StatStrip items={stats} /></div>}
    </header>
  );
}

/* شريط أرقام واحد مقسوم بخطوط، زي سطر في كشف الدرجات. value = null: الرقم لسه بيتحمّل */
export function StatStrip({ items }) {
  return (
    <dl className="sheet grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
      {items.map((s, i) => (
        <div
          key={s.label}
          className={`px-4 py-3 sm:px-5 sm:py-4 min-w-0 border-rule ${i % 2 ? 'border-r' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i ? 'lg:border-r' : ''}`}
        >
          <dt className="text-xs text-ink-500 truncate">{s.label}</dt>
          <dd className="mt-0.5 flex items-baseline gap-1.5 min-w-0">
            {s.value === null
              ? <span className="skeleton inline-block h-5 w-10 my-1" aria-hidden="true" />
              : <span className={`font-bold text-lg sm:text-xl tabular truncate ${s.tone || 'text-ink'}`}>{s.value}</span>}
            {s.unit && <span className="text-xs shrink-0 text-ink-500">{s.unit}</span>}
          </dd>
          {s.hint && <p className="hidden sm:block text-xs truncate text-ink-500">{s.value === null ? '\u00a0' : s.hint}</p>}
        </div>
      ))}
    </dl>
  );
}
