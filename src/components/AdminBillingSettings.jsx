import React, { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { adminAPI } from '../services/api';

const FIELDS = [
  'paymentChannel', 'whatsappNumber', 'supportWhatsapp', 'plans', 'paperPack', 'trialDays', 'trialStudents', 'trialEssays', 'freeStudents', 'freePapers', 'freeEssays', 'aiMonthlyLimit', 'pilotMode',
  'aiInputUsdPerM', 'aiOutputUsdPerM', 'usdToEgp', 'instapayAccount', 'vodafoneCashAccount',
];

/** إعدادات البيع: الباقات، طريقة الاشتراك، حد الـ AI، ووضع التجربة */
export default function AdminBillingSettings({ settings, onSaved }) {
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((f) => [f, settings[f] ?? ''])));
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }

  const set = (field, value) => {
    setResult(null);
    setForm((f) => ({ ...f, [field]: value }));
  };
  const setPlan = (index, field, value) =>
    set('plans', form.plans.map((p, i) => (i === index ? { ...p, [field]: value } : p)));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setResult(null);
    try {
      const res = await adminAPI.updateSettings(form);
      setResult({ ok: true, text: res.data.message });
      await onSaved();
    } catch (err) {
      setResult({ ok: false, text: err.response?.data?.error || 'الإعدادات مااتحفظتش. جرّب تاني.' });
    } finally {
      setSaving(false);
    }
  };

  const numberField = (field, label, props = {}) => (
    <div>
      <label htmlFor={`set-${field}`} className="field-label">{label}</label>
      <input
        id={`set-${field}`}
        type="number"
        value={form[field]}
        onChange={(e) => set(field, e.target.value)}
        className="field tabular"
        {...props}
      />
    </div>
  );

  return (
    <form onSubmit={handleSave} className="sheet sheet-pad space-y-6">
      <div>
        <h2 className="text-base font-bold text-ink">الباقات والاشتراك</h2>
        <p className="text-sm text-ink-600">التغيير بيظهر للمعلمين أول ما تحفظ. الباقات المدفوعة قبل كده مش بتتأثر.</p>
      </div>

      {/* طريقة الاشتراك */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="set-channel" className="field-label">طريقة الاشتراك</label>
          <select id="set-channel" value={form.paymentChannel} onChange={(e) => set('paymentChannel', e.target.value)} className="field">
            <option value="WHATSAPP">واتساب (بتفعّل الباقة بنفسك)</option>
            <option value="TRANSFER">تحويل وإيصال من الموقع</option>
          </select>
        </div>
        <div>
          <label htmlFor="set-whatsapp" className="field-label">رقم واتساب الاشتراكات</label>
          <input
            id="set-whatsapp"
            type="tel"
            dir="ltr"
            placeholder="01XXXXXXXXX"
            value={form.whatsappNumber}
            onChange={(e) => set('whatsappNumber', e.target.value)}
            className="field text-right tabular"
          />
          {form.paymentChannel === 'WHATSAPP' && !form.whatsappNumber && (
            <span className="block text-xs text-pen mt-1.5">من غير الرقم ده المعلم مش هيعرف يشترك.</span>
          )}
        </div>
        <div>
          <label htmlFor="set-support" className="field-label">رقم واتساب الدعم</label>
          <input
            id="set-support"
            type="tel"
            dir="ltr"
            placeholder="01XXXXXXXXX"
            value={form.supportWhatsapp}
            onChange={(e) => set('supportWhatsapp', e.target.value)}
            className="field text-right tabular"
            aria-describedby="set-support-hint"
          />
          <span id="set-support-hint" className="field-hint">
            {form.supportWhatsapp
              ? 'بيظهر لأي حد يفتح الموقع: آخر الصفحة الرئيسية، ودخول المعلم، وصفحة الخصوصية.'
              : 'فاضي، فمفيش رقم ظاهر على الموقع. المدرس اللي ينسى كلمة المرور مش هيعرف يوصلك.'}
          </span>
        </div>
        {form.paymentChannel === 'TRANSFER' && (
          <>
            <div>
              <label htmlFor="set-instapay" className="field-label">حساب انستاباي</label>
              <input id="set-instapay" type="text" dir="ltr" placeholder="owner@instapay" value={form.instapayAccount} onChange={(e) => set('instapayAccount', e.target.value)} className="field text-right" />
            </div>
            <div>
              <label htmlFor="set-vodafone" className="field-label">رقم فودافون كاش</label>
              <input id="set-vodafone" type="tel" dir="ltr" placeholder="010XXXXXXXX" value={form.vodafoneCashAccount} onChange={(e) => set('vodafoneCashAccount', e.target.value)} className="field text-right tabular" />
            </div>
          </>
        )}
      </div>

      {/* الباقات */}
      <fieldset className="space-y-2">
        <legend className="field-label">الباقات الشهرية</legend>
        {form.plans.map((p, i) => {
          const perStudent = Number(p.students) > 0 && Number(p.price) > 0 ? Number(p.price) / Number(p.students) : null;
          return (
            <div key={i} className="flex flex-wrap sm:flex-nowrap items-center gap-2 text-sm text-ink-600 max-sm:border-b max-sm:border-rule max-sm:pb-3">
              <span className="shrink-0">لحد</span>
              <input type="number" min="1" required value={p.students} onChange={(e) => setPlan(i, 'students', e.target.value)} aria-label={`طلاب الباقة ${i + 1}`} className="field w-16 sm:w-24 px-1 text-center tabular" />
              <span className="shrink-0">طالب بـ</span>
              <input type="number" min="1" required value={p.price} onChange={(e) => setPlan(i, 'price', e.target.value)} aria-label={`سعر الباقة ${i + 1}`} className="field w-16 sm:w-28 px-1 text-center tabular" />
              <span className="shrink-0">ج.م</span>
              <span className="max-sm:order-last max-sm:w-full flex items-center gap-2">
                <span className="shrink-0">و</span>
                <input type="number" min="0" max="100000" required value={p.essays ?? ''} onChange={(e) => setPlan(i, 'essays', e.target.value)} aria-label={`إجابات المقالي في الباقة ${i + 1}`} className="field w-20 sm:w-24 px-2 text-center tabular" />
                <span className="shrink-0">إجابة مقالي</span>
                {perStudent && <span className="text-xs text-ink-500 tabular">({perStudent.toFixed(1)} ج.م للطالب)</span>}
              </span>
              <button
                type="button"
                onClick={() => set('plans', form.plans.filter((_, idx) => idx !== i))}
                disabled={form.plans.length === 1}
                className="btn-icon disabled:opacity-40 shrink-0"
                aria-label={`احذف الباقة ${i + 1}`}
                title="احذف الباقة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
        {form.plans.length < 8 && (
          <button type="button" onClick={() => set('plans', [...form.plans, { students: '', price: '', essays: '' }])} className="btn-outline btn-sm">
            <Plus className="w-4 h-4" /> ضيف باقة
          </button>
        )}
        <span className="field-hint">إجابة المقالي: كل إجابة طالب بيصحّحها الذكاء الاصطناعي في الشهر. الزيادة بيصحّحها المدرس بنفسه. صفر يقفلها.</span>
      </fieldset>

      {form.paperPack && (
        <fieldset>
          <legend className="field-label">باقة ورق زيادة</legend>
          <div className="flex items-center gap-2 text-sm text-ink-600">
            <input type="number" min="1" max="10000" required value={form.paperPack.papers} onChange={(e) => set('paperPack', { ...form.paperPack, papers: e.target.value })} aria-label="عدد ورق الباقة" className="field w-24 px-2 text-center tabular" />
            <span className="shrink-0">ورقة بـ</span>
            <input type="number" min="0" step="any" required value={form.paperPack.price} onChange={(e) => set('paperPack', { ...form.paperPack, price: e.target.value })} aria-label="سعر باقة الورق" className="field w-24 px-2 text-center tabular" />
            <span className="shrink-0">ج.م</span>
          </div>
          <span className="field-hint">المدرس يشتريها من صفحة «مصحح الورق» لما رصيد الشهر مايكفيش، ومابتنتهيش بآخر الشهر. سعر صفر يخفيها.</span>
        </fieldset>
      )}

      <div>
        <h3 className="field-label">التجربة المجانية</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          {numberField('trialDays', 'المدة بالأيام', { min: 0, max: 90, required: true })}
          {numberField('trialStudents', 'لحد كام طالب', { min: 1, max: 1000, required: true })}
          {numberField('trialEssays', 'إجابات مقالي في التجربة كلها', { min: 0, max: 10000, required: true })}
        </div>
        <span className="field-hint">بتبدأ مع تسجيل المعلم، وفيها كل مميزات المدفوعة. صفر أيام يقفلها. تغيير المدة أو الطلاب للتجارب الجديدة بس.</span>
      </div>

      <div>
        <h3 className="field-label">الباقة المجانية بعد التجربة</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          {numberField('freeStudents', 'عدد الطلاب', { min: 1, max: 1000, required: true })}
          {numberField('freePapers', 'ورق في الشهر', { min: 1, max: 10000, required: true })}
          {numberField('freeEssays', 'إجابات مقالي في الشهر', { min: 0, max: 10000, required: true })}
        </div>
        <span className="field-hint">من غير مدة. الشرح واستخراج الأسئلة بالـ AI للباقات المدفوعة بس.</span>
      </div>

      {/* الـ AI والتجربة */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          {numberField('aiMonthlyLimit', 'شرح وشات الـ AI لكل طالب في الشهر (المدفوع)', { min: 0, max: 1000, required: true })}
          <span className="field-hint">صفر يقفل الشات والشرح. تصحيح الورق والمقالي مش محسوبين من الحد ده.</span>
        </div>
        <label className="flex items-start gap-3 rounded-lg border border-rule p-3 cursor-pointer">
          <input type="checkbox" checked={form.pilotMode === true} onChange={(e) => set('pilotMode', e.target.checked)} className="mt-1 w-4 h-4 " />
          <span>
            <span className="block text-sm font-semibold text-ink">وضع التجربة: قيس دقة القراءة</span>
            <span className="block text-xs text-ink-500 mt-0.5">المعلم يراجع كل ورقة قبل ما تتسجل، ونعد الإجابات اللي صلّحها. اقفله بعد التجربة.</span>
          </span>
        </label>
      </div>

      <details className="rounded-lg border border-rule p-3">
        <summary className="text-sm font-semibold text-ink cursor-pointer">أسعار حساب تكلفة الـ AI</summary>
        <div className="grid sm:grid-cols-3 gap-4 mt-3">
          {numberField('aiInputUsdPerM', 'إدخال: دولار / مليون توكن', { min: 0, step: 'any', required: true })}
          {numberField('aiOutputUsdPerM', 'إخراج: دولار / مليون توكن', { min: 0, step: 'any', required: true })}
          {numberField('usdToEgp', 'سعر الدولار بالجنيه', { min: 1, step: 'any', required: true })}
        </div>
        <p className="field-hint">بتأثر على أرقام التكلفة اللي تحت بس. راجعها من صفحة أسعار Gemini.</p>
      </details>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-50">
          <Save className="w-4 h-4" /> {saving ? 'بنحفظ…' : 'احفظ الإعدادات'}
        </button>
        {result && (
          <p role="status" className={`text-sm font-semibold ${result.ok ? 'text-grade-700' : 'text-pen'}`}>{result.text}</p>
        )}
      </div>
    </form>
  );
}
