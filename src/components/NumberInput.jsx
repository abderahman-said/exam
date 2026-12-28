import React, { useState } from 'react';

/**
 * خانة رقم تقدر تمسحها وتكتب من الأول. onChange بيوصله رقم سليم بس،
 * والخانة الفاضية أو الناقصة بترجع لآخر رقم سليم لما المدرس يسيبها.
 */
export default function NumberInput({ value, onChange, min, max, ...props }) {
  const [draft, setDraft] = useState(null); // اللي بيتكتب دلوقتي، قبل ما يبقى رقم سليم

  const handleChange = (e) => {
    const raw = e.target.value;
    setDraft(raw);
    const n = Number(raw);
    if (raw !== '' && n >= min) onChange(Math.min(n, max));
  };

  return (
    <input
      {...props}
      type="number"
      min={min}
      max={max}
      value={draft ?? value}
      onChange={handleChange}
      onBlur={() => setDraft(null)}
    />
  );
}
