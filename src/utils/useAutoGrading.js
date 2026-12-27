import { useEffect, useRef } from 'react';
import { examsAPI } from '../services/api';

const EVERY_MS = 20 * 1000;
const GIVE_UP_MS = 10 * 60 * 1000;

/** طول ما فيه إجابات بتتصحّح لوحدها، بنطلب من السيرفر يكمّلها وبنحدّث النتيجة قدام الطالب */
export function useAutoGrading(attemptId, autoGrading, onUpdate) {
  const update = useRef(onUpdate);
  useEffect(() => { update.current = onUpdate; });
  const active = Boolean(attemptId) && autoGrading > 0;

  useEffect(() => {
    if (!active) return undefined;
    const startedAt = Date.now();
    let stopped = false;
    let timer = null;
    const ask = async () => {
      try {
        const { data } = await examsAPI.retryGrading(attemptId);
        if (!stopped) update.current(data);
      } catch { /* النت أو السيرفر واقف: هنجرّب تاني بعد شوية */ }
      if (!stopped && Date.now() - startedAt < GIVE_UP_MS) timer = setTimeout(ask, EVERY_MS);
    };
    ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [attemptId, active]);
}

/** الكلام اللي بيظهر مكان الدرجة لما تكون ناقصة */
export const gradingLabel = ({ autoGrading }) => (autoGrading > 0 ? 'جاري التصحيح' : 'مستنية المدرس');
