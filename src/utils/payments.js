import { papersLabel, studentsLabel } from './arabicCount';

export const PAYMENT_METHODS = {
  WHATSAPP: 'واتساب',
  INSTAPAY: 'انستاباي',
  VODAFONE_CASH: 'فودافون كاش',
  CASH: 'كاش',
  EXEMPT: 'معفي',
};

export const formatDate = (date) => (date ? new Date(date).toLocaleDateString('ar-EG-u-nu-latn') : '-');

/** "2027-01" تبقى «يناير 2027» */
export function monthLabel(month) {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1, 15)).toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** حسابات المعلم اللي الطالب يقدر يحوّل عليها */
export const teacherAccounts = (teacher) => [
  teacher.instapayHandle && { method: 'INSTAPAY', label: 'انستاباي', account: teacher.instapayHandle },
  teacher.vodafoneCash && { method: 'VODAFONE_CASH', label: 'فودافون كاش', account: teacher.vodafoneCash },
].filter(Boolean);

/** الموقع نزل قبل السيرفر، أو جداول الدفع لسه ماتعملتش */
export const paymentsNotReady = (err) => err.response?.status === 404 || Boolean(err.response?.data?.notReady);

/** نوع دفعة المعلم للمنصة: باقة ورق (periodMonths = -1)، أو ترقية (0)، أو اشتراك شهر */
export function subscriptionPaymentText({ periodMonths, studentCount }) {
  if (periodMonths === -1) return `باقة ورق، ${papersLabel(studentCount)}`;
  return periodMonths === 0 ? `ترقية بـ ${studentsLabel(studentCount)}` : `اشتراك شهر، ${studentsLabel(studentCount || 30)}`;
}
