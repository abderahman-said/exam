// إجابة الطالب زي ما بتتكتب في الصفحات. اللي حل على ورقة وصوّرها مالوش كلام مكتوب، بس ماسابش السؤال فاضي
export const answerText = (text, hasPhoto, empty = 'فارغ') => (text ? showBlanks(text) : (hasPhoto ? 'صورة ورقة الحل' : empty));

// سؤال فيه كذا فراغ: كل فراغ في خانة، وبيتخزنوا كده «11 | 12». الفراغ اللي الطالب سابه بيفضل مكانه
const SEPARATOR = /(?:^|\s)\|(?=\s|$)/;
const showBlanks = (text) => (SEPARATOR.test(text) ? text.split(SEPARATOR).map((p) => p.trim() || 'فاضي').join('، ') : text);

export const splitBlanks = (text, count) => {
  const parts = String(text || '').split(' | ');
  return Array.from({ length: count }, (_, i) => parts[i] || '');
};
export const joinBlanks = (parts) => (parts.some((p) => p.trim()) ? parts.join(' | ') : '');
