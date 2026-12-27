import { fileToJpeg } from './image';

const MAX_PAGES = 20; // نفس حد السيرفر
const MAX_FILE_BYTES = 50 * 1024 * 1024;
// كل الصفحات بتتبعت مع الأسئلة ورسوماتها في طلب واحد
const TOTAL_BYTES = 2.8 * 1024 * 1024;

/** خطأ رسالته مكتوبة للمدرس */
class PaperError extends Error {}

export const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

/**
 * ورقة الأسئلة لصور صفحاتها. الطالب بيشوف صور مش PDF،
 * لأن متصفح الموبايل مابيعرضش الـ PDF جوه الصفحة
 */
export async function paperToPages(file) {
  if (file.size > MAX_FILE_BYTES) throw new PaperError('الملف أكبر من 50 ميجا. ارفع ملف أصغر.');

  if (!isPdf(file)) {
    try {
      return [await fileToJpeg(file, { maxSide: 2000, maxBytes: 1024 * 1024, name: 'page-1.jpg' })];
    } catch {
      throw new PaperError('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.');
    }
  }

  try {
    const { pdfToJpegs } = await import('./pdfPages');
    return await pdfToJpegs(file, {
      maxPages: MAX_PAGES,
      totalBytes: TOTAL_BYTES,
      tooManyPages: (count) => new PaperError(`الملف فيه ${count} صفحة، والحد ${MAX_PAGES}. قسّمه على أكتر من امتحان.`),
    });
  } catch (err) {
    if (err instanceof PaperError) throw err;
    console.error('PDF conversion failed:', err);
    if (err?.name === 'PasswordException') throw new PaperError('ملف الـ PDF عليه كلمة سر. شيلها وارفعه تاني.');
    throw new PaperError('مقدرناش نفتح ملف الـ PDF. جرّب ملف تاني، أو صوّر الورقة.');
  }
}
