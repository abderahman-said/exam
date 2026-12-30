import React, { useRef, useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { subscriptionAPI } from '../services/api';
import { PageHeader } from './AppShell';
import PlanPicker from './PlanPicker';
import { answersLabel, daysLabel, papersLabel, studentsLabel } from '../utils/arabicCount';
import { PAYMENT_METHODS, subscriptionPaymentText } from '../utils/payments';
import { notify } from './Feedback';

function Meter({ percent, label }) {
  const value = Math.min(100, percent);
  return (
    <div className="w-full bg-ink-100 h-2 rounded-full overflow-hidden" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div
        className={`h-full rounded-full ${value >= 90 ? 'bg-pen' : value >= 75 ? 'bg-warn-600' : 'bg-grade'}`}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

export default function TeacherSubscriptionView({ kept }) {
  const [sub, setSub] = useState(kept.subscription || null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(kept.suggestedPlan || null); // سعة الباقة المختارة
  const picked = useRef(false); // اختار باقة بنفسه، فالتحديث مايغيّرهاش
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    loadSubscription();
  }, []);

  const loadSubscription = async () => {
    try {
      setLoading(true);
      const res = await subscriptionAPI.get();
      const s = res.data.subscription;
      setSub(s);
      kept.subscription = s;

      // نقترح باقته الحالية، ولو بقت ضيقة عليه أصغر باقة تكفي طلابه
      const full = s.activeStudentsCount >= s.studentLimit;
      const suggested = (!full && s.plans.find((p) => p.isCurrent))
        || s.plans.find((p) => !p.tooSmall && (!full || p.students > s.activeStudentsCount));
      kept.suggestedPlan = suggested?.students ?? null;
      if (!picked.current) setSelectedPlan(kept.suggestedPlan);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const startTrial = async () => {
    picked.current = false;
    setStarting(true);
    try {
      const res = await subscriptionAPI.startTrial();
      notify(res.data.message);
    } catch (err) {
      notify(err.response?.data?.error || 'التجربة مابدأتش. راجع النت وجرّب تاني.', 'error');
    }
    await loadSubscription();
    setStarting(false);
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

  const expiryDate = sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString('ar-EG-u-nu-latn') : null;
  const currentPlan = sub.plans.find((p) => p.isCurrent);

  const quotaUsedPercent = sub.studentLimit > 0 
    ? Math.min(100, Math.round((sub.activeStudentsCount / sub.studentLimit) * 100))
    : 100;

  return (
    <div className="space-y-6 text-right">

      <PageHeader
        title="الاشتراك"
        description="اشتراكك في كَنترول: سعر شهري ثابت حسب عدد طلابك."
        stats={[
          {
            label: 'باقتك',
            value: sub.isFree ? 'مجانية' : sub.hasPaid ? `لحد ${sub.studentLimit}` : 'تجربة',
            unit: sub.isFree || !sub.hasPaid ? '' : 'طالب',
            hint: currentPlan ? `${currentPlan.price.toLocaleString()} ج.م / شهر` : sub.isTrial ? 'كل المميزات مفتوحة' : undefined,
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

      {sub.trialOffer && (
        <section className="sheet sheet-pad flex flex-col sm:flex-row sm:items-center gap-4" aria-labelledby="trial-title">
          <div className="flex-1">
            <h2 id="trial-title" className="text-base font-bold text-ink">جرّب كل المميزات {daysLabel(sub.trialOffer.days)} مجاناً</h2>
            <p className="mt-1 text-sm text-ink-600">
              لحد {studentsLabel(sub.trialOffer.students)}، ومن غير دفع. التجربة مرة واحدة، فابدأها لما طلابك يكونوا جاهزين.
            </p>
          </div>
          <button type="button" onClick={startTrial} disabled={starting} className="btn-primary shrink-0">
            {starting ? 'بنبدأ…' : 'ابدأ التجربة'}
          </button>
        </section>
      )}

      {/* سعة الطلاب */}
      <section className="sheet sheet-pad space-y-3" aria-labelledby="quota-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="quota-title" className="text-base font-bold text-ink">سعة الطلاب</h2>
          <p className="text-sm text-ink-600 tabular">
            مستخدم {sub.activeStudentsCount} من {studentsLabel(sub.studentLimit)}
          </p>
        </div>

        <Meter percent={quotaUsedPercent} label="نسبة استخدام سعة الطلاب" />

        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
          {expiryDate && (
            <p className={`tabular ${sub.isExpired ? 'text-pen font-semibold' : 'text-ink-600'}`}>
              {sub.inGrace
                ? `خلص يوم ${expiryDate}. حسابك شغال لحد ${new Date(sub.graceEndsAt).toLocaleDateString('ar-EG-u-nu-latn')} علشان تلحق ${sub.hasPaid ? 'تجدّد' : 'تشترك'}`
                : sub.isExpired
                ? `${sub.hasPaid ? 'اشتراكك انتهى' : 'تجربتك المجانية انتهت'} يوم ${expiryDate}، وحسابك دلوقتي على الباقة المجانية`
                : `${sub.hasPaid ? 'الاشتراك' : 'التجربة المجانية'} لحد ${expiryDate}${sub.isTrial ? ` (باقي ${daysLabel(sub.daysLeft)})، وبعدها الباقة المجانية (${studentsLabel(sub.freeStudents)})` : ''}`}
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

      {/* حد المقالي الشهري */}
      {sub.essays && (
        <section className="sheet sheet-pad space-y-3" aria-labelledby="essays-title">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="essays-title" className="text-base font-bold text-ink">{sub.isTrial ? 'تصحيح المقالي في التجربة' : 'تصحيح المقالي الشهر ده'}</h2>
            {sub.essays.limit > 0 && (
              <p className="text-sm text-ink-600 tabular">مستخدم {sub.essays.used} من {answersLabel(sub.essays.limit)}</p>
            )}
          </div>
          {sub.essays.limit > 0 && (
            <Meter percent={Math.round((sub.essays.used / sub.essays.limit) * 100)} label="نسبة استخدام حد المقالي" />
          )}
          <p className="text-sm text-ink-600">
            {sub.essays.limit === 0
              ? sub.isFree
                ? 'التصحيح التلقائي للمقالي في الباقات المدفوعة. في المجانية بتصحّحه بنفسك من صفحة الامتحان.'
                : 'التصحيح التلقائي للمقالي مقفول في باقتك، وبتصحّحه بنفسك من صفحة الامتحان.'
              : sub.essays.left === 0
                ? 'الحد خلص. إجابات المقالي الجديدة هتستنى تصحيحك في صفحة الامتحان' + (sub.isTrial ? '. الباقات المدفوعة فيها عدد أكبر.' : '، والحد بيتجدد أول كل شهر.')
                : 'كل إجابة مقالي بتتصحّح تلقائي بتتحسب واحدة، والورقة الكاملة في «مصحح الورق» بتتحسب واحدة. ' + (sub.isTrial ? 'ا' : 'الحد بيتجدد أول كل شهر، وا') + 'لاختياري و«أكمل» مش محسوبين.'}
          </p>
          {sub.packLeft > 0 && <p className="text-sm text-ink-600">وعندك {papersLabel(sub.packLeft)} من باقة الورق، لـ«مصحح الورق» بس، ومابتنتهيش بآخر الشهر.</p>}
        </section>
      )}

      <PlanPicker sub={sub} selected={selectedPlan} onSelect={(students) => { picked.current = true; setSelectedPlan(students); }} onPaid={() => { picked.current = false; return loadSubscription(); }} />

      {/* سجل الاشتراكات */}
      <section className="sheet" aria-labelledby="history-title">
        <h2 id="history-title" className="sheet-pad text-base font-bold text-ink">اشتراكاتك السابقة</h2>
        {sub.invoices && sub.invoices.length > 0 ? (
          <ul className="border-t border-rule divide-y divide-rule">
            {sub.invoices.map((inv) => (
              <li key={inv.id} className="px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm font-medium text-ink tabular">
                    {inv.amount} ج.م، {subscriptionPaymentText(inv)}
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
