import React, { useState } from 'react';
import { Clock, MessageCircle } from 'lucide-react';
import { notify } from './Feedback';
import ReceiptForm from './ReceiptForm';
import ReceiptModal from './ReceiptModal';
import { subscriptionAPI } from '../services/api';
import { createReceiptAlertLink } from '../utils/whatsapp';

const LABELS = { INSTAPAY: 'انستاباي', VODAFONE_CASH: 'فودافون كاش' };

export const pendingReceipt = (sub) => (sub.invoices[0]?.status === 'PENDING' ? sub.invoices[0] : null);

/** بدل الباقات، لحد ما الإدارة ترد على الإيصال */
export function PendingReceipt({ sub, payment }) {
  const [viewing, setViewing] = useState(false);

  return (
    <div role="status" className="note note-warn space-y-3">
      <p className="flex items-start gap-2">
        <Clock className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
        <span>
          <strong className="font-semibold">إيصالك وصل ({payment.amount.toLocaleString()} ج.م) ومستني المراجعة.</strong>{' '}
          {payment.periodMonths === -1 ? 'الورق هيتضاف لرصيدك' : 'الباقة هتتفعّل لوحدها'} أول ما نوافق عليه.
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {payment.hasReceipt && <button type="button" onClick={() => setViewing(true)} className="btn-outline btn-sm">شوف الإيصال</button>}
        {sub.whatsappNumber && (
          <a href={createReceiptAlertLink(sub, payment)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">
            <MessageCircle className="w-4 h-4" />
            فكّرنا على واتساب
          </a>
        )}
      </div>
      {viewing && <ReceiptModal payment={payment} title="إيصالك" load={subscriptionAPI.getReceipt} onClose={() => setViewing(false)} />}
    </div>
  );
}

/** دفع الباقة بالتحويل ورفع الإيصال. بيظهر لما الأدمن يختار «تحويل وإيصال» بدل واتساب */
export default function TransferPaymentForm({ sub, plan, onPaid }) {
  const last = sub.invoices[0];

  if (!sub.paymentOptions.length) {
    return <p className="note note-warn">حسابات التحويل لسه ماتضافتش. كلّم إدارة المنصة علشان تعرف طريقة الدفع.</p>;
  }

  const send = async ({ method, receipt, transactionRef }) => {
    const res = await subscriptionAPI.pay({
      ...(plan.kind === 'PAPERS' ? { paperPack: true } : { planStudents: plan.students }), amount: plan.amount, paymentMethod: method, receipt, transactionRef,
    });
    notify(res.data.message);
    await onPaid();
  };

  return (
    <div className="space-y-4">
      {last?.status === 'REJECTED' && (
        <p role="status" className="note note-pen">
          إيصالك الأخير اترفض{last.adminNotes ? `: ${last.adminNotes}` : ''}. صلّح المشكلة وابعت إيصال جديد.
        </p>
      )}
      <ReceiptForm
        accounts={sub.paymentOptions.map((o) => ({ method: o.method, label: LABELS[o.method] || o.label, account: o.account }))}
        amount={plan.amount}
        hint={plan.kind === 'PAPERS' ? 'الورق بيتضاف لرصيدك بعد ما نراجع الإيصال.' : 'الباقة بتتفعّل بعد ما نراجع الإيصال.'}
        onSubmit={send}
      />
    </div>
  );
}
