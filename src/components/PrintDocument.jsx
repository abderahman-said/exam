import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * مستند مسموح بطباعته. الطباعة ممنوعة في الموقع كله (index.css) لحماية الامتحانات،
 * وطول ما المكوّن ده معروض يتطبع محتواه هو بس، وليس الصفحة اللي وراه.
 * لا تضع فيه نص الأسئلة أو الإجابات النموذجية.
 */
export default function PrintDocument({ children }) {
  useEffect(() => {
    document.body.classList.add('printing-document');
    return () => document.body.classList.remove('printing-document');
  }, []);

  return createPortal(
    <div className="print-document text-right text-ink" dir="rtl" aria-hidden="true">{children}</div>,
    document.body
  );
}
