import React from 'react';

// المعادلة جوه كلام عربي بتتقلب على الشاشة: 1/R = 1/R1 + 1/R2 بتظهر من اليمين، و3 cm بتظهر cm 3.
// بنعزل كل جزء فيه حروف إنجليزي أو أرقام مع علامة حساب، ونعرضه من الشمال لليمين
const FORMULA = /([(√-]?[A-Za-z0-9Α-Ωα-ωπµ][A-Za-z0-9Α-Ωα-ωπµ\s+\-−*/^=().,×÷·√²³°%<>≤≥±]*[A-Za-z0-9Α-Ωα-ωπµ)²³°%])/g;
const isFormula = (text) => (/[+\-−*/^=×÷·√<>≤≥±]/.test(text) && /[A-Za-z0-9Α-Ωα-ω]/.test(text))
  || (/\d/.test(text) && /[A-Za-zΑ-Ωα-ωµ]/.test(text));

export default function MathText({ children }) {
  return String(children ?? '').split(FORMULA).map((part, i) => (
    i % 2 === 1 && isFormula(part) ? <bdi key={i} dir="ltr">{part}</bdi> : part
  ));
}
