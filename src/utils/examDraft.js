/**
 * مسودة الامتحان على جهاز المدرس. IndexedDB مش localStorage، لأن الورقة ورسومات الأسئلة أكبر من مساحته.
 * لكل مدرس مسودة واحدة. الملفات في خانة لوحدها، علشان ماتتكتبش من الأول مع كل حرف
 */
const STORE = 'drafts';

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('kontrol-drafts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// الاتصال بيفضل مفتوح: وقت قفل الصفحة مفيش وقت نفتحه من الأول، فالكتابة لازم تبدأ في نفس اللحظة
let connection = null;

function runOn(db, mode, work) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
    if (mode === 'readwrite') tx.commit?.();
  });
}

async function run(mode, work) {
  if (connection) {
    try { return await runOn(connection, mode, work); } catch (err) {
      if (err?.name !== 'InvalidStateError') throw err;
      connection = null; // المتصفح قفله
    }
  }
  const db = await open();
  db.onclose = () => { connection = null; };
  connection = db;
  return runOn(db, mode, work);
}

/** من غير رقم المدرس مابنحفظش، علشان مسودة مدرس ماتفتحش عند غيره على نفس الجهاز */
export function draftOwner() {
  try { return JSON.parse(localStorage.getItem('teacher_user'))?.id || null; } catch { return null; }
}

export const saveDraft = (owner, form) => run('readwrite', (store) => { store.put({ ...form, savedAt: Date.now() }, `form:${owner}`); });

export const saveDraftFiles = (owner, files) => run('readwrite', (store) => { store.put(files, `files:${owner}`); });

export async function loadDraft(owner) {
  const form = await run('readonly', (store) => store.get(`form:${owner}`));
  if (!form) return null;
  const files = await run('readonly', (store) => store.get(`files:${owner}`)).catch(() => null);
  return { form, files: files || [] };
}

export const clearDraft = (owner) => run('readwrite', (store) => {
  store.delete(`form:${owner}`);
  store.delete(`files:${owner}`);
});
