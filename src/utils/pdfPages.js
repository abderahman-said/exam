import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { canvasToJpeg, newCanvas } from './image';

GlobalWorkerOptions.workerSrc = workerUrl;

// ملفات القارئ المساعدة (خطوط، وفك ضغط الصور الممسوحة) بينسخها vite.config.js
const assets = (dir) => new URL(`/pdfjs/${dir}/`, window.location.origin).href;

const PAGE_SIDE = 1600;

/** كل صفحة في الـ PDF لصورة JPEG. الملف بيتحمّل وقت الحاجة بس (شوف paper.js) */
export async function pdfToJpegs(file, { maxPages, totalBytes, pageBytes = Infinity, pageSide = PAGE_SIDE, tooManyPages }) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: assets('wasm'),
    standardFontDataUrl: assets('standard_fonts'),
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > maxPages) throw tooManyPages(pdf.numPages);

    const pages = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: pageSide / Math.max(size.width, size.height) });
      const canvas = newCanvas(viewport.width, viewport.height);
      // print: الرسم مايقفش لو المدرس راح لتاب تاني
      await page.render({ canvas, viewport, intent: 'print' }).promise;
      pages.push(await canvasToJpeg(canvas, Math.min(pageBytes, totalBytes / pdf.numPages), `page-${n}.jpg`));
      page.cleanup();
    }
    return pages;
  } finally {
    task.destroy();
  }
}
