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
    return `${sub.hasPaid ? 'اشتراكك خلص' : 'تجربتك المجانية خلصت'} يوم ${formatDate(sub.expiresAt)}. حسابك شغال لحد ${formatDate(sub.graceEndsAt)}، ${sub.hasPaid ? 'جدّد' : 'اشترك'} قبلها علشان التصحيح مايقفش.`;
  }
  if (sub.trialOffer) {
    return `تقدر تجرّب كل المميزات ${daysLabel(sub.trialOffer.days)} مجاناً، لحد ${studentsLabel(sub.trialOffer.students)}.`;
  }
  if (sub.isFree) {
    return sub.activeStudentsCount > sub.studentLimit
      ? `${sub.isExpired && !sub.hasPaid ? 'تجربتك المجانية خلصت. ' : ''}حسابك على الباقة المجانية (${studentsLabel(sub.studentLimit)})، وعندك ${studentsLabel(sub.activeStudentsCount)}. اختار باقة علشان تكمّل امتحانات وتصحيح. نتايجك محفوظة.`
      : null;
  }
  if (sub.daysLeft !== null && sub.daysLeft <= NOTICE_DAYS) {
    return `${sub.hasPaid ? 'باقتك' : 'تجربتك المجانية'} بتخلص يوم ${formatDate(sub.expiresAt)} (باقي ${daysLabel(sub.daysLeft)}). لو ${sub.hasPaid ? 'جدّدت' : 'اشتركت'} دلوقتي، الأيام الباقية مش بتضيع.`;
  }
  if (sub.isTrial) {
    return `تجربتك المجانية شغالة لحد ${formatDate(sub.expiresAt)}: كل المميزات، ولحد ${studentsLabel(sub.studentLimit)}.`;
  }
  return null;
}

// خبر مش تنبيه: التجربة لسه في أولها أو لسه مابدأتش
const isCalm = (sub) => Boolean(sub.trialOffer) || (sub.isTrial && !sub.inGrace && sub.daysLeft > NOTICE_DAYS);

/** تنبيه في لوحة المعلم قبل ما الباقة تخلص، وبعدها */
export default function RenewalNotice({ onRenew }) {
  const [sub, setSub] = useState(null);

  useEffect(() => {
    // تنبيه إضافي: لو ماتحمّلش، اللوحة تفضل شغالة من غيره
    subscriptionAPI.get().then((res) => setSub(res.data.subscription)).catch(() => {});
  }, []);

  const text = sub && noticeFor(sub);
  if (!text) return null;
  const calm = isCalm(sub) && sub.invoices?.[0]?.status !== 'REJECTED';

  return (
    <div role="status" className={`note ${calm ? '' : 'note-warn'} mb-6 flex flex-col sm:flex-row sm:items-center gap-3`}>
      <p className="flex items-start gap-2 flex-1">
        {!calm && <AlertTriangle className="w-4 h-4 shrink-0 mt-1" />}
        {text}
      </p>
      <button type="button" onClick={onRenew} className="btn-ink btn-sm self-start sm:self-auto shrink-0">
        {sub.invoices?.[0]?.status === 'REJECTED' ? 'ابعت إيصال جديد' : sub.hasPaid ? 'جدّد الاشتراك' : sub.trialOffer ? 'تفاصيل التجربة' : calm ? 'شوف الباقات' : 'اختار باقتك'}
      </button>
    </div>
  );
}
