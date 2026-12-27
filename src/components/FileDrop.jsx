import React from 'react';

/** اختيار ملف أو صورة: مساحة كبيرة للضغط، وبتشتغل من الكيبورد */
export default function FileDrop({ icon: Icon, inputRef, accept, title, hint, onFile, onChange }) {
  return (
    <label className="flex items-center gap-4 rounded-lg border border-dashed border-ink-400 px-4 py-5 cursor-pointer hover:bg-paper focus-within:ring-2 focus-within:ring-grade transition-colors">
      <Icon className="w-6 h-6 text-ink-500 shrink-0" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink truncate">{title}</span>
        <span className="block text-xs text-ink-500">{hint}</span>
      </span>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={onChange || ((e) => {
          if (e.target.files && e.target.files[0]) onFile(e.target.files[0]);
        })}
      />
    </label>
  );
}
