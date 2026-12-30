// تجميع الأسئلة اللي اتقرت من صفحات الورقة، قبل ما المدرس يراجعها

export const LETTERS = ['أ', 'ب', 'ج', 'د'];
const DEFAULT_DEGREE = { MCQ: 1, FILL_BLANK: 1, ESSAY: 2 };

export const newQuestion = (type = 'MCQ') => ({
  type, // 'MCQ' | 'FILL_BLANK' | 'ESSAY'
  text: '',
  options: { 'أ': '', 'ب': '', 'ج': '', 'د': '' },
  correctAnswer: '',
  steps: '',
  degree: DEFAULT_DEGREE[type],
  explanation: '',
  image: null, // رسمة السؤال data URL
  figureSpot: null, // { page, box } مكانها في الورقة، علشان القص يتعدّل
  doubts: [], // [{ about, message }] ملاحظات القراءة اللي المدرس لسه ماراجعهاش
});

const toForm = (q, page) => ({
  ...newQuestion(q.type),
  text: q.text,
  options: { ...newQuestion().options, ...q.options },
  correctAnswer: q.correctAnswer,
  steps: q.steps,
  explanation: q.explanation,
  degree: q.degree || DEFAULT_DEGREE[q.type],
  image: q.diagramBase64 || null,
  figureSpot: { page, box: q.diagramBox || null },
  doubts: q.doubts,
  section: q.section || '', // عنوان السؤال الرئيسي
  sharesDegree: Boolean(q.sharesDegree), // درجته نصيبه من درجة السؤال الرئيسي
  known: Boolean(q.known), // إجابته من امتحان قديم للمدرس
});

// سؤال بدأ في صفحة وكمل في اللي بعدها. الإجابة اتحلت على نص السؤال بس، فالمدرس يأكدها
function join(first, rest, page) {
  const hasOptions = (q) => Object.values(q.options).some(Boolean);
  const type = rest.type === 'MCQ' || first.type === 'MCQ' ? 'MCQ' : rest.type;
  const steps = [first.steps, rest.steps].filter(Boolean).join('\n');
  return {
    ...first,
    known: false,
    type,
    text: [first.text, rest.text].filter(Boolean).join('\n'),
    options: hasOptions(first) ? first.options : rest.options,
    correctAnswer: type === 'ESSAY' ? steps : type === 'MCQ' ? '' : rest.correctAnswer || first.correctAnswer,
    steps,
    explanation: rest.explanation || first.explanation,
    degree: Math.max(first.degree, rest.degree),
    image: first.image || rest.image,
    figureSpot: !first.image && rest.image ? rest.figureSpot : first.figureSpot,
    doubts: [
      { about: 'text', message: `السؤال مقسوم بين صفحة ${page} وصفحة ${page + 1}، راجع نصه وإجابته` },
      ...(first.image || rest.image ? [] : [...first.doubts, ...rest.doubts].filter((d) => d.about === 'figure')),
    ],
  };
}

// فروع السؤال الرئيسي كمّلت في صفحة تانية: درجته اتقسمت على اللي في أول صفحة بس
function markSplitSection(before, after, page) {
  const last = before[before.length - 1];
  if (!last?.sharesDegree || !after[0] || after[0].section) return;
  const cut = after.findIndex((q) => q.section);
  const rest = cut < 0 ? after : after.slice(0, cut);
  const first = before.slice(before.findLastIndex((q) => q.section !== last.section) + 1);
  for (const q of [...first, ...rest]) {
    q.doubts = [...q.doubts, { about: 'degree', message: `«${last.section}» مكمّل في صفحة ${page + 1}، راجع درجة كل فرع` }];
  }
}

const plainNumber = (number) => (/^\d+$/.test(number || '') ? Number(number) : null);

// 1، 2، 4: سؤال 3 ناقص. الترقيم ممكن يبدأ من الأول في كل قسم، فده مش نقص
function findMissing(numbers) {
  const missing = [];
  for (let i = 1; i < numbers.length; i += 1) {
    const [before, now] = [numbers[i - 1], numbers[i]];
    if (before !== null && now !== null && now > before + 1 && now - before <= 6) {
      for (let n = before + 1; n < now; n += 1) missing.push(n);
    }
  }
  return missing;
}

/** pages: [{ page, examTitle, questions }] بترتيب الورقة. page رقم الصفحة من 0 */
export function mergePages(pages) {
  const questions = [];
  const numbers = [];
  let lastPage = -2;
  let guessedDegrees = false;
  for (const { page, questions: found } of pages) {
    const forms = found.map((q) => toForm(q, page));
    if (lastPage === page - 1) markSplitSection(questions, forms, page);
    found.forEach((q, i) => {
      const form = forms[i];
      if (!q.degree) guessedDegrees = true;
      // الصفحة اللي قبلها على طول هي اللي السؤال بدأ فيها
      if (i === 0 && q.continuesPrevious && questions.length > 0 && lastPage === page - 1) {
        questions.push(join(questions.pop(), form, page));
        return;
      }
      if (q.continuesPrevious) form.doubts = [{ about: 'text', message: 'أول السؤال في صفحة تانية ماتقرتش، كمّل نصه' }, ...form.doubts];
      questions.push(form);
      numbers.push(plainNumber(q.number));
    });
    lastPage = page;
  }
  return {
    examTitle: pages.map((p) => p.examTitle).find(Boolean) || '',
    questions,
    missing: findMissing(numbers),
    guessedDegrees,
  };
}

/** أول مشكلة تمنع النشر: { index, message }، أو null */
export function findProblem(questions) {
  for (const [index, q] of questions.entries()) {
    const n = index + 1;
    if (!q.text.trim()) return { index, message: `اكتب نص سؤال ${n} قبل النشر` };
    if (q.type === 'MCQ') {
      const filled = LETTERS.filter((l) => q.options[l]?.trim());
      if (!q.correctAnswer) return { index, message: `اختار الإجابة الصح لسؤال ${n}` };
      // من غير أي اختيار مكتوب: الاختيارات في صورة الورقة، والطالب بيختار الحرف
      if (filled.length === 1) return { index, message: `اكتب اختيارات سؤال ${n}` };
      if (filled.length > 1 && !filled.includes(q.correctAnswer)) {
        return { index, message: `الإجابة الصح لسؤال ${n} هي (${q.correctAnswer})، والاختيار ده فاضي. اكتبه أو غيّر الإجابة` };
      }
    } else if (!(q.correctAnswer || q.steps).trim()) {
      return { index, message: `اكتب الإجابة الصح لسؤال ${n}، علشان الطلبة يتصحّحوا عليها` };
    }
  }
  return null;
}

/** السؤال بيشاور على سؤال تاني برقمه. نفس قاعدة السيرفر: الامتحان ده ترتيبه مابيتغيّرش */
export const namesQuestionNumber = (text) => /(?:السؤال|سؤال)\s*(?:رقم)?\s*[([]?\s*[\d٠-٩]|\bquestion\s*(?:no\.?|number)?\s*\d/i.test(text);

/** عدد الفراغات في سؤال أكمل. نفس قاعدة التصحيح على السيرفر */
export const countBlanks = (text) => (String(text).match(/(?:\.\s?){3,}|…+|_{2,}|-{4,}/g) || []).length;
