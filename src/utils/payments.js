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
