/*
  رقم لطلب «انشر الامتحان»: لو النت قطع قبل ما الرد يوصل والمدرس جرّب تاني بنفس المحتوى، بيتبعت نفس الرقم
  فالسيرفر يرجّع الامتحان اللي اتعمل بدل ما يعمل واحد تاني. متخزّن علشان يعيش بعد تحديث الصفحة.
*/
const memory = {};
const read = (key) => {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return memory[key]; }
};
const write = (key, value) => {
  memory[key] = value;
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* التخزين مقفول: الذاكرة تكفي */ }
};

// بصمة قصيرة للمحتوى (cyrb53)، علشان الأسئلة بصورها ماتتخزّنش كاملة
function fingerprint(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${text.length}-${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}`;
}

// randomUUID مش موجودة في متصفحات الموبايل القديمة
const uuid = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (
  (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)
));

/** نفس الرقم طول ما المحتوى زي ما هو. content: نص، أو FormData */
export function requestIdFor(name, content) {
  const text = typeof content === 'string'
    ? content
    : JSON.stringify([...content].map(([key, value]) => [key, typeof value === 'string' ? value : value.size]));
  const key = `request:${name}`;
  const print = fingerprint(text);
  const last = read(key);
  if (last?.print === print) return last.id;
  const id = uuid();
  write(key, { print, id });
  return id;
}

/** الطلب نجح: اللي بعده امتحان جديد حتى لو بنفس المحتوى */
export function forgetRequest(name) {
  delete memory[`request:${name}`];
  try { sessionStorage.removeItem(`request:${name}`); } catch { /* مفيش تخزين */ }
}
