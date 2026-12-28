import React from 'react';

/** سطر الخصوصية تحت أي فورم بياخد بيانات. بيفتح في صفحة جديدة علشان المكتوب في الفورم مايضيعش */
export default function PrivacyNote({ children }) {
  return (
    <p className="text-xs text-ink-600">
      {children}{' '}
      <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-grade-700 underline underline-offset-4">بياناتك في كنترول</a>
    </p>
  );
}
