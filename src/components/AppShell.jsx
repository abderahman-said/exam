import React from 'react';
import { LogOut } from 'lucide-react';
import Logo from './Logo';

/**
 * هيكل لوحات التحكم الموحّد (المعلم • الأدمن) — تصميم «تطبيق موبايل أولاً»
 * - موبايل: شريط علوي كحلي يندمج مع رأس الصفحة المنحني + شريط تنقل سفلي بزر «+» مركزي
 * - شاشات كبيرة: شريط جانبي أبيض ثابت على اليمين، ورأس الصفحة لوح كحلي في أعلى المحتوى
 *
 * nav   : [{ id, label, shortLabel?, icon, count?, active, onClick, dot? }]
 * tools : [{ id, label, shortLabel?, icon, onClick }]  أدوات إضافية
 * primaryAction : { label, shortLabel?, icon, onClick } يظهر كزر عائم في منتصف الشريط السفلي
 */
export default function AppShell({
  nav = [],
  tools = [],
  primaryAction = null,
  user = null,
  context = null,
  badge = null,
  onLogout,
  onBrandClick,
  children,
  contentClassName = '',
}) {
  const initial = initialOf(user?.name);
  const tabItems = [...nav, ...tools].slice(0, 4);
  const hasTabBar = tabItems.length > 1 || (primaryAction && tabItems.length > 0);
  const half = Math.ceil(tabItems.length / 2);

  return (
    <div className="min-h-screen bg-paper text-ink">

      {/* ================= الشريط الجانبي (lg+) ================= */}
      <aside className="hidden lg:flex fixed inset-y-0 right-0 z-40 w-[264px] flex-col bg-white border-l border-rule">
        <div className="h-[72px] px-5 flex items-center justify-between gap-2">
          <button type="button" onClick={onBrandClick} className="rounded-lg" aria-label="الرئيسية">
            <Logo size="sm" asLink={false} />
          </button>
          {badge && <span className="chip-ink">{badge}</span>}
        </div>

        {context && (
          <div className="mx-4 mb-1 px-4 py-3 rounded-2xl bg-paper">
            <p className="text-xs text-ink-500">{context.label}</p>
            <p className="font-display font-semibold text-[15px] truncate mt-0.5">{context.value}</p>
          </div>
        )}

        {primaryAction && (
          <div className="px-4 pt-4">
            <button onClick={primaryAction.onClick} className="btn-primary btn-lg w-full rounded-2xl shadow-fab">
              {primaryAction.icon && <primaryAction.icon className="w-5 h-5" />}
              {primaryAction.label}
            </button>
          </div>
        )}

        <nav className="px-3 pt-6 flex-1 overflow-y-auto" aria-label="التنقل الرئيسي">
          <ul className="space-y-1">
            {nav.map((item) => (
              <li key={item.id}>
                <SideItem item={item} />
              </li>
            ))}
          </ul>

          {tools.length > 0 && (
            <>
              <p className="px-3 mt-8 mb-2 text-xs font-semibold text-ink-500">أدوات</p>
              <ul className="space-y-1">
                {tools.map((t) => (
                  <li key={t.id}>
                    <SideItem item={t} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>

        {user && (
          <div className="p-3 m-3 rounded-2xl bg-paper">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-ink text-white flex items-center justify-center font-display font-semibold shrink-0">
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{user.name}</p>
                {user.subtitle && <p className="text-xs text-ink-500 truncate">{user.subtitle}</p>}
              </div>
              {onLogout && (
                <button onClick={onLogout} className="btn-icon" aria-label="تسجيل الخروج" title="تسجيل الخروج">
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* ================= الشريط العلوي (< lg) — كحلي يندمج مع رأس الصفحة ================= */}
      <header className="lg:hidden sticky top-0 z-40 bg-ink text-white pt-[env(safe-area-inset-top)]">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
          <button type="button" onClick={onBrandClick} className="rounded-lg" aria-label="الرئيسية">
            <Logo size="xs" variant="dark" asLink={false} />
          </button>
          <div className="flex items-center gap-2">
            {badge && <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-white/10 text-grade-200">{badge}</span>}
            {user && (
              <span
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center font-display font-semibold text-sm"
                title={user.name}
                aria-hidden="true"
              >
                {initial}
              </span>
            )}
            {onLogout && (
              <button
                onClick={onLogout}
                className="w-9 h-9 rounded-full flex items-center justify-center text-ink-300 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
              >
                <LogOut className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ================= المحتوى ================= */}
      <main className={`lg:mr-[264px] min-h-screen px-4 sm:px-6 lg:px-10 py-5 sm:py-8 ${hasTabBar ? 'pb-28 lg:pb-10' : ''} ${contentClassName}`}>
        {children}
      </main>

      {/* ================= التنقل السفلي (< lg) ================= */}
      {hasTabBar && (
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white rounded-t-[24px] shadow-nav pb-[env(safe-area-inset-bottom)]"
          aria-label="التنقل الرئيسي"
        >
          <ul className="flex items-end h-[68px] px-1">
            {tabItems.slice(0, half).map((item) => <TabItem key={item.id} item={item} />)}
            {primaryAction && (
              <li className="w-[76px] shrink-0 flex justify-center">
                <button
                  onClick={primaryAction.onClick}
                  className="group flex flex-col items-center gap-1 pb-2"
                  aria-label={primaryAction.label}
                >
                  <span className="-mt-7 w-14 h-14 rounded-full bg-grade text-white flex items-center justify-center shadow-fab ring-[5px] ring-paper group-active:scale-95 transition-transform">
                    {primaryAction.icon && <primaryAction.icon className="w-6 h-6" strokeWidth={2.4} />}
                  </span>
                  <span className="text-xs font-semibold text-grade-700">{primaryAction.shortLabel || primaryAction.label}</span>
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

function initialOf(name) {
  // تجاهل الألقاب المختصرة مثل «أ.» و«د.» عند اختيار الحرف الأول
  return name ? (name.trim().replace(/^(أ|د|م|ا)\.\s*/, '').charAt(0) || 'ك') : 'ك';
}

function SideItem({ item }) {
  return (
    <button
      onClick={item.onClick}
      aria-current={item.active ? 'page' : undefined}
      className={`w-full h-11 px-3 rounded-xl flex items-center gap-3 text-[14px] font-semibold transition-colors ${
        item.active ? 'bg-ink text-white' : 'text-ink-600 hover:text-ink hover:bg-paper'
      }`}
    >
      <item.icon className={`w-[18px] h-[18px] shrink-0 ${item.active ? 'text-grade-300' : ''}`} />
      <span className="flex-1 text-right truncate">{item.label}</span>
      {item.dot && <span className="w-2 h-2 rounded-full bg-grade" aria-hidden="true" />}
      {typeof item.count === 'number' && (
        <span className={`min-w-[24px] h-6 px-1.5 rounded-full text-xs tabular flex items-center justify-center ${
          item.active ? 'bg-white/15 text-white' : 'bg-paper text-ink-600'
        }`}>
          {item.count}
        </span>
      )}
    </button>
  );
}

function TabItem({ item }) {
  return (
    <li className="flex-1 min-w-0">
      <button
        onClick={item.onClick}
        aria-current={item.active ? 'page' : undefined}
        className={`w-full h-[68px] flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${
          item.active ? 'text-ink' : 'text-ink-500'
        }`}
      >
        <span className={`relative w-12 h-8 rounded-full flex items-center justify-center transition-colors ${item.active ? 'bg-ink text-white' : ''}`}>
          <item.icon className="w-[19px] h-[19px]" />
          {item.dot && <span className="absolute top-1 left-2.5 w-2 h-2 rounded-full bg-grade ring-2 ring-white" aria-hidden="true" />}
        </span>
        <span className="truncate max-w-full px-1">{item.shortLabel || item.label}</span>
      </button>
    </li>
  );
}

/* زخرفة دوائر البابل شيت في زاوية الرأس الكحلي */
export function BubbleDecor() {
  const rows = [
    [0, 1, 0, 0],
    [0, 0, 0, 1],
    [1, 0, 0, 0],
    [0, 0, 1, 0],
  ];
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute -left-6 -top-4 w-[180px] sm:w-[230px] opacity-60"
      viewBox="0 0 120 120"
    >
      {rows.map((r, y) =>
        r.map((filled, x) => (
          <circle
            key={`${x}-${y}`}
            cx={18 + x * 28}
            cy={18 + y * 28}
            r="9"
            fill={filled ? '#02936C' : 'none'}
            fillOpacity={filled ? 0.55 : 0}
            stroke="#FFFFFF"
            strokeOpacity="0.14"
            strokeWidth="1.5"
          />
        ))
      )}
    </svg>
  );
}

/* اللوح الكحلي المنحني أعلى كل صفحة — يمتد لحواف الشاشة على الموبايل */
export function HeroBand({ children, className = '' }) {
  return (
    <section
      className={`hero-band relative overflow-hidden bg-ink text-white -mx-4 sm:-mx-6 lg:mx-0 -mt-5 sm:-mt-8 lg:mt-0 px-4 sm:px-6 lg:px-8 pt-4 pb-6 sm:pt-6 sm:pb-8 lg:py-8 rounded-b-[28px] lg:rounded-[28px] mb-5 sm:mb-8 ${className}`}
    >
      <BubbleDecor />
      <div className="relative">{children}</div>
    </section>
  );
}

/* رأس صفحة موحّد داخل اللوحات — يُرسم داخل اللوح الكحلي ويحمل المؤشرات */
export function PageHeader({ title, description, actions, meta, stats, children }) {
  return (
    <HeroBand>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          {meta && <div className="mb-2.5">{meta}</div>}
          <h1 className="font-display font-bold text-[26px] sm:text-[32px] leading-tight text-white">{title}</h1>
          {description && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-300 max-w-2xl">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
      </div>
      {stats && (
        <div className="mt-5 sm:mt-7">
          <StatStrip items={stats} dark />
        </div>
      )}
      {children}
    </HeroBand>
  );
}

const DARK_TONES = [
  [/grade|emerald|green/, 'text-grade-300'],
  [/pen|red|rose/, 'text-[#FF9E94]'],
  [/amber|orange|yellow/, 'text-amber-300'],
  [/violet|purple/, 'text-violet-300'],
];
const toDarkTone = (tone) => (DARK_TONES.find(([re]) => re.test(tone || '')) || [null, 'text-white'])[1];

/* المؤشرات: بلاطات زجاجية داخل الرأس الكحلي، أو بلاطات بيضاء خارجه */
export function StatStrip({ items, dark = false }) {
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
      {items.map((s) => (
        <div
          key={s.label}
          className={`rounded-2xl p-3 sm:p-4 min-w-0 ${
            dark ? 'bg-white/[0.07] border border-white/10 backdrop-blur-sm' : 'bg-white border border-rule'
          }`}
        >
          <dt className={`text-[13px] truncate ${dark ? 'text-ink-300' : 'text-ink-500'}`}>{s.label}</dt>
          <dd className="mt-1.5 flex items-baseline gap-1.5 min-w-0">
            <span
              className={`font-display font-bold text-[22px] sm:text-[30px] leading-none tabular truncate ${
                dark ? toDarkTone(s.tone) : s.tone || 'text-ink'
              }`}
            >
              {s.value}
            </span>
            {s.unit && <span className={`text-[13px] shrink-0 ${dark ? 'text-ink-300' : 'text-ink-500'}`}>{s.unit}</span>}
          </dd>
          {s.hint && <p className={`hidden sm:block mt-1.5 text-xs truncate ${dark ? 'text-ink-400' : 'text-ink-500'}`}>{s.hint}</p>}
        </div>
      ))}
    </dl>
  );
}
