import React, { useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { BACKEND_URL } from '../services/api';

/** ورقة الأسئلة قدام الطالب: صور الصفحات تحت بعض، وبتتكبّر من غير ما يخرج من الامتحان */
export default function ExamPaper({ pages }) {
  const [zoomed, setZoomed] = useState(false);
  const Icon = zoomed ? ZoomOut : ZoomIn;

  return (
    <>
      <div className="h-full overflow-auto overscroll-contain bg-ink-100" tabIndex={0} role="region" aria-label="صفحات ورقة الأسئلة">
        <div className={`space-y-2 ${zoomed ? 'w-[200%]' : 'w-full'}`}>
          {pages.map((url, i) => <Page key={url} url={url} label={`صفحة ${i + 1} من ${pages.length}`} />)}
        </div>
      </div>
      <button type="button" onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed} className="btn-outline absolute bottom-3 left-3 z-20 shadow-lg">
        <Icon className="w-4 h-4" />
        {zoomed ? 'صغّر' : 'كبّر'}
      </button>
    </>
  );
}

function Page({ url, label }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="bg-white px-4 py-10 text-center">
        <p className="text-sm text-ink-700">{label} ماظهرتش. راجع النت.</p>
        <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className="btn-outline mt-3">جرّب تاني</button>
      </div>
    );
  }
  return (
    <img
      src={`${BACKEND_URL}${url}${attempt ? `?retry=${attempt}` : ''}`}
      alt={label}
      draggable={false}
      onError={() => setFailed(true)}
      className="block w-full min-h-40 bg-white"
    />
  );
}
