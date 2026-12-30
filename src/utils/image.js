// السيرفر مابيقبلش طلب أكبر من 4.5 ميجا، وصور الموبايل بتعديه. فكل صورة بتتصغّر هنا قبل ما تتبعت

export function newCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // JPEG بيحوّل الشفافية لأسود
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function drawScaled(source, width, height, scale) {
  const canvas = newCanvas(width * scale, height * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function urlToCanvas(url, maxSide) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const { naturalWidth: w, naturalHeight: h } = img;
  return drawScaled(img, w, h, Math.min(1, maxSide / Math.max(w, h)));
}

async function fileToCanvas(file, maxSide) {
  const url = URL.createObjectURL(file);
  try {
    return await urlToCanvas(url, maxSide);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** صورة JPEG مساحتها في حدود maxBytes: بنقلل الجودة الأول، وبعدها الأبعاد */
export async function canvasToJpeg(canvas, maxBytes, name = 'image.jpg') {
  let current = canvas;
  for (;;) {
    for (const quality of [0.82, 0.7, 0.58]) {
      const blob = await new Promise((resolve) => { current.toBlob(resolve, 'image/jpeg', quality); });
      if (!blob) throw new Error('canvas.toBlob failed');
      const smallest = quality === 0.58 && Math.max(current.width, current.height) < 800;
      if (blob.size <= maxBytes || smallest) return new File([blob], name, { type: 'image/jpeg' });
    }
    current = drawScaled(current, current.width, current.height, 0.8);
  }
}

/** جزء من صورة صفحة. box = [ymin, xmin, ymax, xmax] من 0 لـ 1000 */
export async function cropImage(file, [top, left, bottom, right], maxSide = 1400) {
  const page = await fileToCanvas(file, Infinity);
  const part = { x: left / 1000 * page.width, y: top / 1000 * page.height, w: (right - left) / 1000 * page.width, h: (bottom - top) / 1000 * page.height };
  const scale = Math.min(1, maxSide / Math.max(part.w, part.h));
  const canvas = newCanvas(part.w * scale, part.h * scale);
  canvas.getContext('2d').drawImage(page, part.x, part.y, part.w, part.h, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

const FIGURE_SIZES = [[1000, 0.75], [900, 0.65], [720, 0.6], [560, 0.55]];

/** رسومات الأسئلة بتتبعت جوه الطلب نفسه: بنصغّرهم لحد ما كلهم يدخلوا في maxChars */
export async function fitFigures(images, maxChars) {
  let fitted = images;
  for (const [side, quality] of FIGURE_SIZES) {
    const done = new Map(); // كذا سؤال على نفس الرسمة
    fitted = await Promise.all(images.map((image) => {
      if (!image || (side === 1000 && image.length < 150_000)) return image;
      if (!done.has(image)) done.set(image, urlToCanvas(image, side).then((canvas) => canvas.toDataURL('image/jpeg', quality)));
      return done.get(image);
    }));
    if (fitted.reduce((sum, image) => sum + (image?.length || 0), 0) <= maxChars) break;
  }
  return fitted;
}

/** صور ورقة بتتحفظ مع نتيجة الطالب: أصغر من صور التصحيح، والخط لسه بيتقرا */
export async function fitPhotos(images, maxChars = 3 * 1024 * 1024) {
  let fitted = [];
  for (const [side, quality] of [[1500, 0.7], [1300, 0.6], [1000, 0.55]]) {
    fitted = await Promise.all(images.map(async (image) => (await urlToCanvas(image, side)).toDataURL('image/jpeg', quality)));
    if (fitted.reduce((sum, image) => sum + image.length, 0) <= maxChars) break;
  }
  return fitted;
}

/** صورة من الجهاز لملف JPEG صغير جاهز للرفع. بترمي خطأ لو الملف مش صورة بيفتحها المتصفح */
export async function fileToJpeg(file, { maxSide = 1800, maxBytes = 900 * 1024, name } = {}) {
  return canvasToJpeg(await fileToCanvas(file, maxSide), maxBytes, name);
}

/** زي fileToJpeg، بس بترجع data URL للطلبات اللي بتتبعت JSON */
export async function fileToSheetImage(file, maxSide = 2000, quality = 0.85) {
  return (await fileToCanvas(file, maxSide)).toDataURL('image/jpeg', quality);
}

/** صفحات ورقة واحدة في طلب واحد: لو مجموعهم أكبر من اللي السيرفر بيقبله بنصغّرهم */
export async function fitInRequest(images, maxChars = 4 * 1024 * 1024) {
  if (images.reduce((sum, image) => sum + image.length, 0) <= maxChars) return images;
  return Promise.all(images.map(async (image) => (await urlToCanvas(image, 1800)).toDataURL('image/jpeg', 0.7)));
}
