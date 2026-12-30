import React, { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import Modal, { ModalHeader } from './Modal';
import TransferPaymentForm, { PendingReceipt, pendingReceipt } from './TransferPaymentForm';
import { subscriptionAPI } from '../services/api';
import { papersLabel } from '../utils/arabicCount';
import { createPaperPackWhatsAppLink } from '../utils/whatsapp';

/** رصيد تصحيح الورق. null: لسه بيتحمّل أو مااتحمّلش، والتصحيح بيمشي عادي من غيره */
export function usePaperBalance() {
  const [balance, setBalance] = useState(null);
  const refresh = useCallback(() => subscriptionAPI.getPaperBalance()
    .then(({ data }) => { setBalance(data); return data; })
    .catch(() => null), []);

  // الأدمن ممكن يضيف الورق والمدرس بيكلّمه على واتساب، فلما يرجع للصفحة يلاقي رصيده
  useEffect(() => {
    refresh();
    const onReturn = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onReturn);
    return () => document.removeEventListener('visibilitychange', onReturn);
  }, [refresh]);
  return [balance, refresh];
}

export const canBuyPack = (balance) => Boolean(balance?.paperPack) && !balance.overLimit;

/** زرار واحد: يشتري ورق، أو يروح للباقات لو الورق مش معروض أو مش هيفيده */
export function MorePapersButton({ balance, onBuy, onSubscribe, className = 'btn-outline btn-sm' }) {
  const pack = canBuyPack(balance) && balance.paperPack;
  return (
    <button type="button" onClick={pack ? onBuy : onSubscribe} className={className}>
      {pack ? `زوّد ${papersLabel(pack.studentCount)} بـ ${pack.amount.toLocaleString('en')} ج.م` : 'شوف الباقات'}
    </button>
  );
}

/** سطر الرصيد فوق التصحيح، قبل ما المدرس يصوّر */
export default function PaperBalance({ balance, onBuy, onSubscribe }) {
  if (!balance) return null;
  const { left, packLeft, monthly, overLimit } = balance;
  const details = [
    monthly.limit > 0 && `${monthly.left} من ${monthly.limit} ${monthly.isTrial ? 'في التجربة' : 'الشهر ده'}`,
    packLeft > 0 && `${packLeft} من ورق اشتريته ومابينتهيش`
  ].filter(Boolean).join('، و');

  return (
    <section aria-label="رصيد التصحيح" className="sheet mb-5 max-w-3xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm text-ink-700" role="status">
          رصيد التصحيح: <strong className={`font-bold tabular ${left === 0 || overLimit ? 'text-pen' : 'text-ink'}`}>{left === 0 ? 'خلص' : papersLabel(left)}</strong>
        </p>
        <p className="text-xs text-ink-500 tabular">
          {overLimit ? 'عدد طلابك أكبر من باقتك، فالتصحيح مقفول لحد ما ترقّيها.' : <>{details && `${details}. `}البابل شيت المطبوع من هنا مش بيتخصم.</>}
        </p>
      </div>
      <MorePapersButton balance={balance} onBuy={onBuy} onSubscribe={onSubscribe} />
    </section>
  );
}

/** شراء باقة ورق من غير ما يسيب الصفحة، فالصور اللي اختارها بتفضل مكانها */
export function PaperPackModal({ onClose, onPaid }) {
  const [sub, setSub] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => subscriptionAPI.get()
    .then(({ data }) => { setSub(data.subscription); setFailed(false); })
    .catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);

  const pack = sub?.paperPack;
  const waiting = sub?.paymentChannel === 'TRANSFER' && pendingReceipt(sub);
  return (
    <Modal onClose={onClose} label="زوّد ورق" className="sm:max-w-md space-y-5">
      <ModalHeader
        title={pack ? `زوّد ${papersLabel(pack.studentCount)}` : 'زوّد ورق'}
        description="لتصحيح ورق الطلبة بخط الإيد. بيتستخدم بعد رصيد الشهر، ومابينتهيش بآخر الشهر."
        onClose={onClose}
      />
      {!sub && !failed && <div role="status" aria-label="بيتحمّل" className="skeleton h-32 w-full rounded-lg" />}
      {failed && (
        <div role="alert" className="note note-pen flex flex-wrap items-center justify-between gap-2">
          <span>بيانات الدفع ماظهرتش. راجع النت.</span>
          <button type="button" onClick={load} className="btn-outline btn-sm">جرّب تاني</button>
        </div>
      )}
      {waiting && <PendingReceipt sub={sub} payment={waiting} />}
      {sub && !waiting && !pack && <p className="note note-warn">باقة الورق مش متاحة دلوقتي.</p>}
      {pack && !waiting && (
        <>
          <p className="flex items-baseline justify-between gap-3 rounded-lg bg-paper p-4">
            <span className="text-sm text-ink-700">{papersLabel(pack.studentCount)}</span>
            <strong className="text-xl font-bold text-ink tabular">{pack.amount.toLocaleString('en')} ج.م</strong>
          </p>
          {sub.paymentChannel === 'TRANSFER' ? (
            <TransferPaymentForm sub={sub} plan={pack} onPaid={async () => { await load(); onPaid(); }} />
          ) : sub.whatsappNumber ? (
            <div className="space-y-2">
              <a href={createPaperPackWhatsAppLink(sub, pack)} target="_blank" rel="noreferrer" className="btn-primary btn-lg w-full">
                <MessageCircle className="w-5 h-5" />
                اطلبها على واتساب
              </a>
              <p className="text-xs text-ink-500 text-center">هتفتح رسالة جاهزة. ابعتها، وهنرد عليك بطريقة الدفع ونضيف الورق لرصيدك. الصور اللي اخترتها هتفضل هنا طول ما الصفحة مفتوحة.</p>
            </div>
          ) : (
            <p className="note note-warn">رقم واتساب الاشتراكات لسه ماتضافش. كلّم إدارة المنصة علشان تزوّد ورق.</p>
          )}
        </>
      )}
    </Modal>
  );
}
