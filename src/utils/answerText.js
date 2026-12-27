// إجابة الطالب زي ما بتتكتب في الصفحات. اللي حل على ورقة وصوّرها مالوش كلام مكتوب، بس ماسابش السؤال فاضي
export const answerText = (text, hasPhoto, empty = 'فارغ') => text || (hasPhoto ? 'صورة ورقة الحل' : empty);
