import { formatDeadline } from './examDates';
import { monthLabel, teacherAccounts } from './payments';

/** رقم واتساب بالصيغة الدولية، أو null لو الرقم ناقص */
export function whatsappPhone(raw) {
  const digits = String(raw || '')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[^0-9]/g, '')
    .replace(/^00/, '');
  const egyptian = digits.match(/^(?:20)?0?(1[0125]\d{8})$/);
  if (egyptian) return `20${egyptian[1]}`;
  // رقم من بره مصر بكود دولته
  return /^(?!0|20)\d{11,15}$/.test(digits) ? digits : null;
}

/** رسالة نتيجة الامتحان لولي الأمر */
export function parentResultMessage(att, exam) {
  const waiting = att.answers?.some((a) => a.needsReview); // المدرس لسه ماأكّدش كل الدرجات
  const percentage = exam.totalDegree > 0 ? Math.round((att.score / exam.totalDegree) * 100) : 0;
  const rating = percentage >= 85 ? '🌟 ممتاز جداً' : percentage >= 70 ? '👏 جيد جداً' : percentage >= 50 ? '👍 تم الاجتياز' : '⚠️ يحتاج للمتابعة والمذاكرة';

  return [
    'السلام عليكم ورحمة الله وبركاته 🌹',
    `نود إبلاغ سيادتكم بنتيجة امتحان: *${exam.title}*`,
    `الطالب: *${att.studentName}*`,
    `الدرجة: *${att.score} من ${exam.totalDegree}* (${percentage}%)`,
    waiting ? 'دي درجة مبدئية، ولسه فيه إجابات بتتراجع.' : `التقييم: *${rating}*`,
    ...(att.tabSwitchCount > 0 ? [`⚠️ *ملاحظة النظام:* تم رصد مغادرة صفحة الامتحان أثناء الحل ${att.tabSwitchCount} مرات.`] : []),
    '',
    '📄 *رابط التقرير الكامل وشهادة التقدير:*',
    `${window.location.origin}/parent/report/${att.id}`,
    '',
    'مع تمنياتنا للطالب بالتوفيق والتميز المستمر 📚',
  ].join('\n');
}

/** رابط واتساب بنتيجة الطالب. من غير رقم سليم، واتساب بيخلي المدرس يختار ولي الأمر بنفسه */
export function createParentResultWhatsAppLink(att, exam) {
  return `https://wa.me/${whatsappPhone(att.parentPhone) || ''}?text=${encodeURIComponent(parentResultMessage(att, exam))}`;
}

/** ملخص مستوى الطالب لولي الأمر، من ملفه عند المدرس */
export function createStudentSummaryLink({ student, summary, exams, missed }) {
  const last = exams.filter((e) => e.percentage !== null).slice(0, 5);
  const lines = [
    'السلام عليكم ورحمة الله،',
    `ده ملخص مستوى *${student.name}*${student.subject ? ` في ${student.subject}` : ''}:`,
    summary.average === null ? 'لسه مفيش درجات متسجلة.' : `متوسط درجاته: *${summary.average}%*`,
    ...(last.length > 0 ? ['', 'آخر امتحاناته:', ...last.map((e) => `- ${e.title}: ${e.score} من ${e.totalDegree} (${e.percentage}%)`)] : []),
    ...(missed.length > 0 ? ['', 'امتحانات ماحلّهاش:', ...missed.slice(0, 5).map((e) => `- ${e.title}`)] : []),
  ];
  return `https://wa.me/${whatsappPhone(student.parentPhone) || ''}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * توليد رابط واتساب لنشر الامتحان في جروب الدفعة / السنتر
 */
export function createExamShareWhatsAppLink(examTitle, code, durationMins, totalQuestions, endsAt, startsAt) {
  const later = startsAt && new Date(startsAt) > new Date();
  const message = `📢 *تنبيه هام للطلاب الأعزاء:*%0A` +
    `${later ? 'امتحان جديد' : 'تم فتح امتحان جديد'}: *${encodeURIComponent(examTitle)}*%0A` +
    `⏱️ مدة الامتحان: *${durationMins} دقيقة*%0A` +
    `📝 عدد الأسئلة: *${totalQuestions} سؤال*%0A` +
    (later ? `🕒 هيفتح: *${formatDeadline(startsAt)}*%0A` : '') +
    (endsAt ? `📅 آخر موعد للتسليم: *${formatDeadline(endsAt)}*%0A` : '') +
    `%0A` +
    `🔑 كود الدخول الخاص بكم: *${code}*%0A` +
    (later ? `الدخول هيكون من ميعاد الفتح، بالتوفيق للجميع! 🎯` : `يمكنكم الدخول عبر المنصة وبدء الحل الآن فوراً بالتوفيق للجميع! 🎯`);

  return `https://wa.me/?text=${message}`;
}

/**
 * رسالة تذكير بالتجديد من إدارة المنصة للمعلم
 */
export function createRenewalReminderLink(teacher) {
  const ended = new Date(teacher.subscriptionExpiresAt) < new Date();
  const date = new Date(teacher.subscriptionExpiresAt).toLocaleDateString('ar-EG-u-nu-latn');
  const plan = teacher.suggestedPlan;
  const [subject, over, ending] = teacher.hasPaid
    ? ['اشتراكك', 'خلص', 'بيخلص']
    : ['تجربتك المجانية', 'خلصت', 'بتخلص'];
  const lines = [
    `السلام عليكم ${teacher.name}، معاك كَنترول.`,
    ended ? `${subject} ${over} يوم ${date}، ونتايج طلابك محفوظة.` : `${subject} ${ending} يوم ${date}.`,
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

/** طلب باقة ورق زيادة من المعلم لإدارة المنصة */
export function createPaperPackWhatsAppLink(sub, pack) {
  const { name, phone, centerName } = sub.teacher;
  const lines = [
    'السلام عليكم، أنا بستخدم كَنترول.',
    `عايز أزوّد باقة ورق للتصحيح: ${pack.studentCount} ورقة`,
    `المبلغ: ${pack.amount} ج.م`,
    `الاسم: ${name}${centerName ? ` (${centerName})` : ''}`,
    `موبايل الحساب: ${phone}`,
  ];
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
