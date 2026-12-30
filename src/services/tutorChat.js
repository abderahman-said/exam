import { API_BASE } from './api';

/** خطأ بنفس شكل أخطاء axios، فالشاشة بتقرا الاتنين بطريقة واحدة */
const failure = (status, data) => Object.assign(new Error(data?.error || `tutor chat ${status}`), { response: { status, data } });

/**
 * سؤال لمستر كَنترول. onText(الرد لحد دلوقتي) بتتنادى مع كل حتة بتوصل.
 * بترجّع { reply, remaining, saved }. axios مابيعرفش يقرا الرد وهو بيوصل، فده بـ fetch
 */
export async function streamTutorChat(request, { onText, signal }) {
  const res = await fetch(`${API_BASE}/student/ai-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('student_token')}` },
    body: JSON.stringify({ ...request, stream: true }),
    signal,
  });
  if (!res.headers.get('content-type')?.includes('ndjson')) {
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.reply) throw failure(res.status, data);
    return { reply: data.reply, remaining: data.remainingQuota, saved: Boolean(data.saved) };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let reply = '';
  let result = null;
  const read = (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.error) throw failure(503, event);
    if (event.start) reply = '';
    if (event.text) reply += event.text;
    if (event.done) result = { remaining: event.remainingQuota, saved: Boolean(event.saved) };
  };
  for (;;) {
    const { done, value } = await reader.read();
    const lines = (pending + (done ? decoder.decode() : decoder.decode(value, { stream: true }))).split('\n');
    pending = done ? '' : lines.pop();
    lines.forEach(read);
    if (reply) onText(reply);
    if (done) break;
  }
  // النت قطع في النص: الرد الناقص مايتعرضش على إنه كامل
  if (!result || !reply.trim()) throw new Error('tutor reply was cut');
  return { reply: reply.trim(), ...result };
}

// المحادثة بتفضل لو الصفحة اتحدّثت، وبتتمسح لما الطالب يقفل التبويب أو يخرج من حسابه
const STORE = 'tutor_chat';
const MAX_KEPT = 40;

export const forgetTutorChat = () => sessionStorage.removeItem(STORE);

export function savedTutorChat(studentId) {
  try {
    const { owner, messages } = JSON.parse(sessionStorage.getItem(STORE)) || {};
    return owner === studentId && Array.isArray(messages) ? messages : [];
  } catch {
    return [];
  }
}

export function keepTutorChat(studentId, messages) {
  if (!studentId) return;
  try {
    // الصور كبيرة على مساحة المتصفح، فبتفضل على الشاشة بس
    const light = messages.slice(-MAX_KEPT).map(({ image, retry, ...m }) => ({
      ...m, hadImage: Boolean(image) || m.hadImage, retry: retry && !retry.image ? retry : null
    }));
    sessionStorage.setItem(STORE, JSON.stringify({ owner: studentId, messages: light }));
  } catch { /* المتصفح مانع التخزين: المحادثة شغالة عادي */ }
}
