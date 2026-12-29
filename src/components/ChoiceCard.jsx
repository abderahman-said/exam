import React from 'react';

/** اختيار من كذا اختيار (radio) على شكل كارت، بيتحرك بينهم بالأسهم من الكيبورد */
export default function ChoiceCard({ name, checked, onChange, title, tag, children }) {
  return (
    <label
      className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-brand ${
        checked ? 'border-brand ring-1 ring-brand' : 'border-rule-strong hover:border-ink-400'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-1.5 w-4 h-4 shrink-0" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">
          {title}{' '}
          {tag && <span className="mr-2 text-xs font-medium text-brand-700">{tag}</span>}
        </span>
        <span className="block mt-0.5 text-xs text-ink-600">{children}</span>
      </span>
    </label>
  );
}
