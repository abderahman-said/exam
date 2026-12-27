import { fileToJpeg } from './image';

const MAX_PAGES = 20; // نفس حد السيرفر
const MAX_FILE_BYTES = 50 * 1024 * 1024;
// كل الصفحات بتتبعت مع الأسئلة ورسوماتها في طلب واحد
const TOTAL_BYTES = 2.8 * 1024 * 1024;
const PHOTO_BYTES = 1024 * 1024;
// نسخة القراءة والقص: كل صفحة في طلب لوحدها، فبتبقى أوضح علشان الرموز الصغيرة والرسومات
const SCAN = { side: 2400, bytes: 2.4 * 1024 * 1024 };

/** خطأ رسالته مكتوبة للمدرس */
class PaperError extends Error {}

const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

const tooManyPages = (count) => new PaperError(`الورقة فيها ${count} صفحة، والحد ${MAX_PAGES}. قسّمها على أكتر من امتحان.`);

async function toPages(files, { photo, pdf }) {
  if (files.some((file) => file.size > MAX_FILE_BYTES)) throw new PaperError('الملف أكبر من 50 ميجا. ارفع ملف أصغر.');
  const pages = [];
  for (const file of files) {
    if (isPdf(file)) {
      try {
        const { pdfToJpegs } = await import('./pdfPages');
        pages.push(...await pdfToJpegs(file, { maxPages: MAX_PAGES, tooManyPages, ...pdf }));
      } catch (err) {
        if (err instanceof PaperError) throw err;
        console.error('PDF conversion failed:', err);
        if (err?.name === 'PasswordException') throw new PaperError('ملف الـ PDF عليه كلمة سر. شيلها وارفعه تاني.');
        throw new PaperError('مقدرناش نفتح ملف الـ PDF. جرّب ملف تاني، أو صوّر الورقة.');
      }
    } else {
      try {
        pages.push(await fileToJpeg(file, { ...photo, name: `page-${pages.length + 1}.jpg` }));
      } catch {
        throw new PaperError('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.');
      }
    }
    if (pages.length > MAX_PAGES) throw tooManyPages(pages.length);
  }
  return pages;
}

/**
 * ورقة الأسئلة (صور أو PDF) لصور صفحاتها بالترتيب. الطالب بيشوف صور مش PDF،
 * لأن متصفح الموبايل مابيعرضش الـ PDF جوه الصفحة
 */
export async function paperToPages(files) {
  const share = TOTAL_BYTES / files.length;
  return toPages(files, { photo: { maxSide: 2000, maxBytes: Math.min(PHOTO_BYTES, share) }, pdf: { totalBytes: share } });
}

/** نفس الصفحات بنفس الترتيب، بجودة أعلى لقراءة الأسئلة وقص الرسومات */
export const paperToScans = (files) => toPages(files, {
  photo: { maxSide: SCAN.side, maxBytes: SCAN.bytes },
  pdf: { totalBytes: Infinity, pageBytes: SCAN.bytes, pageSide: SCAN.side },
});
