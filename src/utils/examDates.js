/** التواريخ في الفورم بتوقيت جهاز المستخدم. toISOString بيرجّع توقيت جرينتش فبيغلّط اليوم والساعة */
const pad = (n) => String(n).padStart(2, '0');

/** قيمة input من نوع date */
export function toDayInput(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** قيمة input من نوع datetime-local */
export function toDateTimeInput(date) {
  const d = new Date(date);
  return `${toDayInput(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** آخر لحظة في اليوم اللي المدرس اختاره، علشان اليوم نفسه يبقى محسوب */
export const endOfDayISO = (day) => new Date(`${day}T23:59:59`).toISOString();

export const daysFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

export const formatDeadline = (date) =>
  new Date(date).toLocaleString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

/** at = null يعني المدرس هو اللي بيظهرها بنفسه */
export const answersWhen = (at) =>
  at ? `الإجابات الصح هتظهر ${formatDeadline(at)}.` : 'الإجابات الصح هتظهر لما المدرس يفتحها.';

/** ومعاها السبب، علشان محدش يفتكر إن الامتحان لسه ماتصحّحش */
export const answersNote = (at) =>
  at
    ? `الإجابات الصح مخفية لأن الامتحان لسه مفتوح لباقي الطلبة. هتظهر لوحدها ${formatDeadline(at)}.`
    : 'الإجابات الصح مخفية لحد ما المدرس يفتحها.';
