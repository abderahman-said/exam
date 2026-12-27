import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { subscriptionAPI } from '../services/api';
import { PageHeader } from './AppShell';
import PlanPicker from './PlanPicker';
import { notify } from './Feedback';
import { studentsLabel } from '../utils/arabicCount';

const PAYMENT_METHODS = { WHATSAPP: 'واتساب', INSTAPAY: 'انستاباي', VODAFONE_CASH: 'فودافون كاش' };

export default function TeacherSubscriptionView() {
  const [sub, setSub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null); // سعة الباقة المختارة

  // تعديل اشتراك الطالب المحدد من قِبل المعلم (بحد أقصى 200 ج.م)
  const [customPriceInput, setCustomPriceInput] = useState('50');
  const [savingPrice, setSavingPrice] = useState(false);
  const [priceError, setPriceError] = useState('');

  // حسابات تحصيل المعلم من طلابه
  const [teacherVodafone, setTeacherVodafone] = useState('');
  const [teacherInstapay, setTeacherInstapay] = useState('');
  const [teacherInstructions, setTeacherInstructions] = useState('');
  const [savingCollection, setSavingCollection] = useState(false);

  useEffect(() => {
    loadSubscription();
  }, []);

  const loadSubscription = async () => {
    try {
      setLoading(true);
      const res = await subscriptionAPI.get();
      const s = res.data.subscription;
      setSub(s);
      setCustomPriceInput(String(s.studentSubscriptionFee || 50));

      // نقترح باقته الحالية، ولو بقت ضيقة عليه أصغر باقة تكفي طلابه
      const full = s.activeStudentsCount >= s.studentLimit;
      const suggested = (!full && s.plans.find((p) => p.isCurrent))
        || s.plans.find((p) => !p.tooSmall && (!full || p.students > s.activeStudentsCount));
      setSelectedPlan(suggested?.students ?? null);

      // تعبئة حسابات المعلم الخاصة بالتحصيل
      if (s.teacherCollection) {
        setTeacherVodafone(s.teacherCollection.vodafoneCash || '');
        setTeacherInstapay(s.teacherCollection.instapayHandle || '');
        setTeacherInstructions(s.teacherCollection.paymentInstructions || '');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // حفظ بيانات استلام المعلم للمصروفات من طلابه
  const handleSaveCollection = async (e) => {
    if (e) e.preventDefault();
    setSavingCollection(true);
    try {
      const res = await subscriptionAPI.updateCollection({
        vodafoneCash: teacherVodafone.trim(),
        instapayHandle: teacherInstapay.trim(),
        paymentInstructions: teacherInstructions.trim()
      });
      notify(res.data?.message || 'بيانات التحصيل اتحفظت');
    } catch (err) {
      notify(err.response?.data?.error || 'مقدرناش نحفظ البيانات. جرّب تاني.', 'error');
    } finally {
      setSavingCollection(false);
    }
  };

  // حفظ اشتراك الطالب الشهري المخصص (بحد أقصى 200 ج.م)
  const handleSavePrice = async (e) => {
    if (e) e.preventDefault();
    setPriceError('');

    const val = parseFloat(customPriceInput);
    if (isNaN(val) || val < 10) {
      setPriceError('أقل قيمة لاشتراك الطالب هي 10 جنيهات');
      return;
    }
    if (val > 200) {
      setPriceError('الحد الأقصى لاشتراك الطالب هو 200 جنيه مصري شهرياً');
      return;
    }

    try {
      setSavingPrice(true);
      const res = await subscriptionAPI.updatePricing({ pricePerStudent: val });
      notify(res.data?.message || 'سعر الاشتراك اتحفظ');
      await loadSubscription();
    } catch (err) {
      setPriceError(err.response?.data?.error || 'فشل تحديث السعر');
    } finally {
      setSavingPrice(false);
    }
  };

  const applyPresetPrice = (preset) => {
    setCustomPriceInput(String(preset));
    setPriceError('');
  };

  if (loading && !sub) {
    return (
      <div role="status" aria-label="جارٍ تحميل الاشتراك" className="space-y-6">
        <div className="skeleton h-8 w-40" />
        <div className="skeleton h-24 w-full rounded-sheet" />
        <div className="skeleton h-72 w-full rounded-sheet" />
      </div>
    );
  }

  if (!sub) {
    return (
      <div className="sheet px-6 py-14 text-center">
        <h2 className="text-base font-bold">بيانات الاشتراك ماظهرتش</h2>
        <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
        <button onClick={loadSubscription} className="btn-primary mt-5">حاول تاني</button>
      </div>
    );
  }

  const currentPrice = sub.studentSubscriptionFee || 50.0;
  const expiryDate = sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString('ar-EG-u-nu-latn') : null;
  const currentPlan = sub.plans.find((p) => p.isCurrent);

  const quotaUsedPercent = sub.studentLimit > 0 
    ? Math.min(100, Math.round((sub.activeStudentsCount / sub.studentLimit) * 100))
    : 100;

  return (
    <div className="space-y-6 text-right">

      <PageHeader
        title="الاشتراك"
        description="سعر شهري ثابت حسب عدد طلابك. اللي بتحصّله من الطلاب كله ليك."
        stats={[
          {
            label: 'باقتك',
            value: sub.isFree ? 'مجانية' : sub.hasPaid ? `لحد ${sub.studentLimit}` : 'شهر مجاني',
            unit: sub.isFree || !sub.hasPaid ? '' : 'طالب',
            hint: currentPlan ? `${currentPlan.price.toLocaleString()} ج.م / شهر` : undefined,
          },
          { label: 'الطلاب', value: sub.activeStudentsCount, unit: `من ${sub.studentLimit}`, hint: 'المعتمدين في مجموعاتك' },
          sub.isFree
            ? { label: 'ورق الشهر ده', value: sub.papersUsed, unit: `من ${sub.freePapers}`, hint: 'بيتجدد أول كل شهر' }
            : { label: 'لحد يوم', value: expiryDate || '-' },
          {
            label: 'شرح الـ AI لكل طالب',
            value: sub.aiMonthlyLimit || 'مقفول',
            unit: sub.aiMonthlyLimit ? 'مرة / شهر' : '',
            hint: sub.isFree ? 'متاح في الباقات المدفوعة' : undefined,
          },
        ]}
      />

      {/* سعة الطلاب */}
      <section className="sheet sheet-pad space-y-3" aria-labelledby="quota-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="quota-title" className="text-base font-bold text-ink">سعة الطلاب</h2>
          <p className="text-sm text-ink-600 tabular">
            مستخدم {sub.activeStudentsCount} من {studentsLabel(sub.studentLimit)}
          </p>
        </div>

        <div
          className="w-full bg-ink-100 h-2 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={quotaUsedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة استخدام سعة الطلاب"
        >
          <div
            className={`h-full rounded-full ${quotaUsedPercent >= 90 ? 'bg-pen' : quotaUsedPercent >= 75 ? 'bg-warn-600' : 'bg-grade'}`}
            style={{ width: `${quotaUsedPercent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
          {expiryDate && (
            <p className={`tabular ${sub.isExpired ? 'text-pen font-semibold' : 'text-ink-600'}`}>
              {sub.inGrace
                ? `خلص يوم ${expiryDate}. حسابك شغال لحد ${new Date(sub.graceEndsAt).toLocaleDateString('ar-EG-u-nu-latn')} علشان تلحق تجدّد`
                : sub.isExpired
                ? `${sub.hasPaid ? 'اشتراكك انتهى' : 'شهرك المجاني انتهى'} يوم ${expiryDate}، وحسابك دلوقتي على الباقة المجانية`
                : `${sub.hasPaid ? 'الاشتراك' : 'الشهر المجاني'} لحد ${expiryDate}`}
            </p>
          )}
          <p className={sub.availableStudentQuota > 0 ? 'text-grade-700 font-medium' : 'text-pen font-medium'}>
            متبقي {studentsLabel(sub.availableStudentQuota)}
          </p>
        </div>

        {sub.availableStudentQuota === 0 && (
          <p className="note note-warn flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-1" />
            {sub.activeStudentsCount > sub.studentLimit
              ? `عدد طلابك أكبر من سعة باقتك بـ ${studentsLabel(sub.activeStudentsCount - sub.studentLimit)}. اختار باقة أكبر علشان تقدر تنشئ امتحانات.`
              : 'السعة خلصت. اختار باقة أكبر علشان تضيف طلاب جدد.'}
          </p>
        )}
      </section>

      <PlanPicker sub={sub} selected={selectedPlan} onSelect={setSelectedPlan} onPaid={loadSubscription} />

      {/* تحصيل المعلم من طلابه */}
      <section className="sheet divide-y divide-rule" aria-labelledby="collect-title">
        <div className="sheet-pad">
          <h2 id="collect-title" className="text-base font-bold text-ink">تحصيل المصاريف من طلابك</h2>
          <p className="text-sm text-ink-600">البيانات دي بتظهر للطالب في صفحة المصاريف، والمبلغ كله ليك.</p>
        </div>

        <form onSubmit={handleSavePrice} className="sheet-pad space-y-3">
          <label htmlFor="student-fee" className="field-label mb-0">اشتراك الطالب في الشهر (من 10 لـ 200 ج.م)</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative sm:w-56">
              <input
                id="student-fee"
                type="number"
                min="10"
                max="200"
                step="1"
                value={customPriceInput}
                onChange={(e) => {
                  setCustomPriceInput(e.target.value);
                  setPriceError('');
                }}
                aria-invalid={Boolean(priceError)}
                className="field pl-14"
              />
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-ink-500 pointer-events-none">ج.م</span>
            </div>
            <button type="submit" disabled={savingPrice || customPriceInput === String(currentPrice)} className="btn-primary">
              {savingPrice ? 'بنحفظ…' : 'احفظ السعر'}
            </button>
          </div>
          {priceError && <p role="alert" className="text-sm text-pen">{priceError}</p>}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="أسعار سريعة">
            {[30, 45, 50, 75, 100, 150].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPresetPrice(preset)}
                aria-pressed={customPriceInput === String(preset)}
                className={`${customPriceInput === String(preset) ? 'btn-ink' : 'btn-outline'} btn-sm`}
              >
                {preset} ج.م
              </button>
            ))}
          </div>
        </form>

        <form onSubmit={handleSaveCollection} className="sheet-pad space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="collect-vodafone" className="field-label">رقم فودافون كاش</label>
              <input id="collect-vodafone" type="text" placeholder="010XXXXXXXX" value={teacherVodafone} onChange={(e) => setTeacherVodafone(e.target.value)} className="field" />
            </div>
            <div>
              <label htmlFor="collect-instapay" className="field-label">حساب انستاباي</label>
              <input id="collect-instapay" type="text" placeholder="teacher@instapay" value={teacherInstapay} onChange={(e) => setTeacherInstapay(e.target.value)} className="field" />
            </div>
          </div>
          <div>
            <label htmlFor="collect-note" className="field-label">تعليمات للطالب (اختياري)</label>
            <textarea
              id="collect-note"
              rows="2"
              placeholder="مثال: اكتب اسم الطالب في رسالة التحويل، وابعتلي صورة التحويل على واتساب"
              value={teacherInstructions}
              onChange={(e) => setTeacherInstructions(e.target.value)}
              className="field resize-none"
            />
          </div>
          <button type="submit" disabled={savingCollection} className="btn-primary w-full sm:w-auto">
            {savingCollection ? 'بنحفظ…' : 'احفظ بيانات التحصيل'}
          </button>
        </form>
      </section>

      {/* سجل الاشتراكات */}
      <section className="sheet" aria-labelledby="history-title">
        <h2 id="history-title" className="sheet-pad text-base font-bold text-ink">اشتراكاتك السابقة</h2>
        {sub.invoices && sub.invoices.length > 0 ? (
          <ul className="border-t border-rule divide-y divide-rule">
            {sub.invoices.map((inv) => (
              <li key={inv.id} className="px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium text-ink tabular">
                    {inv.amount} ج.م، {inv.periodMonths === 0 ? 'ترقية' : 'اشتراك شهر'} ({inv.periodMonths === 0 ? '+' : ''}{inv.studentCount || 30} طالب)
                  </p>
                  <p className="text-xs text-ink-500 tabular break-all">
                    {new Date(inv.createdAt).toLocaleDateString('ar-EG-u-nu-latn')}، {PAYMENT_METHODS[inv.paymentMethod] || inv.paymentMethod}
                    {inv.transactionRef && `، رقم ${inv.transactionRef}`}
                  </p>
                  {inv.adminNotes && <p className="text-xs text-pen">ملاحظة الإدارة: {inv.adminNotes}</p>}
                </div>
                <span className={inv.status === 'APPROVED' ? 'chip-grade' : inv.status === 'REJECTED' ? 'chip-pen' : 'chip-warn'}>
                  {inv.status === 'APPROVED' ? 'اتفعّل' : inv.status === 'REJECTED' ? 'مرفوض' : 'تحت المراجعة'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-rule px-4 sm:px-6 py-6 text-sm text-ink-600">لسه مفيش اشتراكات مسجلة.</p>
        )}
      </section>
    </div>
  );
}
