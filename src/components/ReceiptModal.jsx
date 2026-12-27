import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal, { ModalHeader } from './Modal';
import { PAYMENT_METHODS, formatDate } from '../utils/payments';

const REASONS = ['التحويل ماوصلش', 'المبلغ ناقص', 'صورة الإيصال مش واضحة', 'الإيصال ده اتبعت قبل كده'];

/**
 * صورة الإيصال، ومعاها الموافقة أو الرفض بسبب.
 * من غير onApprove و onReject النافذة للعرض بس.
 */
export default function ReceiptModal({ payment, title, description, load, approveLabel, onApprove, onReject, onClose }) {
  const [image, setImage] = useState('');
  const [zoomed, setZoomed] = useState(false);
  const [loadError, setLoadError] = useState('');
  const noImage = payment.hasReceipt === false; // طلب قديم اتبعت برقم العملية بس
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadImage = () => {
    setLoadError('');
    load(payment.id)
      .then((res) => setImage(res.data.image))
      .catch((err) => setLoadError(err.response?.data?.error || 'صورة الإيصال ماتحمّلتش.'));
  };
  useEffect(() => { if (!noImage) loadImage(); }, [payment.id]);

  const run = async (action) => {
    setSaving(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.error || 'ماتحفظش. راجع النت وجرّب تاني.');
      setSaving(false);
    }
  };

  const reject = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('اختار سبب أو اكتبه.');
      return;
    }
    run(() => onReject(reason.trim()));
  };

  return (
    <Modal onClose={onClose} label={title} className="sm:max-w-md space-y-4">
      <ModalHeader title={title} description={description} onClose={onClose} />

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Detail label="المبلغ المطلوب" value={`${payment.amount.toLocaleString()} ج.م`} strong />
        <Detail label="حوّل عن طريق" value={PAYMENT_METHODS[payment.method || payment.paymentMethod]} />
        <Detail label="يوم الإرسال" value={formatDate(payment.createdAt)} />
        {payment.transactionRef && <Detail label="رقم العملية" value={<bdi dir="ltr">{payment.transactionRef}</bdi>} />}
      </dl>

      {payment.reused && (
        <p className="note note-warn flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
          نفس الإيصال أو رقم العملية اتبعت في دفعة تانية. راجع كويس قبل ما توافق.
        </p>
      )}

      {noImage ? (
        <p className="note">الطلب ده اتبعت من غير صورة إيصال.</p>
      ) : image ? (
        <button type="button" onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed} className="block w-full rounded-lg text-center">
          <img src={image} alt="إيصال التحويل" className={`w-full rounded-lg border border-rule bg-ink-100 object-contain ${zoomed ? '' : 'max-h-[46vh]'}`} />
          <span className="mt-1 block text-xs text-ink-500">{zoomed ? 'صغّر الصورة' : 'دوس على الصورة تكبر'}</span>
        </button>
      ) : loadError ? (
        <div className="note note-pen flex items-center justify-between gap-3">
          <p role="alert">{loadError}</p>
          <button type="button" onClick={loadImage} className="btn-outline btn-sm shrink-0">حاول تاني</button>
        </div>
      ) : (
        <div role="status" aria-label="الإيصال بيتحمّل" className="skeleton h-64 w-full" />
      )}

      {error && <p role="alert" className="note note-pen">{error}</p>}

      {rejecting ? (
        <form onSubmit={reject} className="space-y-3">
          <div>
            <label htmlFor="reject-reason" className="field-label">سبب الرفض</label>
            <textarea id="reject-reason" rows={2} maxLength={300} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} className="field" />
            <span className="field-hint">السبب هيظهر للي بعت الإيصال، ويقدر يبعت غيره.</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="أسباب جاهزة">
            {REASONS.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)} aria-pressed={reason === r} className={`${reason === r ? 'btn-ink' : 'btn-outline'} btn-sm`}>{r}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-danger flex-1">{saving ? 'بنرفض…' : 'ارفض الإيصال'}</button>
            <button type="button" onClick={() => { setRejecting(false); setError(''); }} className="btn-outline">رجوع</button>
          </div>
        </form>
      ) : (onApprove || onReject) && (
        <div className="space-y-2">
          {onApprove && <p className="text-sm text-ink-600">اتأكد إن المبلغ وصل حسابك فعلاً. الصورة لوحدها مش كفاية.</p>}
          <div className="flex gap-2">
            {onApprove && (
              <button type="button" disabled={saving || !(image || noImage)} onClick={() => run(onApprove)} className="btn-primary flex-1">
                {saving ? 'بنحفظ…' : approveLabel}
              </button>
            )}
            {onReject && (
              <button type="button" disabled={saving} onClick={() => setRejecting(true)} className="btn-outline">
                {onApprove ? 'ارفض' : 'ارفض الإيصال ده'}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function Detail({ label, value, strong }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className={`break-words tabular ${strong ? 'text-base font-bold text-ink' : 'text-ink'}`}>{value}</dd>
    </div>
  );
}
