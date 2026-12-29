import React, { useEffect, useState } from 'react';
import { AlertTriangle, MessageCircle, Search } from 'lucide-react';
import { studentsLabel } from '../utils/arabicCount';
import { PAYMENT_METHODS, formatDate, monthLabel, paymentsNotReady } from '../utils/payments';
import { createFeeReminderLink } from '../utils/whatsapp';
import { studentFeesAPI, subscriptionAPI } from '../services/api';
import { PageHeader } from './AppShell';
import CollectionSettings from './CollectionSettings';
import { confirmAction, notify } from './Feedback';
import ReceiptModal from './ReceiptModal';

const STATES = {
  PAID: { label: 'مدفوع', chip: 'chip-grade' },
  EXEMPT: { label: 'معفي', chip: 'chip-ink' },
  PENDING: { label: 'مستني مراجعتك', chip: 'chip-warn' },
  REJECTED: { label: 'إيصاله اترفض', chip: 'chip-pen' },
  DUE: { label: 'مادفعش', chip: 'chip-pen' },
};
const FILTERS = [
  { id: 'ALL', label: 'الكل', match: () => true },
  { id: 'UNPAID', label: 'مادفعوش', match: (s) => s.state === 'DUE' || s.state === 'REJECTED' },
  { id: 'PAID', label: 'دفعوا', match: (s) => s.state === 'PAID' || s.state === 'EXEMPT' },
];

/** مصاريف الطلاب عند المعلم: مراجعة الإيصالات، ومين دفع ومين لأ في كل شهر */
export default function StudentFees({ kept, onPendingChange, onOpenStudent }) {
  const [data, setData] = useState(kept.fees || null);
  const [failed, setFailed] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [group, setGroup] = useState('ALL');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState('');

  useEffect(() => { load(); }, []);

  const load = async (month = data?.month) => {
    setFailed(false);
    try {
      const res = await studentFeesAPI.get(month);
      setData(res.data);
      // الشهر الحالي بس، علشان الصفحة تفتح عليه كل مرة
      if (!kept.fees || kept.fees.month === res.data.month) kept.fees = res.data;
      onPendingChange(res.data.pending.length);
    } catch (err) {
      if (!paymentsNotReady(err)) {
        if (data) notify('بيانات المصاريف ماتحدّثتش. جرّب تاني.', 'error');
        else setFailed(true);
        return;
      }
      // المعلم يقدر يحط حساباته حتى لو مراجعة الإيصالات لسه مش متاحة
      try {
        const { subscription: s } = (await subscriptionAPI.get()).data;
        setData({ notReady: true, fee: s.studentSubscriptionFee, collection: s.teacherCollection });
      } catch {
        setFailed(true);
      }
    }
  };

  if (failed) {
    return (
      <div className="sheet px-6 py-14 text-center">
        <h2 className="text-base font-bold">بيانات المصاريف ماظهرتش</h2>
        <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
        <button onClick={() => load()} className="btn-primary mt-5">حاول تاني</button>
      </div>
    );
  }
  if (!data) {
    return (
      <div role="status" aria-label="المصاريف بتتحمّل" className="space-y-6">
        <div className="skeleton h-8 w-40" />
        <div className="skeleton h-24 w-full rounded-sheet" />
        <div className="skeleton h-72 w-full rounded-sheet" />
      </div>
    );
  }

  const settings = <CollectionSettings key={JSON.stringify([data.fee, data.collection])} fee={data.fee} collection={data.collection} onSaved={() => load()} />;
  if (data.notReady) {
    return (
      <div className="space-y-6 text-right">
        <PageHeader title="مصاريف الطلاب" description="حساباتك بتظهر للطالب في صفحة المصاريف." />
        {settings}
      </div>
    );
  }

  const { month, months, pending, students, summary, collection } = data;
  const hasAccounts = Boolean(collection.instapayHandle || collection.vodafoneCash);
  const hasFee = data.fee > 0;
  const groups = [...new Map(students.map((s) => [s.groupId, s.groupName]))];
  const shown = students.filter((s) => FILTERS.find((f) => f.id === filter).match(s)
    && (group === 'ALL' || s.groupId === group)
    && s.name.includes(search.trim()));

  const change = async (student, action) => {
    setSaving(student.id);
    try {
      notify((await action()).data.message);
      await load();
    } catch (err) {
      notify(err.response?.data?.error || 'ماتحفظش. راجع النت وجرّب تاني.', 'error');
    } finally {
      setSaving('');
    }
  };
  const mark = (student, method) => change(student, () => studentFeesAPI.mark({ studentId: student.id, month, method }));
  const undo = async (student) => {
    const ok = await confirmAction({
      title: `تلغي تسجيل ${student.name}؟`,
      body: `هيرجع «مادفعش» في ${monthLabel(month)}.`,
      confirmLabel: 'الغي التسجيل',
    });
    if (ok) change(student, () => studentFeesAPI.unmark(student.payment.id));
  };

  const review = async (status, note) => {
    const res = await studentFeesAPI.review(reviewing.id, status, note);
    setReviewing(null);
    notify(res.data.message);
    await load();
  };

  return (
    <div className="space-y-6 text-right">
      <PageHeader
        title="مصاريف الطلاب"
        description="الطالب بيحوّل ويرفع الإيصال، وإنت بتوافق أو ترفض."
        actions={
          <div>
            <label htmlFor="fees-month" className="sr-only">الشهر</label>
            <select id="fees-month" value={month} onChange={(e) => load(e.target.value)} className="field">
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>
        }
        stats={[
          { label: 'اتحصّل', value: summary.collected.toLocaleString(), unit: 'ج.م', tone: 'text-grade-700', hint: monthLabel(month) },
          { label: 'دفعوا', value: summary.paid, unit: `من ${students.length}`, hint: summary.exempt ? `و${studentsLabel(summary.exempt)} معفي` : undefined },
          { label: 'مادفعوش', value: hasFee ? summary.unpaid : 'لسه', hint: hasFee ? undefined : 'حدّد الاشتراك الأول', tone: summary.unpaid ? 'text-pen' : undefined },
          { label: 'إيصالات منتظرة', value: pending.length, hint: 'في كل الشهور' },
        ]}
      />

      {!(hasFee && hasAccounts) && (
        <>
          <p className="note note-warn flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
            <span>
              {!hasFee && 'حدّد اشتراك الطالب في الشهر، علشان يظهر لطلابك وتعرف مين دفع ومين لأ. '}
              {!hasAccounts && 'ضيف حساب انستاباي أو رقم فودافون كاش، علشان طلابك يقدروا يدفعوا ويبعتوا الإيصال.'}
            </span>
          </p>
          {settings}
        </>
      )}

      {/* الإيصالات اللي محتاجة قرار */}
      {pending.length > 0 && (
        <section className="sheet" aria-labelledby="pending-title">
          <div className="px-4 sm:px-6 py-4 border-b border-rule flex items-center justify-between gap-3">
            <h2 id="pending-title" className="text-base font-bold text-ink">إيصالات مستنياك</h2>
            <span className="chip-warn">{pending.length}</span>
          </div>
          <ul className="divide-y divide-rule">
            {pending.map((p) => (
              <li key={p.id} className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{p.studentName}</p>
                  <p className="text-xs text-ink-600 tabular">
                    <strong className="font-semibold text-ink">{p.amount.toLocaleString()} ج.م</strong> عن {monthLabel(p.month)}، {PAYMENT_METHODS[p.method]}
                  </p>
                  <p className="text-xs text-ink-500 tabular">{p.groupName}، اتبعت {formatDate(p.createdAt)}</p>
                  {p.reused && <p className="mt-1 text-xs font-semibold text-warn-700">الإيصال ده متكرر</p>}
                </div>
                <button type="button" onClick={() => setReviewing(p)} className="btn-primary btn-sm shrink-0">راجع الإيصال</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* مين دفع ومين لأ */}
      <section className="sheet" aria-labelledby="fees-title">
        <div className="px-4 sm:px-6 py-4 border-b border-rule space-y-3">
          <h2 id="fees-title" className="text-base font-bold text-ink">طلابك في {monthLabel(month)}</h2>
          {students.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
              {hasFee && (
                <div className="flex gap-2" role="group" aria-label="حالة الدفع">
                  {FILTERS.map((f) => (
                    <button key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className={`${filter === f.id ? 'btn-ink' : 'btn-outline'} btn-sm flex-1 sm:flex-none`}>
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
              {groups.length > 1 && (
                <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="المجموعة" className="field sm:w-56">
                  <option value="ALL">كل المجموعات</option>
                  {groups.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              )}
              <div className="relative sm:flex-1 sm:min-w-[180px]">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400 pointer-events-none" aria-hidden="true" />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="اسم الطالب" aria-label="دوّر على طالب" className="field pr-9" />
              </div>
            </div>
          )}
        </div>

        {shown.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-ink-600">
            {students.length === 0 ? 'لسه مفيش طلاب معتمدين في الشهر ده. ضيفهم من صفحة «المجموعات».' : 'مفيش طلاب بالاختيار ده.'}
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {shown.map((s) => (
              <li key={s.id} className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 flex-wrap text-sm font-semibold text-ink">
                    <button type="button" onClick={() => onOpenStudent(s.id)} title="افتح ملف الطالب" className="text-right underline decoration-rule-strong underline-offset-4 hover:text-brand-700 hover:decoration-brand">{s.name}</button>
                    {(hasFee || s.state !== 'DUE') && <span className={STATES[s.state].chip}>{STATES[s.state].label}</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500 tabular">
                    {s.groupName}
                    {s.state === 'PAID' && `، ${s.payment.amount.toLocaleString()} ج.م ${PAYMENT_METHODS[s.payment.method]}`}
                    {s.state === 'REJECTED' && `، السبب: ${s.payment.note}`}
                  </p>
                </div>
                <div className="flex items-center flex-wrap gap-2 shrink-0">
                  {(s.state === 'DUE' || s.state === 'REJECTED') && (
                    <>
                      {hasFee && <button type="button" disabled={saving === s.id} onClick={() => mark(s, 'CASH')} className="btn-outline btn-sm">دفع كاش</button>}
                      <button type="button" disabled={saving === s.id} onClick={() => mark(s, 'EXEMPT')} className="btn-ghost btn-sm">معفي</button>
                      {hasFee && s.parentPhone && (
                        <a href={createFeeReminderLink(s, data)} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                          <MessageCircle className="w-4 h-4" />
                          فكّره
                        </a>
                      )}
                    </>
                  )}
                  {(s.state === 'PENDING' || (s.state === 'PAID' && s.payment.hasReceipt)) && (
                    <button type="button" onClick={() => setReviewing(s.payment)} className="btn-outline btn-sm">
                      {s.state === 'PENDING' ? 'راجع الإيصال' : 'شوف الإيصال'}
                    </button>
                  )}
                  {['CASH', 'EXEMPT'].includes(s.payment?.method) && (
                    <button type="button" disabled={saving === s.id} onClick={() => undo(s)} className="btn-ghost btn-sm">الغي التسجيل</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {hasFee && hasAccounts && settings}

      {reviewing && (
        <ReceiptModal
          payment={reviewing}
          title={reviewing.studentName}
          description={`مصاريف ${monthLabel(reviewing.month)}، ${reviewing.groupName}`}
          load={studentFeesAPI.getReceipt}
          approveLabel="وصل، سجّله مدفوع"
          onApprove={reviewing.status === 'PENDING' ? () => review('APPROVED') : undefined}
          onReject={(note) => review('REJECTED', note)}
          onClose={() => setReviewing(null)}
        />
      )}
    </div>
  );
}
