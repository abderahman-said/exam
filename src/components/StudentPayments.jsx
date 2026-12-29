import React, { useState } from 'react';
import { PAYMENT_METHODS, monthLabel, teacherAccounts } from '../utils/payments';
import { studentAPI } from '../services/api';
import { notify } from './Feedback';
import ReceiptForm from './ReceiptForm';
import ReceiptModal from './ReceiptModal';

const STATES = {
  PAID: { label: 'مدفوع', chip: 'chip-grade' },
  EXEMPT: { label: 'معفي', chip: 'chip-grade' },
  PENDING: { label: 'مستني مراجعة المعلم', chip: 'chip-warn' },
  REJECTED: { label: 'الإيصال اترفض', chip: 'chip-pen' },
  DUE: { label: 'مطلوب', chip: 'chip-warn' },
};
const needsPayment = (m) => m.state === 'DUE' || m.state === 'REJECTED';

/** هل الشهر الحالي لسه مادفعش عند أي معلم بيستقبل تحويلات؟ */
export const hasDueFees = (fees) => Boolean(fees?.memberships?.some((m) => m.fee > 0 && teacherAccounts(m.teacher).length > 0 && needsPayment(m.months[0])));

/** مصاريف الطالب: بطاقة لكل مجموعة، يحوّل للمعلم ويرفع الإيصال ويتابع الرد */
export default function StudentPayments({ fees, onReload }) {
  const [viewing, setViewing] = useState(null);

  if (!fees) {
    return (
      <div role="status" aria-label="المصاريف بتتحمّل" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="skeleton h-56 rounded-sheet" />
      </div>
    );
  }
  if (fees.notReady) {
    return <p className="note">الدفع من هنا لسه بيتجهّز. كلّم المعلم علشان تعرف طريقة الدفع.</p>;
  }
  if (fees.failed) {
    return (
      <div className="sheet px-6 py-14 text-center">
        <h2 className="text-base font-bold">المصاريف ماظهرتش</h2>
        <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
        <button onClick={onReload} className="btn-primary mt-5">حاول تاني</button>
      </div>
    );
  }

  // نفس الحساب ممكن يكون فيه إخوة، فالاسم بيظهر لو فيه أكتر من واحد
  const siblings = new Set(fees.memberships.map((m) => m.studentName)).size > 1;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {fees.memberships.map((m) => (
        <FeeCard key={m.studentId} membership={m} showName={siblings} onView={setViewing} onReload={onReload} />
      ))}
      {viewing && (
        <ReceiptModal
          payment={viewing}
          title="إيصالك"
          description={`مصاريف ${monthLabel(viewing.month)}`}
          load={studentAPI.getReceipt}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

function FeeCard({ membership, showName, onView, onReload }) {
  const { studentId, studentName, groupName, subject, teacher, fee, months, history } = membership;
  const [paying, setPaying] = useState('');
  const accounts = teacherAccounts(teacher);
  const hasFee = fee > 0; // صفر: المعلم لسه ماحددش
  const shown = months.filter((m) => hasFee || m.payment);
  const older = history.filter((p) => !months.some((m) => m.month === p.month));

  const send = async (form) => {
    const res = await studentAPI.pay({ studentId, month: paying, amount: fee, ...form });
    setPaying('');
    notify(res.data.message);
    await onReload();
  };

  return (
    <section className="sheet" aria-label={`مصاريف ${teacher.name}`}>
      <div className="p-4 sm:p-6 flex items-start justify-between gap-4 border-b border-rule">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-ink">{teacher.name}</h2>
          <p className="text-xs text-ink-500">{[showName && studentName, subject, groupName].filter(Boolean).join('، ')}</p>
        </div>
        {hasFee && (
          <p className="shrink-0 text-left">
            <span className="block text-xs text-ink-500">اشتراك الشهر</span>
            <span className="text-base font-bold text-ink tabular">{fee.toLocaleString()} ج.م</span>
          </p>
        )}
      </div>

      {!hasFee && (
        <p className="px-4 sm:px-6 py-4 text-sm text-ink-600">
          المعلم لسه ماحددش مبلغ الاشتراك هنا، فمفيش حاجة مطلوبة منك في الصفحة دي.
        </p>
      )}

      <ul className="divide-y divide-rule">
        {shown.map((m) => (
          <li key={m.month} className="px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink">{monthLabel(m.month)}</h3>
              {m.state === 'DUE' && m !== months[0]
                ? <span className="chip-ink">تقدر تدفعه بدري</span>
                : <span className={STATES[m.state].chip}>{STATES[m.state].label}</span>}
            </div>
            {m.state === 'REJECTED' && <p className="note note-pen">السبب: {m.payment.note}. ابعت إيصال جديد.</p>}
            {(m.state === 'PENDING' || (m.state === 'PAID' && m.payment.method !== 'CASH')) && (
              <button type="button" onClick={() => onView(m.payment)} className="btn-outline btn-sm">شوف الإيصال</button>
            )}
            {hasFee && needsPayment(m) && accounts.length > 0 && (paying === m.month ? (
              <div className="animate-fade-in space-y-4">
                {teacher.paymentInstructions && (
                  <p className="note whitespace-pre-line"><strong className="font-semibold">من المعلم:</strong> {teacher.paymentInstructions}</p>
                )}
                <ReceiptForm accounts={accounts} amount={fee} hint="المبلغ بيروح للمعلم مباشرة، وهو اللي بيراجع الإيصال." onSubmit={send} />
                <button type="button" onClick={() => setPaying('')} className="btn-ghost btn-sm w-full">رجوع</button>
              </div>
            ) : (
              <button type="button" onClick={() => setPaying(m.month)} className={`${m === months[0] ? 'btn-primary' : 'btn-outline'} w-full`}>
                ادفع مصاريف {monthLabel(m.month)}
              </button>
            ))}
          </li>
        ))}
      </ul>

      {hasFee && accounts.length === 0 && (
        <p className="px-4 sm:px-6 pb-5 text-sm text-ink-600">
          المعلم لسه مضافش حساب للتحويل. كلّمه {teacher.phone && <bdi dir="ltr">{teacher.phone}</bdi>} علشان تعرف طريقة الدفع.
        </p>
      )}

      {older.length > 0 && (
        <div className="px-4 sm:px-6 py-4 border-t border-rule">
          <h3 className="text-xs text-ink-500">الشهور اللي فاتت</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-700 tabular">
            {older.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3">
                <span>{monthLabel(p.month)}، {p.method === 'EXEMPT' ? 'معفي' : `${p.amount.toLocaleString()} ج.م ${PAYMENT_METHODS[p.method]}`}</span>
                <span className="text-xs text-ink-500">{p.status === 'APPROVED' ? 'مدفوع' : p.status === 'REJECTED' ? 'اترفض' : 'مستني'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
