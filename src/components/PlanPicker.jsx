import React from 'react';
import { answersLabel, studentsLabel } from '../utils/arabicCount';
import { AlertTriangle, MessageCircle } from 'lucide-react';
import { createSubscriptionWhatsAppLink } from '../utils/whatsapp';
import TransferPaymentForm, { PendingReceipt, pendingReceipt } from './TransferPaymentForm';

/** اختيار الباقة الشهرية، ثم إكمال الاشتراك على واتساب، أو بتحويل وإيصال لو الأدمن فعّله */
export default function PlanPicker({ sub, selected, onSelect, onPaid }) {
  const plan = sub.plans.find((p) => p.students === selected);
  const biggest = sub.plans[sub.plans.length - 1];
  const isUpgrade = plan?.kind === 'TOPUP';
  const isSmaller = plan && sub.hasPaid && !sub.isFree && plan.students < sub.studentLimit;

  const waiting = sub.paymentChannel === 'TRANSFER' && pendingReceipt(sub);

  if (waiting) {
    return (
      <section className="sheet p-4 sm:p-6 space-y-4" aria-labelledby="plans-title">
        <h2 id="plans-title" className="text-base font-bold text-ink">إيصالك تحت المراجعة</h2>
        <PendingReceipt sub={sub} payment={waiting} />
      </section>
    );
  }

  return (
    <section className="sheet p-4 sm:p-6 space-y-5" aria-labelledby="plans-title">
      <div>
        <h2 id="plans-title" className="text-base font-bold text-ink">
          {sub.hasPaid ? 'جدّد أو رقّي باقتك' : 'اختار باقتك'}
        </h2>
        <p className="text-sm text-ink-600">
          سعر شهري ثابت حسب عدد طلابك. عندك دلوقتي {studentsLabel(sub.activeStudentsCount)}.
        </p>
      </div>

      <div role="radiogroup" aria-labelledby="plans-title" className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        {sub.plans.map((p) => (
          <button
            key={p.students}
            type="button"
            role="radio"
            aria-checked={selected === p.students}
            disabled={p.tooSmall}
            onClick={() => onSelect(p.students)}
            className={`p-4 rounded-lg border text-right transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              selected === p.students ? 'border-brand ring-1 ring-brand' : 'border-rule bg-white enabled:hover:border-ink-400'
            }`}
          >
            <span className="flex items-center justify-between gap-2 min-h-6">
              <span className="text-sm font-semibold text-ink">لحد {p.students} طالب</span>
              {p.isCurrent && <span className="chip-grade">باقتك</span>}
            </span>
            <span className="mt-2 block font-bold text-xl text-ink tabular">
              {p.price.toLocaleString()} <span className="text-sm font-normal text-ink-500">ج.م / شهر</span>
            </span>
            {p.essays > 0 && <span className="mt-1 block text-xs text-ink-600">تصحيح {answersLabel(p.essays)} مقالي في الشهر</span>}
            {p.tooSmall && <span className="mt-1 block text-xs text-ink-500">أصغر من عدد طلابك</span>}
          </button>
        ))}
      </div>

      {plan && (
        <div className="rounded-lg bg-paper p-4 space-y-4">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <p className="text-sm text-ink-700">
              {isUpgrade
                ? 'ترقية: بتدفع فرق السعر عن المدة الباقية بس'
                : sub.hasPaid ? 'تجديد شهر' : 'اشتراك شهر'}
              <span className="block text-xs text-ink-500 mt-0.5">
                شغالة لحد {new Date(plan.until).toLocaleDateString('ar-EG-u-nu-latn')}، ومن غير تجديد تلقائي
              </span>
            </p>
            <p className="font-bold text-xl text-ink tabular">{plan.amount.toLocaleString()} ج.م</p>
          </div>

          {isSmaller && (
            <p className="text-sm text-warn-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-1" />
              الباقة دي أصغر من الحالية، والسعة هتقل أول ما تتفعّل.
            </p>
          )}

          {sub.paymentChannel === 'TRANSFER' ? (
            <TransferPaymentForm sub={sub} plan={plan} onPaid={onPaid} />
          ) : sub.whatsappNumber ? (
            <div className="space-y-2">
              <a
                href={createSubscriptionWhatsAppLink(sub, plan)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary btn-lg w-full"
              >
                <MessageCircle className="w-5 h-5" />
                {isUpgrade ? 'رقّي على واتساب' : sub.hasPaid ? 'جدّد على واتساب' : 'اشترك على واتساب'}
              </a>
              <p className="text-xs text-ink-500 text-center">
                هتفتح رسالة جاهزة ببيانات الباقة. ابعتها، وهنرد عليك بطريقة الدفع ونفعّل الباقة.
              </p>
            </div>
          ) : (
            <p className="note note-warn">
              رقم واتساب الاشتراكات لسه ماتضافش. كلّم إدارة المنصة علشان تفعّل الباقة.
            </p>
          )}
        </div>
      )}

      {sub.whatsappNumber && (
        <p className="text-sm text-ink-600">
          عندك أكتر من {biggest.students} طالب؟{' '}
          <a href={createSubscriptionWhatsAppLink(sub, null)} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">
            كلّمنا على سعر خاص
          </a>
        </p>
      )}
    </section>
  );
}
