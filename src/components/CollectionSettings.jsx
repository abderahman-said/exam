import React, { useState } from 'react';
import { subscriptionAPI } from '../services/api';
import { notify } from './Feedback';

const PRESETS = [50, 100, 150, 200, 300, 400];
const MIN_FEE = 10;
const MAX_FEE = 2000; // نفس حد السيرفر

/** سعر الشهر، والحسابات اللي الطلاب بيحوّلوا عليها للمعلم. fee صفر: لسه ماحددش */
export default function CollectionSettings({ fee, collection, onSaved }) {
  const saved = fee > 0 ? String(fee) : '';
  const [price, setPrice] = useState(saved);
  const [priceError, setPriceError] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);
  const [accounts, setAccounts] = useState(collection);
  const [savingAccounts, setSavingAccounts] = useState(false);

  const changePrice = (value) => {
    setPrice(value);
    setPriceError('');
  };
  const changeAccount = (field) => (e) => setAccounts((a) => ({ ...a, [field]: e.target.value }));

  const savePrice = async (e) => {
    e.preventDefault();
    const value = Number(price);
    if (!(value >= MIN_FEE && value <= MAX_FEE)) {
      setPriceError(`اكتب مبلغ من ${MIN_FEE} لـ ${MAX_FEE} جنيه`);
      return;
    }
    setSavingPrice(true);
    try {
      const res = await subscriptionAPI.updatePricing({ pricePerStudent: value });
      notify(res.data?.message || 'السعر اتحفظ');
      await onSaved();
    } catch (err) {
      setPriceError(err.response?.data?.error || 'السعر مااتحفظش. جرّب تاني.');
    } finally {
      setSavingPrice(false);
    }
  };

  const saveAccounts = async (e) => {
    e.preventDefault();
    setSavingAccounts(true);
    try {
      const res = await subscriptionAPI.updateCollection(accounts);
      notify(res.data?.message || 'حساباتك اتحفظت');
      await onSaved();
    } catch (err) {
      notify(err.response?.data?.error || 'حساباتك مااتحفظتش. جرّب تاني.', 'error');
    } finally {
      setSavingAccounts(false);
    }
  };

  return (
    <section className="sheet divide-y divide-rule" aria-labelledby="collect-title">
      <div className="sheet-pad">
        <h2 id="collect-title" className="text-base font-bold text-ink">إعدادات الدفع</h2>
        <p className="text-sm text-ink-600">الطالب بيحوّل على حسابك مباشرة، والمبلغ كله ليك.</p>
      </div>

      <form onSubmit={saveAccounts} className="sheet-pad space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="collect-instapay" className="field-label">حساب انستاباي</label>
            <input id="collect-instapay" type="text" dir="ltr" placeholder="name@instapay" value={accounts.instapayHandle} onChange={changeAccount('instapayHandle')} className="field text-right" />
          </div>
          <div>
            <label htmlFor="collect-vodafone" className="field-label">رقم فودافون كاش</label>
            <input id="collect-vodafone" type="tel" dir="ltr" placeholder="010XXXXXXXX" value={accounts.vodafoneCash} onChange={changeAccount('vodafoneCash')} className="field text-right tabular" />
          </div>
        </div>
        <div>
          <label htmlFor="collect-note" className="field-label">تعليمات للطالب (اختياري)</label>
          <textarea id="collect-note" rows="2" placeholder="مثال: ادفع قبل يوم 5 في الشهر" value={accounts.paymentInstructions} onChange={changeAccount('paymentInstructions')} className="field resize-none" />
        </div>
        <button type="submit" disabled={savingAccounts} className="btn-primary w-full sm:w-auto">
          {savingAccounts ? 'بنحفظ…' : 'احفظ حساباتي'}
        </button>
      </form>

      <form onSubmit={savePrice} noValidate className="sheet-pad space-y-3">
        <label htmlFor="student-fee" className="field-label mb-0">اشتراك الطالب في الشهر</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative sm:w-56">
            <input
              id="student-fee"
              type="number"
              min={MIN_FEE}
              max={MAX_FEE}
              step="1"
              value={price}
              onChange={(e) => changePrice(e.target.value)}
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? 'student-fee-error' : undefined}
              className="field pl-14"
            />
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-ink-500 pointer-events-none">ج.م</span>
          </div>
          <button type="submit" disabled={savingPrice || price === saved} className="btn-primary">
            {savingPrice ? 'بنحفظ…' : 'احفظ السعر'}
          </button>
        </div>
        {priceError && <p id="student-fee-error" role="alert" className="text-sm text-pen">{priceError}</p>}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="أسعار سريعة">
          {PRESETS.map((preset) => (
            <button key={preset} type="button" onClick={() => changePrice(String(preset))} aria-pressed={price === String(preset)} className={`${price === String(preset) ? 'btn-ink' : 'btn-outline'} btn-sm`}>
              {preset} ج.م
            </button>
          ))}
        </div>
      </form>
    </section>
  );
}
