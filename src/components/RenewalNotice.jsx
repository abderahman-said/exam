import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { subscriptionAPI } from '../services/api';
import { daysLabel, studentsLabel } from '../utils/arabicCount';

const NOTICE_DAYS = 7;
const formatDate = (date) => new Date(date).toLocaleDateString('ar-EG-u-nu-latn');

function noticeFor(sub) {
  const [last] = sub.invoices || [];
  if (last?.status === 'PENDING') return null; // دفع خلاص، وحالة الإيصال ظاهرة في صفحة الاشتراك
  if (last?.status === 'REJECTED' && last.hasReceipt) {
    return `إيصال اشتراكك اترفض${last.adminNotes ? `: ${last.adminNotes}` : ''}. ابعت إيصال جديد علشان الباقة تتفعّل.`;
  }
  if (sub.inGrace) {
    return `${sub.hasPaid ? 'اشتراكك' : 'شهرك المجاني'} خلص يوم ${formatDate(sub.expiresAt)}. حسابك شغال لحد ${formatDate(sub.graceEndsAt)}، جدّد قبلها علشان التصحيح مايقفش.`;
  }
  if (sub.isFree) {
    return sub.activeStudentsCount > sub.studentLimit
      ? `حسابك على الباقة المجانية (${studentsLabel(sub.studentLimit)})، وعندك ${studentsLabel(sub.activeStudentsCount)}. اختار باقة علشان تكمّل امتحانات وتصحيح. نتايجك محفوظة.`
      : null;
  }
  if (sub.daysLeft !== null && sub.daysLeft <= NOTICE_DAYS) {
    return `${sub.hasPaid ? 'باقتك' : 'شهرك المجاني'} ${sub.hasPaid ? 'بتخلص' : 'بيخلص'} يوم ${formatDate(sub.expiresAt)} (باقي ${daysLabel(sub.daysLeft)}). لو جدّدت دلوقتي، الأيام الباقية مش بتضيع.`;
  }
  return null;
}

/** تنبيه في لوحة المعلم قبل ما الباقة تخلص، وبعدها */
export default function RenewalNotice({ onRenew }) {
  const [sub, setSub] = useState(null);

  useEffect(() => {
    // تنبيه إضافي: لو ماتحمّلش، اللوحة تفضل شغالة من غيره
    subscriptionAPI.get().then((res) => setSub(res.data.subscription)).catch(() => {});
  }, []);

  const text = sub && noticeFor(sub);
  if (!text) return null;

  return (
    <div role="status" className="note note-warn mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
      <p className="flex items-start gap-2 flex-1">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-1" />
        {text}
      </p>
      <button type="button" onClick={onRenew} className="btn-ink btn-sm self-start sm:self-auto shrink-0">
        {sub.invoices?.[0]?.status === 'REJECTED' ? 'ابعت إيصال جديد' : sub.hasPaid ? 'جدّد الاشتراك' : 'اختار باقتك'}
      </button>
    </div>
  );
}
