import React, { useState } from 'react';
import { ArrowRight, Pencil } from 'lucide-react';
import { examsAPI, BACKEND_URL } from '../services/api';
import { answersLabel, marksLabel } from '../utils/arabicCount';
import { LETTERS } from '../utils/extraction';
import { fileToSheetImage } from '../utils/image';
import { confirmAction, notify } from './Feedback';
import MathPreview from './MathPreview';
import MathText, { MathBlock } from './MathText';
import Modal, { ModalHeader } from './Modal';

const imageSrc = (url) => (url.startsWith('http') || url.startsWith('data:') ? url : `${BACKEND_URL}${url}`);

/** السؤال زي ما بيتعدّل في الفورم. details فاضية: بابل شيت، رقم وإجابة بس */
function toForm(q) {
  let details = null;
  try { if (q.text?.startsWith('{')) details = JSON.parse(q.text); } catch { /* نص عادي */ }
  const type = details?.type || 'MCQ';
  const options = Object.fromEntries(LETTERS.map((l, i) => [l, details?.options?.[l] ?? details?.options?.[i] ?? '']));
  return {
    id: q.id, index: q.questionIndex, type, written: Boolean(details), options,
    text: details?.question || '',
    correctAnswer: type === 'ESSAY' ? details.steps || details.modelAnswer || q.correctAnswer : q.correctAnswer,
    explanation: details?.explanation || '',
    degree: String(q.degree),
    image: details?.imageUrl || details?.diagramUrl || null,
  };
}

export default function QuestionsEditor({ exam, onClose, onSaved }) {
  const [editing, setEditing] = useState(null);
  const questions = exam.questions.map(toForm);

  return (
    <Modal onClose={onClose} label="أسئلة الامتحان" className="sm:max-w-2xl">
      {editing ? (
        <QuestionForm
          key={editing.id}
          exam={exam}
          original={editing}
          onBack={() => setEditing(null)}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : (
        <>
          <ModalHeader title="أسئلة الامتحان" description="لو غيّرت الإجابة الصح أو الدرجة، درجات اللي سلّموا بتتحسب من جديد." onClose={onClose} />
          <ul className="mt-5 border-t border-rule divide-y divide-rule">
            {questions.map((q) => (
              <li key={q.id} className="py-3 flex items-start gap-3">
                <span className="bubble w-8 h-8 text-sm shrink-0">{q.index}</span>
                <div className="min-w-0 flex-1 text-sm">
                  {q.text && <MathBlock className="font-semibold text-ink whitespace-pre-line break-words line-clamp-3">{q.text}</MathBlock>}
                  <p className="mt-0.5 text-ink-600 break-words line-clamp-2">
                    الصح: <span className="font-semibold text-grade-700"><MathText>{q.correctAnswer || 'مش مكتوبة'}</MathText></span>
                    {q.type === 'MCQ' && q.options[q.correctAnswer] && <> (<MathText>{q.options[q.correctAnswer]}</MathText>)</>}
                    <span className="text-ink-500">، {marksLabel(Number(q.degree))}</span>
                  </p>
                </div>
                <button type="button" onClick={() => setEditing(q)} className="btn-outline btn-sm shrink-0" aria-label={`عدّل سؤال ${q.index}`}>
                  <Pencil className="w-4 h-4" />
                  عدّل
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

function QuestionForm({ exam, original, onBack, onClose, onSaved }) {
  const [form, setForm] = useState(original);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const submitted = exam.attempts?.length || 0;
  const isMcq = form.type === 'MCQ';
  // الاختيارات في صورة الورقة: بيختار الحرف بس
  const lettersOnly = !form.written || !Object.values(original.options).some(Boolean);
  const keyChanged = form.correctAnswer.trim() !== original.correctAnswer.trim();
  const degreeChanged = Number(form.degree) !== Number(original.degree);

  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      set('image', await fileToSheetImage(file, 1400));
    } catch {
      setError('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.');
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (submitted > 0 && (keyChanged || degreeChanged) && !(await confirmAction({
      title: 'تحسب الدرجات من جديد؟',
      body: `${answersLabel(submitted)} اتسلّمت على السؤال ده. ${keyChanged && !isMcq ? 'هتتصحّح على الإجابة الجديدة، والمقالي بيتخصم من رصيد التصحيح. ' : ''}الدرجات اللي عدّلتها بإيدك هتفضل. لو بعتّ نتايج لأولياء الأمور، ممكن تحتاج تبعتها تاني.`,
      confirmLabel: 'احفظ واحسب من جديد',
    }))) return;

    setSaving(true);
    try {
      const { data } = await examsAPI.updateQuestion(exam.id, form.id, {
        correctAnswer: form.correctAnswer.trim(),
        degree: Number(form.degree),
        ...(form.written && {
          text: form.text,
          explanation: form.explanation,
          ...(isMcq && !lettersOnly && { options: form.options }),
          ...(form.image !== original.image && (form.image ? { image: form.image } : { removeImage: true })),
        }),
      });
      notify([
        `سؤال ${form.index} اتحفظ`,
        data.changed > 0 && `درجة ${answersLabel(data.changed)} اتغيّرت`,
        data.kept > 0 && `${answersLabel(data.kept)} فضلت بدرجتك انت`,
        data.open > 0 && `${answersLabel(data.open)} بتتصحّح دلوقتي`,
      ].filter(Boolean).join('، '));
      onSaved(data.open);
      onBack();
    } catch (err) {
      setError(err.response?.data?.error || 'السؤال مااتحفظش. راجع النت وجرّب تاني.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div>
        <button type="button" onClick={onBack} className="btn-ghost btn-sm -mr-3 mb-1"><ArrowRight className="w-4 h-4" />كل الأسئلة</button>
        <ModalHeader title={`عدّل سؤال ${form.index}`} description={form.written ? undefined : 'نص السؤال في الورقة، فبتعدّل الإجابة والدرجة بس.'} onClose={onClose} />
      </div>

      {form.written && (
        <div>
          <label htmlFor="eq-text" className="field-label">نص السؤال</label>
          <textarea id="eq-text" rows={3} value={form.text} onChange={(e) => set('text', e.target.value)} dir={form.text ? 'auto' : undefined} className="field" required />
          <MathPreview question={form} />
        </div>
      )}

      {form.written && (
        <div>
          <p className="field-label">رسمة السؤال</p>
          {form.image && <img src={imageSrc(form.image)} alt={`رسمة سؤال ${form.index}`} className="mb-2 max-h-48 max-w-full w-auto rounded-lg border border-rule object-contain" />}
          <div className="flex flex-wrap gap-2">
            <label className="btn-outline btn-sm cursor-pointer focus-within:ring-2 focus-within:ring-grade">
              {form.image ? 'غيّر الصورة' : 'ضيف صورة'}
              <input type="file" accept="image/*" className="sr-only" onChange={pickImage} />
            </label>
            {form.image && <button type="button" onClick={() => set('image', null)} className="btn-ghost btn-sm">شيل الصورة</button>}
          </div>
        </div>
      )}

      {isMcq ? (
        <fieldset>
          <legend className="field-label">{lettersOnly ? 'الإجابة الصح' : 'الاختيارات، وعلّم على الصح'}</legend>
          <div className={lettersOnly ? 'flex gap-3' : 'space-y-2'}>
            {LETTERS.map((l) => (
              <div key={l} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => set('correctAnswer', l)}
                  aria-pressed={form.correctAnswer === l}
                  aria-label={`الإجابة الصح ${l}`}
                  className={`bubble w-10 h-10 text-sm shrink-0 ${form.correctAnswer === l ? 'bubble-right' : ''}`}
                >
                  {l}
                </button>
                {!lettersOnly && (
                  <input
                    type="text"
                    value={form.options[l]}
                    onChange={(e) => set('options', { ...form.options, [l]: e.target.value })}
                    aria-label={`نص الاختيار ${l}`}
                    dir={form.options[l] ? 'auto' : undefined}
                    className="field flex-1 min-w-0 text-right"
                  />
                )}
              </div>
            ))}
          </div>
        </fieldset>
      ) : (
        <div>
          <label htmlFor="eq-answer" className="field-label">{form.type === 'ESSAY' ? 'خطوات الحل النموذجية' : 'الإجابة الصح'}</label>
          {form.type === 'ESSAY'
            ? <textarea id="eq-answer" rows={4} value={form.correctAnswer} onChange={(e) => set('correctAnswer', e.target.value)} dir={form.correctAnswer ? 'auto' : undefined} className="field" required />
            : <input id="eq-answer" type="text" value={form.correctAnswer} onChange={(e) => set('correctAnswer', e.target.value)} dir={form.correctAnswer ? 'auto' : undefined} className="field text-right" required />}
        </div>
      )}

      <div className="grid sm:grid-cols-[8rem_1fr] gap-x-3 gap-y-5">
        <div>
          <label htmlFor="eq-degree" className="field-label">الدرجة</label>
          <input id="eq-degree" type="number" inputMode="decimal" min="0.25" max="100" step="0.25" value={form.degree} onChange={(e) => set('degree', e.target.value)} className="field" required />
        </div>
        {form.written && (
          <div className="min-w-0">
            <label htmlFor="eq-note" className="field-label">توضيح للطالب (اختياري)</label>
            <input id="eq-note" type="text" value={form.explanation} onChange={(e) => set('explanation', e.target.value)} className="field" />
          </div>
        )}
      </div>

      {error && <p role="alert" className="note note-pen">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'بنحفظ…' : 'احفظ التعديل'}</button>
        <button type="button" onClick={onBack} className="btn-outline">إلغاء</button>
      </div>
    </form>
  );
}
