import React, { useRef, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { examsAPI } from '../services/api';
import { questionsLabel } from '../utils/arabicCount';
import { LETTERS, findProblem, mergePages } from '../utils/extraction';
import { fileToJpeg, fitFigures } from '../utils/image';
import { requestIdFor } from '../utils/requestId';
import NumberInput from './NumberInput';
import PhotoButtons from './PhotoButtons';

const MAX_PAGES = 8;
const MAX_REQUEST = 4 * 1024 * 1024;

/**
 * مرجع جديد لامتحان: صور الورقة بتتقري، والأسئلة بتتحل مرة واحدة، والمدرس يراجع الإجابات ويحفظ.
 * بيتحفظ امتحان مقفول على الطلبة. onSaved(exam)
 */
export default function KeyMaker({ onSaved, onCancel }) {
  const [title, setTitle] = useState('');
  const [reading, setReading] = useState(null); // { done, total }
  const [questions, setQuestions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pagesRef = useRef([]); // [{ page, examTitle, questions }] اللي اتقرا لحد دلوقتي

  const read = async (files) => {
    const from = pagesRef.current.length;
    const picked = files.slice(0, MAX_PAGES - from);
    if (picked.length === 0) return setError(`المرجع لحد ${MAX_PAGES} صفحات.`);
    setError('');
    setReading({ done: 0, total: picked.length });
    let failed = 0;
    for (const [i, file] of picked.entries()) {
      try {
        const scan = await fileToJpeg(file, { maxSide: 2400, maxBytes: 2.4 * 1024 * 1024 });
        const { data } = await examsAPI.aiExtractQuestions(scan);
        pagesRef.current.push({ page: pagesRef.current.length, ...data.data });
      } catch (err) {
        failed += 1;
        setError(err.response?.data?.error || 'فيه صفحة ماتقرتش. جرّب تصوّرها تاني.');
        if ([401, 403].includes(err.response?.status)) break;
      }
      setReading({ done: i + 1, total: picked.length });
    }
    setReading(null);
    if (failed === picked.length) return undefined;
    // اللي المدرس عدّله قبل كده بيفضل، والصفحات الجديدة بتتضاف بعده
    const merged = mergePages(pagesRef.current.slice(from));
    if (merged.questions.length === 0) return setError('مالقيناش أسئلة في الصورة. صوّرها تاني في إضاءة أحسن.');
    setQuestions((old) => [...old, ...merged.questions]);
    setTitle((old) => old || merged.examTitle);
    setNotes([
      merged.missing.length > 0 && `في الورقة سؤال رقم ${merged.missing.join('، ')} ومش موجود هنا.`,
      merged.guessedDegrees && 'فيه أسئلة درجتها مش مكتوبة على الورقة، فحطّينا لها درجة. راجعها.',
    ].filter(Boolean));
    return undefined;
  };

  const change = (index, patch) => setQuestions((old) => old.map((q, i) => (i === index ? { ...q, ...patch, doubts: [], known: q.known && Object.keys(patch).every((field) => field === 'degree') } : q)));

  const save = async () => {
    if (!title.trim()) return setError('اكتب اسم الامتحان');
    const problem = findProblem(questions);
    if (problem) return setError(problem.message);
    setSaving(true);
    setError('');
    try {
      const rows = questions.map((q) => ({
        type: q.type, text: q.text, options: q.type === 'MCQ' ? q.options : null, degree: q.degree, explanation: q.explanation,
        correctAnswer: q.type === 'ESSAY' ? q.steps : q.correctAnswer, modelAnswer: q.type === 'ESSAY' ? q.steps : '', steps: q.type === 'ESSAY' ? q.steps : ''
      }));
      const images = await fitFigures(questions.map((q) => q.image), MAX_REQUEST - new Blob([JSON.stringify(rows)]).size - 20_000);
      const form = new FormData();
      form.append('title', title.trim());
      form.append('type', 'CUSTOM_QUESTIONS');
      form.append('paperOnly', 'true');
      form.append('questionsData', JSON.stringify(rows.map((q, i) => ({ ...q, imageUrl: images[i] }))));
      form.append('requestId', requestIdFor('paper-key', form));
      const { data } = await examsAPI.create(form);
      onSaved(data.exam);
    } catch (err) {
      setError(err.response?.data?.error || 'المرجع مااتحفظش. راجع النت وجرّب تاني.');
      setSaving(false);
    }
    return undefined;
  };

  const doubts = questions.filter((q) => q.doubts.length > 0).length;
  const known = questions.filter((q) => q.known).length;
  return (
    <section className="sheet sheet-pad space-y-5 max-w-3xl" aria-labelledby="key-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="key-title" className="text-base font-bold text-ink">مرجع إجابات جديد</h2>
          <p className="mt-1 text-sm text-ink-600">صوّر ورقة الأسئلة وهي فاضية، أو نموذج الإجابة. ماتستخدمش ورقة طالب، علشان إجاباته ماتتحسبش هي الصح.</p>
        </div>
        <button type="button" onClick={onCancel} className="btn-ghost btn-sm shrink-0">إلغاء</button>
      </div>

      {reading ? (
        <p role="status" className="note flex items-center gap-2"><span className="spinner" aria-hidden="true" />بنقرا الأسئلة ونحلّها: صفحة {Math.min(reading.done + 1, reading.total)} من {reading.total}. الصفحة ممكن تاخد دقيقة.</p>
      ) : (
        <PhotoButtons onFiles={read} multiple primary={questions.length === 0} cameraLabel={questions.length === 0 ? 'صوّر الورقة' : 'صوّر صفحة كمان'} />
      )}

      {questions.length > 0 && (
        <>
          <p className={doubts > 0 ? 'note note-warn' : 'note'}>
            راجع إجابات {questionsLabel(questions.length)}{doubts > 0 && `، وابدأ بالمتعلّم بالأصفر (${doubts})`}. أي غلطة هنا هتتكرر في ورق كل الطلبة. {notes.join(' ')}
          </p>
          {known > 0 && <p className="note">{questionsLabel(known)} عندك من امتحان قديم، فحطّينا إجابتك المحفوظة.</p>}
          <div>
            <label htmlFor="key-name" className="field-label">اسم الامتحان</label>
            <input id="key-name" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="field" />
          </div>
          <ol className="divide-y divide-rule border-y border-rule">
            {questions.map((q, i) => (
              <KeyRow key={i} number={i + 1} question={q} onChange={(patch) => change(i, patch)} onRemove={() => setQuestions((old) => old.filter((_, k) => k !== i))} />
            ))}
          </ol>
        </>
      )}

      {error && <p role="alert" className="note note-pen">{error}</p>}
      {questions.length > 0 && <button type="button" disabled={saving || Boolean(reading)} onClick={save} className="btn-primary btn-lg w-full">{saving ? 'بيتحفظ…' : 'احفظ المرجع'}</button>}
    </section>
  );
}

function KeyRow({ number, question: q, onChange, onRemove }) {
  const filled = LETTERS.filter((l) => q.options[l]?.trim());
  const written = q.type === 'ESSAY' ? 'steps' : 'correctAnswer';
  return (
    <li className="py-4 space-y-3">
      <div className="flex items-start gap-2">
        <span className="mt-2 text-sm font-bold text-ink tabular">{number})</span>
        <textarea rows={Math.min(5, Math.ceil(q.text.length / 60) + q.text.split('\n').length - 1) || 1} value={q.text} onChange={(e) => onChange({ text: e.target.value })} aria-label={`نص سؤال ${number}`} className="field flex-1" />
        <button type="button" onClick={onRemove} className="btn-icon" aria-label={`شيل سؤال ${number}`} title="شيل السؤال"><Trash2 className="w-4 h-4" /></button>
      </div>
      {q.image && <img src={q.image} alt={`رسمة سؤال ${number}`} className="max-h-40 rounded-lg border border-rule" />}
      {q.doubts.map((d) => (
        <p key={d.message} className="note note-warn flex items-start gap-2 !py-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />{d.message}</p>
      ))}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor={`key-${number}`} className="field-label">الإجابة الصح</label>
          {q.type === 'MCQ' ? (
            <select id={`key-${number}`} value={q.correctAnswer} onChange={(e) => onChange({ correctAnswer: e.target.value })} className="field">
              <option value="">اختار الإجابة</option>
              {(filled.length > 0 ? filled : LETTERS).map((l) => <option key={l} value={l}>({l}) {q.options[l]}</option>)}
            </select>
          ) : (
            <textarea id={`key-${number}`} rows={q.type === 'ESSAY' ? 3 : 1} value={q[written]} onChange={(e) => onChange({ [written]: e.target.value })} className="field" />
          )}
        </div>
        <div>
          <label htmlFor={`key-degree-${number}`} className="field-label">الدرجة</label>
          <NumberInput id={`key-degree-${number}`} value={q.degree} onChange={(degree) => onChange({ degree })} min={0.25} max={100} step="0.25" className="field !w-20 text-center tabular" />
        </div>
      </div>
    </li>
  );
}
