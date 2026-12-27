import { useState } from 'react';

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
};

export const SKIPPED = 'skip';

/**
 * مين رسالته اتفتحت: { [attemptId]: الدرجة وقتها أو SKIPPED }.
 * محفوظة على الجهاز، لأن الموبايل ممكن يقفل الصفحة والمدرس في واتساب.
 */
export function useSentResults(examId) {
  const key = `sent_results_${examId}`;
  const [sent, setSent] = useState(() => read(key));

  const mark = (attemptId, value) => {
    const next = { ...sent, ...read(key), [attemptId]: value };
    setSent(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch { /* التخزين مقفول: نكمّل من غير حفظ */ }
  };

  return [sent, mark];
}
