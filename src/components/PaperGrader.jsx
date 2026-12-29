import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Check, Minus, Share2, X } from 'lucide-react';
import { examsAPI } from '../services/api';
import { notify } from './Feedback';
import MathText from './MathText';
import NumberInput from './NumberInput';
import PhotoButtons from './PhotoButtons';
import { fileToSheetImage, fitInRequest } from '../utils/image';
import { questionsLabel } from '../utils/arabicCount';

const MAX_PAGES = 4;
const round = (n) => Math.round(n * 100) / 100;
const sumOf = (items, field) => round(items.reduce((sum, item) => sum + item[field], 0));

/** ورقة امتحان محلولة: بتتصوّر كاملة، والأسئلة وإجابات الطالب بتتقري منها وتتصحّح */
export default function PaperGrader() {
  // بيفضلوا للورقة اللي بعدها، علشان نفس الامتحان
  const [modelAnswer, setModelAnswer] = useState('');
  const [questionDegree, setQuestionDegree] = useState(1);

  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paper, setPaper] = useState(null);
  const [studentName, setStudentName] = useState('');
  const resultRef = useRef(null);
  const topRef = useRef(null);

  // على الموبايل النتيجة تحت الورقة، فبننزّله ليها أول ما تطلع
  const graded = Boolean(paper);
  useEffect(() => {
    if (graded) resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [graded]);

  const addPages = async (files) => {
    const room = MAX_PAGES - pages.length;
    if (files.length > room) notify(`الورقة لحد ${MAX_PAGES} صفحات، فخدنا أول ${room} بس.`, 'error');
    try {
      const added = await Promise.all(files.slice(0, room).map((file) => fileToSheetImage(file)));
      setPages((old) => [...old, ...added].slice(0, MAX_PAGES));
      setError('');
    } catch {
      notify('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.', 'error');
    }
  };

  // سحب الصورة على الصفحة، أو لصقها بـ Ctrl+V
  const drop = (e) => {
    e.preventDefault();
    const files = [...(e.dataTransfer || e.clipboardData).files].filter((file) => file.type.startsWith('image/'));
    if (files.length > 0 && !paper && !loading && pages.length < MAX_PAGES) addPages(files);
  };
  const pasteRef = useRef(null);
  useEffect(() => {
    pasteRef.current = drop;
  });
  useEffect(() => {
    const onPaste = (e) => {
      // الصفحة بتفضل موجودة وهي مقفولة، واللصق في خانة كلام مش صورة
      if (topRef.current?.offsetParent && e.clipboardData.files.length > 0) pasteRef.current(e);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  const grade = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await examsAPI.aiGradePaper({ images: await fitInRequest(pages), modelAnswer, questionDegree });
      setPaper(res.data.paper);
      setStudentName(res.data.paper.studentName);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'الورقة مااتصحّحتش. راجع النت وجرّب تاني، الصورة لسه موجودة.');
    } finally {
      setLoading(false);
    }
  };

  // أي قرار من المدرس على سؤال بيقفل مراجعته
  const decide = (id, awarded) => setPaper((old) => ({
    ...old, items: old.items.map((item) => (item.id === id ? { ...item, awarded, needsReview: false } : item))
  }));

  const nextPaper = () => {
    setPaper(null);
    setPages([]);
    setStudentName('');
    topRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={topRef} onDragOver={(e) => e.preventDefault()} onDrop={drop} className={`scroll-mt-20 ${paper ? 'grid lg:grid-cols-2 gap-5 items-start' : 'max-w-2xl'}`}>
      <section className="sheet sheet-pad space-y-5" aria-labelledby="paper-title">
        <h2 id="paper-title" className="text-base font-bold text-ink">ورقة الطالب</h2>

        {pages.length > 0 && (
          <ul className="space-y-3">
            {pages.map((page, i) => (
              <li key={i} className="relative overflow-hidden rounded-lg border border-rule bg-ink-100">
                <div className="max-h-[min(560px,70vh)] overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label={`صفحة ${i + 1}`}>
                  <img src={page} alt={`صفحة ${i + 1} من ورقة الطالب`} className="block w-full" />
                </div>
                {!paper && !loading && (
                  <button type="button" onClick={() => setPages((old) => old.filter((_, k) => k !== i))} className="btn-icon absolute top-3 left-3 border border-rule bg-white" aria-label={`شيل صفحة ${i + 1}`} title="شيل الصفحة">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!paper && !loading && pages.length < MAX_PAGES && (
          <div className="rounded-lg border border-dashed border-ink-400 p-4 sm:p-6 space-y-4">
            <p className="text-sm text-ink-600 text-center">
              {pages.length === 0 ? <>صوّر الورقة المحلولة كاملة من فوق، في إضاءة كويسة.<span className="hidden lg:inline"> أو اسحب صورتها هنا.</span></> : 'لو الورقة ليها صفحة تانية، ضيفها هنا.'}
            </p>
            <PhotoButtons onFiles={addPages} multiple primary={pages.length === 0} cameraLabel={pages.length === 0 ? 'صوّر الورقة' : 'صوّر صفحة'} />
          </div>
        )}

        {error && (
          <p role="alert" className="note note-pen flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
            {error}
          </p>
        )}

        {pages.length > 0 && !paper && (
          <div className="space-y-2">
            <button type="button" disabled={loading} onClick={grade} className="btn-primary btn-lg w-full">
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  بيقرا الورقة ويصحّحها…
                </>
              ) : 'صحّح الورقة'}
            </button>
            {loading && <p role="status" className="text-xs text-ink-500 text-center">الورقة بتتقري مرتين للتأكد، فممكن تاخد دقيقة أو اتنين.</p>}
          </div>
        )}

        {!paper && (
          <details className="rounded-lg border border-rule px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-ink">عندك نموذج إجابة أو درجات؟ (اختياري)</summary>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="paper-key" className="field-label">الإجابات الصح</label>
                <textarea id="paper-key" rows={4} value={modelAnswer} onChange={(e) => setModelAnswer(e.target.value)} placeholder="مثال: السؤال الأول: 1) أ، 2) ج، 3) ب" className="field" />
                <span className="field-hint">لو سيبته فاضي، هنصحّح على النموذج المطبوع في الورقة، أو نحل الأسئلة بنفسنا. البابل شيت اللي مش من كنترول لازم تكتب إجاباته.</span>
              </div>
              <div>
                <label htmlFor="paper-degree" className="field-label">درجة السؤال لو مش مكتوبة على الورقة</label>
                <NumberInput id="paper-degree" value={questionDegree} onChange={setQuestionDegree} min={0.25} max={100} step="0.25" className="field w-28 text-center" />
              </div>
            </div>
          </details>
        )}
      </section>

      {paper && <PaperResult ref={resultRef} paper={paper} studentName={studentName} onName={setStudentName} onDecide={decide} onNext={nextPaper} />}
    </div>
  );
}

function PaperResult({ ref, paper, studentName, onName, onDecide, onNext }) {
  const { items } = paper;
  const score = sumOf(items, 'awarded');
  const total = sumOf(items, 'degree');
  const waiting = items.filter((item) => item.needsReview).length;
  // الأسئلة اللي ظهرت وقت الفلترة بتفضل قدامه وهو بيعدّل درجاتها. null: الكل
  const [filter, setFilter] = useState(null);
  const filters = [
    { id: 'review', label: 'محتاج مراجعتك', has: (item) => item.needsReview },
    { id: 'wrong', label: 'ناقص درجات', has: (item) => item.awarded < item.degree },
  ].map((f) => ({ ...f, ids: items.filter(f.has).map((item) => item.id) })).filter((f) => f.ids.length > 0 || filter?.id === f.id);
  const shown = filter ? items.filter((item) => filter.ids.includes(item.id)) : items;

  const shareOnWhatsApp = () => {
    const wrong = items.filter((item) => item.awarded < item.degree);
    const text = [
      `*نتيجة ${paper.title || 'الامتحان'}*`,
      [studentName.trim() && `*الطالب:* ${studentName.trim()}`, `*الدرجة:* ${score} من ${total} (${Math.round((score / total) * 100)}%)`].filter(Boolean).join('\n'),
      waiting > 0 && 'دي درجة مبدئية، ولسه فيه إجابات بتتراجع.',
      wrong.length > 0 && `*محتاج يراجع:*\n${wrong.map((item) => `• ${item.text}${item.correctAnswer ? `\n   الصح: ${item.correctAnswer}` : ''}`).join('\n')}`,
    ].filter(Boolean).join('\n\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <section ref={ref} className="sheet sheet-pad space-y-5 scroll-mt-20 animate-fade-in" aria-labelledby="paper-result-title">
      <div className="flex items-center justify-between gap-4 rounded-lg bg-paper p-4" role="status">
        <div className="min-w-0">
          <h2 id="paper-result-title" className="text-base font-bold text-ink">{waiting > 0 ? 'درجة مبدئية' : 'الدرجة'}</h2>
          <p className="text-xs text-ink-600">{questionsLabel(items.length)}{waiting > 0 && `، منهم ${waiting} محتاج مراجعتك`}</p>
        </div>
        <p className="shrink-0 text-center tabular">
          <span className="text-2xl font-bold text-ink">{score}</span>
          <span className="block text-xs text-ink-500">من {total}</span>
        </p>
      </div>

      {paper.readOnce && <p className="note note-warn">الورقة اتقرت مرة واحدة بس، والتأكيد مااشتغلش. راجع كل الدرجات قبل ما تعتمدها.</p>}

      {paper.weakRead && !paper.readOnce && <p className="note note-warn">الموديل الأدق مش متاح دلوقتي، فالورقة اتقرت بموديل أخف. راجع الدرجات بنفسك قبل ما تعتمدها.</p>}

      {paper.countUnsure && <p className="note note-warn">مش متأكدين إن كل أسئلة الورقة اتقرت. قارن العدد بالورقة قبل ما تعتمد الدرجة.</p>}

      {paper.bubbleSheet && <p className="note">بابل شيت امتحان «{paper.title}» نموذج ({paper.bubbleSheet.model})، واتصحّح بمفتاحه. الدرجة دي للعرض بس. علشان تتسجل للطالب، صوّر الورقة من صفحة الامتحان.</p>}

      <div>
        <label htmlFor="paper-student" className="field-label">اسم الطالب (اختياري)</label>
        <input id="paper-student" type="text" value={studentName} onChange={(e) => onName(e.target.value)} className="field" />
      </div>

      {filters.length > 0 && (
        <div className="segmented max-w-full overflow-x-auto scrollbar-none" role="group" aria-label="اعرض">
          <button type="button" aria-pressed={!filter} onClick={() => setFilter(null)}>الكل ({items.length})</button>
          {filters.map(({ id, label, ids }) => (
            <button key={id} type="button" aria-pressed={filter?.id === id} onClick={() => setFilter({ id, ids })}>{label} ({ids.length})</button>
          ))}
        </div>
      )}

      <ol className="divide-y divide-rule border-y border-rule">
        {shown.map((item, i) => {
          const newSection = i === 0 || item.section !== shown[i - 1].section;
          return (
            <li key={item.id} className="py-4">
              {newSection && item.sectionTitle && <h3 className="mb-3 text-sm font-bold text-ink">{item.sectionTitle}</h3>}
              <PaperItem item={item} onDecide={onDecide} />
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col sm:flex-row gap-2">
        <button type="button" onClick={onNext} className="btn-primary sm:flex-1">
          <Camera className="w-4 h-4" />
          صحّح ورقة تانية
        </button>
        <button type="button" onClick={shareOnWhatsApp} className="btn-outline sm:flex-1">
          <Share2 className="w-4 h-4" />
          ابعت النتيجة على واتساب
        </button>
      </div>
    </section>
  );
}

const MARKS = {
  right: { icon: Check, className: 'bg-grade-100 text-grade-700', label: 'صح' },
  partial: { icon: Minus, className: 'bg-warn-100 text-warn-700', label: 'جزء منها صح' },
  wrong: { icon: X, className: 'bg-pen-100 text-pen-700', label: 'غلط' },
};

function PaperItem({ item, onDecide }) {
  const { icon: Icon, className, label } = MARKS[item.awarded >= item.degree ? 'right' : item.awarded > 0 ? 'partial' : 'wrong'];
  return (
    <div className="flex items-start gap-3">
      <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${className}`} role="img" aria-label={label}>
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1 text-sm text-ink-700">
        <p className="font-semibold text-ink whitespace-pre-line">{item.number && `${item.number}) `}<MathText>{item.text}</MathText></p>
        <p className="whitespace-pre-line">إجابة الطالب: {item.studentAnswer ? <MathText>{item.studentAnswer}</MathText> : <span className="text-ink-500">ساب السؤال</span>}</p>
        {item.correctAnswer && item.awarded < item.degree && <p className="whitespace-pre-line text-grade-700">الصح: <MathText>{item.correctAnswer}</MathText></p>}
        {item.note && item.awarded < item.degree && <p className="text-ink-600">{item.note}</p>}
        {item.needsReview && (
          <div className="note note-warn flex flex-wrap items-center justify-between gap-2 !px-3 !py-2">
            <span>{item.reviewReason}</span>
            <button type="button" onClick={() => onDecide(item.id, item.awarded)} className="btn-outline btn-sm">اعتمد الدرجة</button>
          </div>
        )}
      </div>
      <div className="shrink-0 text-center">
        <NumberInput value={item.awarded} onChange={(value) => onDecide(item.id, value)} min={0} max={item.degree} step="0.25" aria-label={`درجة: ${item.text}`} className="field !w-16 !px-1 text-center tabular" />
        <span className="block text-xs text-ink-500 tabular">من {item.degree}</span>
      </div>
    </div>
  );
}
