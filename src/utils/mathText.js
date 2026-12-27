// تقسيم النص لأجزاء تتعرض صح جوه صفحة من اليمين للشمال:
// كلام عادي، ومعادلة من الشمال لليمين، وكسر بسط فوق مقام، وأس، وجذر، وخانة فاضية.
// النص المتخزّن مابيتغيّرش، فالتصحيح مالوش دعوة بالشكل ده

const ARABIC = /[\u0621-\u064A]/;
// أجزاء اتقرت خلاص (كسر أو أس…) بيتحط مكانها رمز واحد لحد ما نرسمها
const HELD = '\uE000-\uF8FF';
const LATIN = 'A-Za-zΑ-Ωα-ωµ∞';
const SMALL = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ₀-₉°';

const GROUP = String.raw`\((?:[^()\n]|\([^()\n]*\))*\)`;
const ATOM = `(?:\\d+(?:\\.\\d+)?|[٠-٩]+(?:[.٫][٠-٩]+)?|[${LATIN}${SMALL}${HELD}]|[سصع](?![\\u0621-\\u064A]))+`;
const OPERAND = `(?:(?:${ATOM})?${GROUP}|${ATOM})`;
const EDGE = `0-9٠-٩\\u0621-\\u064A${LATIN}${SMALL}${HELD}`;

const POWER = new RegExp(`\\^(?:\\{([^{}\\n]+)\\}|(${GROUP})|([-−+]?(?:\\d+|[A-Za-zن])))`, 'g');
const ROOT = new RegExp(`√\\s*(${GROUP}|\\d+(?:\\.\\d+)?|[${LATIN}${HELD}])`, 'g');
const FRACTION = new RegExp(`(?<![/.${EDGE}])(${OPERAND})[ \\t]*[/⁄∕][ \\t]*([-−]?${OPERAND})(?![${EDGE}]|\\.\\d|[ \\t]*[/⁄∕])`, 'g');
const BOX = /\[[ \t]*\]|[□☐]/g;

const UNITS = new Set('m cm mm km s ms h min g kg mg l L mL ml N J W V A C K Pa Hz mol T'.split(' '));
const bare = (side) => side.replace(new RegExp(`^[\\d.]+|[${SMALL}${HELD}]+$`, 'g'), '');

/** «م/ث» و«m/s» وحدة، و«is/are» كلمتين، و«2026/2027» سنة دراسية. الباقي كسر */
function isFraction(top, bottom) {
  if ([top, bottom].every((s) => /^(?:19|20)\d\d$/.test(s))) return false;
  const [a, b] = [bare(top), bare(bottom)];
  if (UNITS.has(a) && UNITS.has(b)) return false;
  return ![top, bottom].every((s) => /^[A-Za-z]{2,}$/.test(s)) || /^(sin|cos|tan|log|ln)$/.test(top);
}

const unwrap = (side) => (new RegExp(`^${GROUP}$`).test(side) ? side.slice(1, -1).trim() : side);

const RUN = new RegExp(`[${LATIN}${SMALL}${HELD}0-9 \\t.,:%'()\\[\\]{}|+\\-−–*×÷·=≠≈<>≤≥±√/^!∈∉⊂⊃∪∩∠⊥∥△→~]+`, 'g');
const OPERATOR = /[+\-−*×÷·=≠≈<>≤≥±√/^∈∉⊂⊃∪∩∠⊥∥→]/;
const RELATION = /[=≠≈<>≤≥]/;
const LETTER = new RegExp(`[${LATIN}]`);
const VALUE = new RegExp(`[${LATIN}${HELD}0-9]`);

const MIXED = new RegExp(`[${HELD}]`); // «2» وجنبها كسر

const isFormula = (s) => VALUE.test(s) && (OPERATOR.test(s) || (/\d/.test(s) && LETTER.test(s)) || /\d\s*:\s*\d/.test(s) || /^\(.*,.*\)$/.test(s) || /\d\s*%/.test(s)
  || (MIXED.test(s) && s.trim().length > 1));

export function parseMath(input) {
  const held = [];
  const hold = (part) => String.fromCharCode(0xe000 + held.push(part) - 1);
  const inner = (text) => ({ rtl: ARABIC.test(expand(text)), parts: lines(text) });
  // النص الأصلي، علشان قارئ الشاشة واختيار الاتجاه
  const expand = (text) => text.replace(new RegExp(`[${HELD}]`, 'g'), (c) => held[c.charCodeAt(0) - 0xe000]?.source ?? '');

  let text = String(input ?? '').replace(new RegExp(`[${HELD}]`, 'g'), '');
  text = text.replace(POWER, (whole, braces, group, plain) => hold({ type: 'power', source: whole, value: inner(braces ?? (group ? unwrap(group) : plain)) }));
  text = text.replace(ROOT, (whole, value) => hold({ type: 'root', source: expand(whole), value: inner(unwrap(value)) }));
  text = text.replace(BOX, (whole) => hold({ type: 'box', source: whole }));
  // كسر جوه كسر: البسط والمقام بيتقروا بنفس الطريقة
  const fractions = (value) => value.replace(FRACTION, (whole, top, bottom) => (isFraction(top, bottom)
    ? hold({ type: 'fraction', source: expand(whole), top: inner(fractions(unwrap(top))), bottom: inner(fractions(unwrap(bottom))) })
    : whole));
  text = fractions(text);

  function lines(value) {
    return value.split(/(\n)/).flatMap((line) => {
      if (!line) return [];
      const whole = expand(line);
      // سطر مفيهوش عربي خالص: كله من الشمال لليمين، بنقطه وشرطه
      if (!/[\u0600-\u06FF]/.test(whole) && (LETTER.test(whole) || isFormula(line) || /^[\s<>≤≥()[\]{}]+$/.test(whole) && whole.trim())) return [ltr(line)];
      return runs(line);
    });
  }

  function runs(line) {
    const out = [];
    let last = 0;
    for (const match of line.matchAll(RUN)) {
      out.push(...plain(line.slice(last, match.index)), ...run(match[0], line.slice(0, match.index), line.slice(match.index + match[0].length)));
      last = match.index + match[0].length;
    }
    return [...out, ...plain(line.slice(last))];
  }

  function run(chunk, before, after) {
    if (/^[\s]*[<>≤≥][\s]*$/.test(chunk)) {
      // علامة بين حرفين عربي «س < ص» بتتقري من اليمين، فبتتعكس زي المفروض
      return /(?:^|\s)[سصعأ-ي]\s*$/.test(before) && /^\s*[سصعأ-ي](?:\s|$)/.test(after) ? plain(chunk)
        : [...plain(/^\s*/.exec(chunk)[0]), ltr(chunk.trim()), ...plain(/\s*$/.exec(chunk)[0])];
    }
    // العلامة اللي على الحرف مربوطة بالكلام العربي اللي جنبها، مش بالمعادلة
    let core = chunk;
    let start = /^[\s.,:%)\]}]*/.exec(core)[0];
    core = core.slice(start.length);
    let joined = '';
    for (;;) {
      const sign = /^[-−–]/.test(core);
      const negative = sign && (!before.trim() && !joined && !/^[-−–]\s+[\d.]+\s*$/.test(core) || /^[-−]\S/.test(core) && (/\s$/.test(start) || Boolean(joined)));
      const edge = negative ? null : /^(?:[+\-−–*×÷·=≠≈<>≤≥/:])\s*/.exec(core)?.[0];
      if (!edge) break;
      joined += edge;
      start += edge;
      core = core.slice(edge.length);
    }
    const end = /[\s.,:'({[|+\-−–*×÷·=≠≈<>≤≥/!]*$/.exec(core)[0];
    core = core.slice(0, core.length - end.length);
    const tail = end.replace(/[^+\-−–*×÷·=≠≈<>≤≥/]/g, '');
    if (!core || !isFormula(core)) return [...plain(start), ...plain(core), ...plain(end)];

    const touching = joined + tail;
    const readsLeft = !ARABIC.test(expand(core)) && (!touching || (RELATION.test(touching) && !RELATION.test(core)) || !/\S\s*[+−–*×÷·=≠≈<>≤≥-]/.test(core));
    // «س + 5 = 8» كلها بتتقري من اليمين: بنظبط كل حد لوحده ومانقلبش الترتيب
    const middle = readsLeft ? [ltr(core)]
      
      : core.split(/(\s*[+−–*×÷·=≠≈<>≤≥]\s*|\s+-\s+)/).flatMap((piece, i) => (i % 2 === 0 && isFormula(piece) ? [ltr(piece)] : plain(piece)));
    return [...plain(start), ...middle, ...plain(end)];
  }

  function ltr(value) {
    // «- 6» إشارة سالب، مش شرطة قبل الكلام
    return { type: 'ltr', parts: plain(value.replace(/^(\s*[-−])\s+(?=\d)/, '$1')) };
  }
  function plain(value) {
    return value.split(new RegExp(`([${HELD}])`)).filter(Boolean).map((piece) => {
      const code = piece.charCodeAt(0) - 0xe000;
      return piece.length === 1 && code >= 0 && held[code] ? held[code] : { type: 'text', value: piece };
    });
  }

  return lines(text);
}

/** النص فيه حاجة شكلها عند الطالب غير اللي المدرس كاتبه */
export const hasMathShape = (text) => {
  const shaped = (parts) => parts.some((p) => ['fraction', 'power', 'root', 'box'].includes(p.type) || (p.parts && shaped(p.parts)));
  return shaped(parseMath(text));
};

/** سؤال إنجليزي أو معادلة من غير كلام عربي: بيبدأ من الشمال. كلمة عربي جوه سؤال إنجليزي مابتقلبوش */
export function isLtrText(text) {
  const value = String(text ?? '');
  const arabic = (value.match(/[\u0621-\u064A]+/g) || []).length;
  if (arabic === 0) return /[A-Za-zΑ-Ωα-ω0-9]/.test(value);
  const latin = (value.match(/[A-Za-z]{2,}/g) || []).length;
  return /^[^\u0621-\u064A]*[A-Za-z]{2,}/.test(value) && latin > arabic * 2;
}
