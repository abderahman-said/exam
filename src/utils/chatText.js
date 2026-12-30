// رد الذكاء الاصطناعي بيوصل Markdown. هنا بيتقسم لفقرات وعناوين ونقط وجداول، وLaTeX بيبقى كتابة عادية.
// الرد بيتقري وهو لسه بيتكتب، فأي علامة ناقصة في آخره ماتبوّظش اللي قبلها

const SYMBOLS = {
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡',
  infty: '∞', to: '→', rightarrow: '→', longrightarrow: '→', Rightarrow: '⇒', implies: '⇒', leftrightarrow: '↔', rightleftharpoons: '⇌',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π',
  rho: 'ρ', sigma: 'σ', Sigma: 'Σ', sum: 'Σ', tau: 'τ', phi: 'φ', varphi: 'φ', omega: 'ω', Omega: 'Ω', int: '∫', partial: '∂', angle: '∠',
  perp: '⊥', parallel: '∥', in: '∈', cup: '∪', cap: '∩', circ: '°', degree: '°', therefore: '∴', because: '∵', cdots: '…', ldots: '…', dots: '…',
};
const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';

const side = (value) => (/^[\p{L}\p{N}.]+$/u.test(value.trim()) ? value.trim() : `(${value.trim()})`);

/** «$\frac{V}{R}$» بتبقى «V/R»، وMathText بيرسمها كسر */
export function plainLatex(value) {
  // علامتين $ في نفس السطر معادلة. واحدة لوحدها دولار
  let out = value.replace(/\$\$?([^$\n]+?)\$\$?/g, '$1').replace(/^\s*\$\$\s*$/gm, '');
  if (out.includes('\\')) {
    out = out.replace(/\\[()[\]]/g, '')
      .replace(/\\(?:text|textbf|mathrm|mathbf|boxed|overline|vec|ce)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\(?:left|right|quad|qquad|displaystyle)(?![A-Za-z])|\\[,;!:]/g, ' ');
    for (let i = 0; i < 4; i++) {
      out = out.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, top, bottom) => `${side(top)}/${side(bottom)}`)
        .replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
    }
    out = out.replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°').replace(/\\%/g, '%')
      .replace(/\\([A-Za-z]+)/g, (whole, name) => SYMBOLS[name] ?? whole);
  }
  return out.replace(/(?<=[A-Za-z)\]])_\{?(\d+)\}?/g, (_, digits) => [...digits].map((d) => SUBSCRIPTS[d]).join(''))
    .replace(/(?<=[A-Za-z])_\{([^{}\s]+)\}/g, '$1');
}

const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
const isDivider = (line) => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-*:?\s*\|?\s*$/.test(line);

/** [{ type: 'heading' | 'bullet' | 'step' | 'table' | 'code' | 'rule' | 'text', … }] */
export function toBlocks(value) {
  const blocks = [];
  const lines = String(value ?? '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    const line = plainLatex(lines[i]);
    if (!line.trim()) continue;
    if (/^\s*\|/.test(line)) {
      const rows = [line];
      while (i + 1 < lines.length && /^\s*\|/.test(lines[i + 1])) rows.push(plainLatex(lines[++i]));
      const [head, ...body] = rows.filter((row) => !isDivider(row)).map(cells);
      if (head) blocks.push({ type: 'table', head, rows: body });
      continue;
    }
    const heading = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    const bullet = /^(\s*)[-*•]\s+(.+)$/.exec(line);
    const step = /^(\s*)([\d٠-٩]{1,2})[.)-]\s+(.+)$/.exec(line);
    if (heading) blocks.push({ type: 'heading', text: heading[1].replace(/\*\*/g, '') });
    else if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) blocks.push({ type: 'rule' });
    else if (bullet) blocks.push({ type: 'bullet', nested: bullet[1].length > 1, text: bullet[2] });
    else if (step) blocks.push({ type: 'step', number: step[2], text: step[3] });
    else if (!/^\s*(?:#{1,6}|[-*])\s*$/.test(line)) blocks.push({ type: 'text', text: line.replace(/^\s*>\s?/, '') });
  }
  return blocks;
}

/** [{ type: 'bold' | 'code' | 'text', text }] */
export function toInline(value) {
  return value.split(/(\*\*.+?\*\*|`[^`]+`)/).filter(Boolean).map((part) => {
    if (/^\*\*.+\*\*$/.test(part)) return { type: 'bold', text: part.slice(2, -2) };
    if (/^`.+`$/.test(part)) return { type: 'code', text: part.slice(1, -1) };
    return { type: 'text', text: part.replace(/\*\*/g, '') };
  });
}

/** للنسخ: من غير علامات */
export const toPlainText = (value) => plainLatex(String(value ?? '')).replace(/\*\*|`{1,3}/g, '').replace(/^\s*#{1,6}\s+/gm, '');
