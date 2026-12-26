import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { notify } from './Feedback';
import { subscriptionAPI } from '../services/api';

/** الدفع بالتحويل من داخل الموقع. بيظهر لما الأدمن يختار «تحويل من الموقع» بدل واتساب */
export default function TransferPaymentForm({ sub, plan, onPaid }) {
  const [paymentMethod, setPaymentMethod] = useState(sub.paymentOptions[0]?.method || 'INSTAPAY');
  const [transactionRef, setTransactionRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState('');
  const hasPendingPayment = (sub.invoices || []).some((inv) => inv.status === 'PENDING');

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedAccount(key);
    setTimeout(() => setCopiedAccount(''), 2000);
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await subscriptionAPI.pay({
        planStudents: plan.students,
        paymentMethod,
        transactionRef: transactionRef.trim()
      });
      notify(res.data.message);
      setTransactionRef('');
      await onPaid();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل تسجيل عملية التحويل', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handlePay} className="space-y-5">
      {sub.paymentOptions && sub.paymentOptions.length > 0 ? (
        <fieldset>
          <legend className="field-label">حوّل على</legend>
          <div className="rounded-lg border border-rule bg-white divide-y divide-rule">
            {sub.paymentOptions.map((opt) => (
              <div key={opt.method} className="flex flex-wrap items-center gap-3 p-3">
                <label className="flex items-start gap-3 flex-1 min-w-[180px] cursor-pointer">
                  <input
                    type="radio"
                    name="transfer-method"
                    checked={paymentMethod === opt.method}
                    onChange={() => setPaymentMethod(opt.method)}
                    className="mt-1.5 w-4 h-4"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{opt.label}</span>
                    <bdi dir="ltr" className="block text-sm text-ink-700 break-all tabular">{opt.account}</bdi>
                    <span className="block text-xs text-ink-500">{opt.instructions}</span>
                  </span>
                </label>
                <button type="button" onClick={() => handleCopy(opt.account, opt.method)} className="btn-outline btn-sm">
                  {copiedAccount === opt.method ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
                  {copiedAccount === opt.method ? 'اتنسخ' : 'انسخ'}
                </button>
              </div>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="note note-warn">حسابات التحويل لسه ماتضافتش. كلّم إدارة المنصة علشان تعرف طريقة الدفع.</p>
      )}

      <div>
        <label htmlFor="transfer-ref" className="field-label">رقم العملية أو الرقم اللي حوّلت منه</label>
        <input
          id="transfer-ref"
          type="text"
          placeholder="رقم العملية أو 010XXXXXXXX"
          value={transactionRef}
          onChange={(e) => setTransactionRef(e.target.value)}
          className="field"
          required
        />
        <span className="field-hint">الباقة بتتفعّل بعد ما إدارة المنصة تراجع التحويل.</span>
      </div>

      <button type="submit" disabled={submitting || hasPendingPayment} className="btn-primary btn-lg w-full">
        {submitting
          ? 'بنبعت الإشعار…'
          : hasPendingPayment
          ? 'عندك طلب تحت المراجعة، استنى اعتماده'
          : `ابعت إشعار تحويل ${plan.amount} ج.م`}
      </button>
    </form>
  );
}
