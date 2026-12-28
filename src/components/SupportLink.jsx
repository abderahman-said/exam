import React from 'react';
import { useSupportNumber } from '../utils/publicSettings';

/** رابط واتساب الدعم. طول ما الرقم مش مكتوب في إعدادات الأدمن بيظهر fallback بداله */
export default function SupportLink({ message = '', fallback = null, className, children }) {
  const number = useSupportNumber();
  if (!number) return fallback;
  return (
    <a
      href={`https://wa.me/${number}${message && `?text=${encodeURIComponent(message)}`}`}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}
