import { formatDeadline } from './examDates';
import { monthLabel, teacherAccounts } from './payments';

/**
 * توليد رابط واتساب لمشاركة نتيجة الامتحان مع ولي الأمر
 */
export function createParentResultWhatsAppLink(parentPhone, studentName, examTitle, score, totalDegree, cheatCount, attemptId) {
  if (!parentPhone) return '#';
  
  // تنظيف رقم الهاتف المصري (010, 011, 012, 015) وتحويله إلى صيغة دولية (2010...)
  let cleanPhone = parentPhone.trim().replace(/[^0-9]/g, '');
  if (cleanPhone.startsWith('0')) {
    cleanPhone = '2' + cleanPhone;
  }

  const percentage = totalDegree > 0 ? Math.round((score / totalDegree) * 100) : 0;
  let statusEmoji = percentage >= 85 ? '🌟 ممتاز جداً' : percentage >= 70 ? '👏 جيد جداً' : percentage >= 50 ? '👍 تم الاجتياز' : '⚠️ يحتاج للمتابعة والمذاكرة';

  let message = `السلام عليكم ورحمة الله وبركاته 🌹%0A` +
    `نود إبلاغ سيادتكم بنتيجة امتحان: *${examTitle}*%0A` +
    `الطالب: *${studentName}*%0A` +
    `الدرجة: *${score} من ${totalDegree}* (${percentage}%)%0A` +
    `التقييم: *${statusEmoji}*%0A`;

  if (cheatCount && cheatCount > 0) {
    message += `⚠️ *ملاحظة النظام:* تم رصد مغادرة صفحة الامتحان أثناء الحل ${cheatCount} مرات.%0A`;
  }

  if (attemptId) {
    const reportUrl = `${window.location.origin}/parent/report/${attemptId}`;
    message += `%0A📄 *رابط التقرير الكامل وشهادة التقدير:*%0A${reportUrl}%0A`;
  }

  message += `%0Aمع تمنياتنا للطالب بالتوفيق والتميز المستمر 📚`;

  return `https://wa.me/${cleanPhone}?text=${message}`;
}

/**
 * توليد رابط واتساب لنشر الامتحان في جروب الدفعة / السنتر
 */
export function createExamShareWhatsAppLink(examTitle, code, durationMins, totalQuestions, endsAt) {
  const message = `📢 *تنبيه هام للطلاب الأعزاء:*%0A` +
    `تم فتح امتحان جديد: *${examTitle}*%0A` +
    `⏱️ مدة الامتحان: *${durationMins} دقيقة*%0A` +
    `📝 عدد الأسئلة: *${totalQuestions} سؤال*%0A` +
    (endsAt ? `📅 آخر موعد للتسليم: *${formatDeadline(endsAt)}*%0A` : '') +
    `%0A` +
    `🔑 كود الدخول الخاص بكم: *${code}*%0A` +
    `يمكنكم الدخول عبر المنصة وبدء الحل الآن فوراً بالتوفيق للجميع! 🎯`;

  return `https://wa.me/?text=${message}`;
}

/**
 * رسالة تذكير بالتجديد من إدارة المنصة للمعلم
 */
export function createRenewalReminderLink(teacher) {
  const ended = new Date(teacher.subscriptionExpiresAt) < new Date();
  const date = new Date(teacher.subscriptionExpiresAt).toLocaleDateString('ar-EG-u-nu-latn');
  const plan = teacher.suggestedPlan;
  const subject = teacher.hasPaid ? 'اشتراكك' : 'شهرك المجاني';
  const lines = [
    `السلام عليكم ${teacher.name}، معاك كَنترول.`,
    ended ? `${subject} خلص يوم ${date}، ونتايج طلابك محفوظة.` : `${subject} بيخلص يوم ${date}.`,
    plan
      ? `باقة لحد ${plan.students} طالب بـ ${plan.price} ج.م في الشهر. تحب نفعّلها لك؟`
      : 'عدد طلابك أكبر من باقاتنا، نتفق على سعر خاص؟',
  ];
  const phone = teacher.phone.replace(/[^0-9]/g, '').replace(/^0/, '20');
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * رسالة اشتراك جاهزة من المعلم لإدارة المنصة. plan = null يعني طلب سعر خاص
 */
export function createSubscriptionWhatsAppLink(sub, plan) {
  const { name, phone, centerName } = sub.teacher;
  const request = !plan
    ? 'عايز سعر خاص لعدد طلاب أكبر من الباقات'
    : `${plan.kind === 'TOPUP' ? 'عايز أرقّي باقتي' : sub.hasPaid ? 'عايز أجدد اشتراكي' : 'عايز أشترك'}: باقة لحد ${plan.students} طالب`;

  const lines = [
    'السلام عليكم، أنا بستخدم كَنترول.',
    request,
    plan && `المبلغ: ${plan.amount} ج.م`,
    `الاسم: ${name}${centerName ? ` (${centerName})` : ''}`,
    `موبايل الحساب: ${phone}`,
    `عدد الطلاب الحالي: ${sub.activeStudentsCount}`,
  ].filter(Boolean);

  return `https://wa.me/${sub.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * تنبيه من المعلم لإدارة المنصة إن إيصال الاشتراك مستني المراجعة
 */
export function createReceiptAlertLink(sub, payment) {
  const lines = [
    'السلام عليكم، بعت إيصال اشتراك على كَنترول ومستني المراجعة.',
    `الاسم: ${sub.teacher.name}`,
    `موبايل الحساب: ${sub.teacher.phone}`,
    `المبلغ: ${payment.amount} ج.م`,
  ];
  return `https://wa.me/${sub.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * تذكير من المعلم لولي الأمر بمصاريف الشهر
 */
export function createFeeReminderLink(student, { month, fee, collection }) {
  const accounts = teacherAccounts(collection);
  const lines = [
    'السلام عليكم ورحمة الله،',
    `مصاريف ${student.name} عن ${monthLabel(month)}: ${fee} ج.م.`,
    ...accounts.map((a) => `${a.label}: ${a.account}`),
    accounts.length > 0 && `بعد التحويل، ارفعوا صورة الإيصال من صفحة المصاريف في حساب الطالب:\n${window.location.origin}/student/login`,
  ].filter(Boolean);
  const phone = student.parentPhone.replace(/[^0-9]/g, '').replace(/^0/, '20');
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
