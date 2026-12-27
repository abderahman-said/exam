import React from 'react';
import { LETTERS } from '../utils/extraction';
import { hasMathShape } from '../utils/mathText';
import MathText, { MathBlock, optionsDir } from './MathText';

/** الكسور والأسس بتتكتب سطر عادي، فالمدرس يشوف شكلها عند الطالب قبل ما يحفظ */
export default function MathPreview({ question }) {
  const options = question.type === 'MCQ' ? LETTERS.filter((l) => question.options?.[l]) : [];
  if (![question.text, ...options.map((l) => question.options[l])].some(hasMathShape)) return null;
  return (
    <div className="mt-2 rounded-lg bg-paper px-3.5 py-3">
      <p className="text-xs text-ink-500">هتظهر للطالب كده</p>
      <MathBlock className="mt-1 text-sm font-medium text-ink whitespace-pre-line break-words">{question.text}</MathBlock>
      {options.length > 0 && (
        <p dir={optionsDir(question.text, question.options)} className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-700">
          {options.map((l) => (
            <span key={l} className="inline-flex items-center gap-1.5">
              <span className="bubble w-6 h-6 text-xs">{l}</span>
              <MathText>{question.options[l]}</MathText>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
