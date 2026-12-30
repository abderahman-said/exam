import React from 'react';
import { BACKEND_URL } from '../services/api';

/** صور ورقة الطالب المحفوظة مع نتيجته. كل صورة بتفتح بالحجم الكامل */
export default function PaperPhotos({ photos, studentName, className = '' }) {
  if (!photos?.length) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`} aria-label={`صور ورقة ${studentName}`}>
      {photos.map((url, i) => (
        <li key={url}>
          <a href={`${BACKEND_URL}${url}`} target="_blank" rel="noopener noreferrer" title="افتح الصورة بالحجم الكامل">
            <img src={`${BACKEND_URL}${url}`} alt={`ورقة ${studentName}، صفحة ${i + 1}`} loading="lazy" className="h-32 w-auto rounded-lg border border-rule object-contain" />
          </a>
        </li>
      ))}
    </ul>
  );
}
