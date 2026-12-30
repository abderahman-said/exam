import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { examsAPI } from '../services/api';
import { marksLabel, papersLabel, questionsLabel } from '../utils/arabicCount';
import { fileToSheetImage, fitInRequest, fitPhotos } from '../utils/image';
import { notify } from './Feedback';
import KeyMaker from './KeyMaker';
import MathText from './MathText';
import PaperAccuracy from './PaperAccuracy';
import PaperItems from './PaperItems';
import PhotoButtons from './PhotoButtons';

const MAX_PAPERS = 60;
const AT_ONCE = 2; // طلبين مع بعض: أكتر من كده بيعدّي حد طلبات الدقيقة
const IMAGES_TOGETHER = 4; // كذا ورقة في الطلب الواحد، علشان حصة Gemini بالطلب
const round = (n) => Math.round(n * 100) / 100;
const scoreOf = (paper) => round(paper.items.reduce((sum, item) => sum + item.awarded, 0));
const waitingOf = (paper) => paper.items.filter((item) => item.needsReview).length;
let nextId = 1;

/** ورق كل طلبة الامتحان على مرجع إجابات واحد محفوظ */
export default function ClassGrader({ balance, refreshBalance, morePapers }) {
  const [exams, setExams] = useState(null); // null: لسه بتتحمّل
  const [examId, setExamId] = useState('');
  const [reference, setReference] = useState(null); // { exam, questions, students }
  const [making, setMaking] = useState(false);
  const [error, setError] = useState('');
  const [savingRule, setSavingRule] = useState(false);
  const [accuracyKey, setAccuracyKey] = useState(0); // بيزيد بعد كل تسجيل، علشان العدّاد يتحدّث
  const [perPaper, setPerPaper] = useState(1);
  // status: waiting | grading | done | failed | saving | saved
  const [papers, setPapers] = useState([]);
  const [running, setRunning] = useState(false);
  const [adding, setAdding] = useState(null); // { done, total } صور بتتجهّز
  const [openId, setOpenId] = useState(null);
  const papersRef = useRef(papers);
  useEffect(() => {
    papersRef.current = papers;
  });

  const loadExams = () => examsAPI.getAll()
    .then(({ data }) => setExams(data.exams.filter((exam) => exam._count.questions > 0)))
    .catch(() => { setExams([]); setError('الامتحانات مااتحمّلتش. حدّث الصفحة وجرّب تاني.'); });
  useEffect(() => { loadExams(); }, []);

  const unsaved = papers.some((p) => p.status === 'done' || p.status === 'grading');
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const chooseExam = async (id) => {
    setExamId(id);
    setReference(null);
    setError('');
    if (!id) return;
    try {
      const { data } = await examsAPI.getPaperKey(id);
      setReference(data);
    } catch (err) {
      setError(err.response?.data?.error || 'المرجع مااتفتحش. جرّب تاني.');
      setExamId('');
    }
  };

  const setRule = async (resultOnly) => {
    setSavingRule(true);
    setReference((old) => ({ ...old, resultOnly }));
    try {
      await examsAPI.setGradingRule(examId, resultOnly);
    } catch (err) {
      setReference((old) => ({ ...old, resultOnly: !resultOnly }));
      notify(err.response?.data?.error || 'الاختيار مااتحفظش. جرّب تاني.', 'error');
    }
    setSavingRule(false);
  };

  const patch = (id, change) => setPapers((old) => old.map((p) => (p.id === id ? { ...p, ...change } : p)));

  const addPhotos = async (files) => {
    const room = (MAX_PAPERS - papers.length) * perPaper;
    if (files.length > room) notify(`لحد ${MAX_PAPERS} ورقة في المرة.`, 'error');
    const picked = files.slice(0, room);
    const images = [];
    for (const file of picked) {
      setAdding({ done: images.length, total: picked.length });
      try {
        images.push(await fileToSheetImage(file));
      } catch {
        setAdding(null);
        // صفحة ناقصة كانت هتلخبط صفحات كل الطلبة اللي بعدها
        notify('فيه صورة مااتفتحتش، فمااتضافش حاجة. شيلها وجرّب تاني.', 'error');
        return;
      }
    }
    setAdding(null);
    // آخر ورقة لسه ناقصها صفحات: بتكمل الأول
    const last = papers.at(-1);
    const missing = last?.status === 'waiting' ? perPaper - last.images.length : 0;
    const rest = images.slice(missing);
    const added = Array.from({ length: Math.ceil(rest.length / perPaper) }, (_, i) => ({
      id: nextId++, images: rest.slice(i * perPaper, (i + 1) * perPaper), status: 'waiting', items: [], name: '', phone: '', error: ''
    }));
    setPapers((old) => [
      ...old.map((p) => (missing > 0 && p.id === last.id ? { ...p, images: [...p.images, ...images.slice(0, missing)] } : p)),
      ...added
    ]);
  };

  const short = papers.filter((p) => p.status === 'waiting' && p.images.length < perPaper).length;
  const toGrade = papers.filter((p) => ['waiting', 'failed'].includes(p.status));
  // الرصيد مش مكفي: المدرس يعرف قبل ما يستنى التصحيح، ويختار
  const left = balance?.left ?? Infinity;
  const notEnough = toGrade.length > left && !balance.overLimit;
  const gradeAll = async (count = toGrade.length) => {
    setRunning(true);
    setError('');
    const queue = toGrade.slice(0, count).map((p) => p.id);
    const together = Math.max(1, Math.floor(IMAGES_TOGETHER / perPaper));
    let stopped = false;
    let outOfBalance = '';
    const worker = async () => {
      while (queue.length > 0 && !stopped) {
        const batch = queue.splice(0, together).map((id) => papersRef.current.find((p) => p.id === id)).filter(Boolean);
        if (batch.length === 0) continue;
        const fail = (id, message, status) => {
          patch(id, { status: 'failed', error: message });
          // الرصيد أو الباقة أو الدخول: باقي الورق هيرجع بنفس الرد
          if ([401, 403].includes(status)) {
            stopped = true;
            setError(message);
          }
        };
        batch.forEach(({ id }) => patch(id, { status: 'grading', error: '' }));
        try {
          const images = await fitInRequest(batch.flatMap((p) => p.images));
          let from = 0;
          const pages = batch.map((p) => images.slice(from, from += p.images.length));
          const { data } = await examsAPI.gradeKeyedPapers(examId, pages);
          batch.forEach(({ id }, i) => {
            const { error: message, status, balanceEmpty, studentName, match, items: graded, weakRead, printed } = data.papers[i];
            // مااتصحّحتش ومااتخصمتش: بترجع تستنى، من غير رسالة خطأ على كل ورقة
            if (balanceEmpty) {
              stopped = true;
              outOfBalance = message;
              patch(id, { status: 'waiting' });
              return;
            }
            if (message) { fail(id, message, status); return; }
            // الاقتراح الأصلي بيفضل محفوظ، علشان عدّاد الدقة. البابل شيت المطبوع مش خط إيد
            const items = printed ? graded : graded.map((item) => ({ ...item, suggested: item.awarded, flagged: item.needsReview }));
            patch(id, { status: 'done', items, weakRead, printed: Boolean(printed), name: match?.name || studentName, phone: match?.parentPhone || '', known: Boolean(match) });
          });
        } catch (err) {
          const message = err.response?.data?.error || 'الورقة مااتصحّحتش. راجع النت وجرّب تاني.';
          batch.forEach(({ id }) => fail(id, message, err.response?.status));
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    const now = await refreshBalance();
    if (outOfBalance && !now) setError(outOfBalance);
    setRunning(false);
  };

  const rename = (id, name) => {
    const student = reference.students.find((s) => s.name === name.trim());
    patch(id, { name, phone: student?.parentPhone || '', known: Boolean(student), duplicate: false, error: '' });
  };
  const decide = (id, itemId, awarded) => setPapers((old) => old.map((p) => (p.id === id
    ? { ...p, items: p.items.map((item) => (item.id === itemId ? { ...item, awarded, needsReview: false } : item)) } : p)));

  const save = async (paper, replace = false) => {
    patch(paper.id, { status: 'saving', error: '' });
    try {
      const { data } = await examsAPI.saveKeyedPaper(examId, {
        studentName: paper.name, parentPhone: paper.phone, replace,
        images: paper.printed ? [] : await fitPhotos(paper.images), // البابل شيت المطبوع إجاباته بتكفي، وصورته مابتتحفظش
        answers: paper.items.map(({ questionId, answer, awarded, needsReview, reviewReason, note, suggested, flagged }) => ({ questionId, answer, awarded, needsReview, reviewReason, note, suggested, flagged }))
      });
      patch(paper.id, { status: 'saved', duplicate: false });
      setAccuracyKey((n) => n + 1);
      if (!data.photosSaved) notify(`درجة ${paper.name} اتسجلت، بس صور ورقته ماتحفظتش.`, 'error');
      return true;
    } catch (err) {
      patch(paper.id, { status: 'done', duplicate: Boolean(err.response?.data?.duplicate), error: err.response?.data?.error || 'الدرجة مااتسجلتش. جرّب تاني.' });
      return false;
    }
  };

  const ready = papers.filter((p) => p.status === 'done' && p.name.trim() && !p.duplicate);
  const nameless = papers.filter((p) => p.status === 'done' && !p.name.trim()).length;
  const saveAll = async () => {
    let count = 0;
    for (const paper of ready) if (await save(paper)) count += 1;
    if (count > 0) notify(`اتسجلت درجات ${papersLabel(count)} في «${reference.exam.title}».`);
  };

  if (making) {
    return (
      <KeyMaker
        onCancel={() => setMaking(false)}
        onSaved={(exam) => {
          setMaking(false);
          loadExams();
          chooseExam(exam.id);
        }}
      />
    );
  }

  const graded = papers.filter((p) => p.items.length > 0);
  const busy = running || papers.some((p) => p.status === 'saving');
  const stuck = busy || short > 0 || Boolean(adding);
  return (
    <div className="space-y-5 max-w-3xl">
      <section className="sheet sheet-pad space-y-4" aria-labelledby="class-key-title">
        <h2 id="class-key-title" className="text-base font-bold text-ink">1. مرجع الإجابات</h2>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="class-exam" className="field-label">الامتحان</label>
            <select id="class-exam" value={examId} disabled={!exams || papers.length > 0} onChange={(e) => chooseExam(e.target.value)} className="field">
              <option value="">{!exams ? 'بيتحمّل…' : exams.length > 0 ? 'اختار امتحان محفوظ' : 'لسه مفيش امتحانات محفوظة'}</option>
              {(exams || []).map((exam) => <option key={exam.id} value={exam.id}>{exam.title} ({questionsLabel(exam._count.questions)})</option>)}
            </select>
          </div>
          <button type="button" disabled={papers.length > 0} onClick={() => setMaking(true)} className="btn-outline">
            <Plus className="w-4 h-4" />
            مرجع جديد من صورة
          </button>
        </div>
        {papers.length > 0 && <p className="text-xs text-ink-500">علشان تغيّر الامتحان، شيل الورق اللي تحت الأول.</p>}
        {examId && !reference && <p role="status" className="text-sm text-ink-600">المرجع بيتفتح…</p>}
        {reference && (
          <details className="rounded-lg border border-rule px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-ink">شوف المرجع: {questionsLabel(reference.questions.length)}، {marksLabel(reference.exam.totalDegree)}</summary>
            <ol className="mt-3 max-h-80 overflow-auto divide-y divide-rule text-sm">
              {reference.questions.map((q) => (
                <li key={q.id} className="py-2">
                  <p className="text-ink whitespace-pre-line">{q.number}) <MathText>{q.text}</MathText></p>
                  <p className="text-grade-700 whitespace-pre-line"><MathText>{q.answer}</MathText></p>
                </li>
              ))}
            </ol>
          </details>
        )}
        {reference?.questions.some((q) => q.type === 'ESSAY') && (
          <label className="flex items-start gap-3 text-sm text-ink-700">
            <input type="checkbox" checked={Boolean(reference.resultOnly)} disabled={savingRule || papers.length > 0} aria-describedby="rule-hint" onChange={(e) => setRule(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
            <span>
              في المسائل، الناتج الصح من غير خطوات ياخد الدرجة كاملة
              <span id="rule-hint" className="block text-xs text-ink-500">لو مش متعلّم عليها، ياخد درجة الناتج بس. الاختيار ده بيمشي على كل طلبة الامتحان.</span>
            </span>
          </label>
        )}
      </section>

      <PaperAccuracy refresh={accuracyKey} />

      {reference && (
        <section className="sheet sheet-pad space-y-4" aria-labelledby="class-papers-title">
          <h2 id="class-papers-title" className="text-base font-bold text-ink">2. ورق الطلبة</h2>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="class-pages" className="text-sm text-ink-700">ورقة الطالب كام صورة؟</label>
            <select id="class-pages" value={perPaper} disabled={papers.length > 0} onChange={(e) => setPerPaper(Number(e.target.value))} className="field !w-20">
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          {adding && <p role="status" className="note flex items-center gap-2"><span className="spinner" aria-hidden="true" />بنجهّز الصور: {adding.done} من {adding.total}</p>}
          {!busy && !adding && papers.length < MAX_PAPERS && (
            <>
              <PhotoButtons onFiles={addPhotos} multiple primary={papers.length === 0} cameraLabel="صوّر ورقة" uploadLabel="اختار صور" />
              <p className="text-xs text-ink-500">{perPaper === 1 ? 'اختار صور كل الطلبة مرة واحدة، كل صورة لطالب.' : `رتّب الصور: كل ${perPaper} صور ورا بعض لطالب واحد.`}</p>
            </>
          )}
          {short > 0 && <p role="alert" className="note note-warn">آخر ورقة ناقصها صور. ضيفها أو شيل الورقة.</p>}
          {error && <p role="alert" className="note note-pen">{error}</p>}
          {notEnough && !running && (
            <div role="status" className="note note-warn space-y-3">
              <p>
                <strong className="font-semibold">{left === 0 ? `رصيدك خلص، ولسه ${papersLabel(toGrade.length)} مستنية.` : `معاك ${papersLabel(toGrade.length)}، ورصيدك بيكفي ${papersLabel(left)}.`}</strong>{' '}
                الصور هتفضل هنا طول ما الصفحة مفتوحة.
              </p>
              <div className="flex flex-wrap gap-2">
                {left > 0 && <button type="button" disabled={stuck} onClick={() => gradeAll(left)} className="btn-primary btn-sm">{left === 1 ? 'صحّح أول ورقة دلوقتي' : `صحّح أول ${papersLabel(left)} دلوقتي`}</button>}
                {morePapers}
              </div>
              <button type="button" disabled={stuck} onClick={() => gradeAll()} className="text-xs underline text-right">الورق بابل شيت مطبوع من هنا؟ صحّحه كله، مش بيتخصم من رصيدك</button>
            </div>
          )}
          {toGrade.length > 0 && (!notEnough || running) && (
            <button type="button" disabled={stuck || Boolean(balance?.overLimit)} onClick={() => gradeAll()} className="btn-primary btn-lg w-full">
              {running ? <><span className="spinner" aria-hidden="true" />بيصحّح…</> : `صحّح ${papersLabel(toGrade.length)}`}
            </button>
          )}
          {running && <p role="status" className="text-xs text-ink-500 text-center">خلص {papers.filter((p) => ['done', 'saved', 'failed'].includes(p.status)).length} من {papers.length}. سيب الصفحة مفتوحة.</p>}
        </section>
      )}

      {papers.length > 0 && (
        <section className="sheet sheet-pad space-y-4" aria-labelledby="class-results-title">
          <h2 id="class-results-title" className="text-base font-bold text-ink">3. الدرجات</h2>
          {papers.some((p) => p.weakRead) && <p className="note note-warn">فيه ورق اتقرا بموديل أخف، لأن الأدق مش متاح دلوقتي. راجعه بنفسك.</p>}
          <datalist id="class-students">{reference?.students.map((s) => <option key={`${s.name}-${s.parentPhone}`} value={s.name} />)}</datalist>
          <ul className="divide-y divide-rule border-y border-rule">
            {papers.map((paper, i) => (
              <PaperRow
                key={paper.id} number={i + 1} paper={paper} total={reference.exam.totalDegree} busy={busy}
                open={openId === paper.id} onToggle={() => setOpenId(openId === paper.id ? null : paper.id)}
                onName={(name) => rename(paper.id, name)} onDecide={(itemId, awarded) => decide(paper.id, itemId, awarded)}
                onRemove={() => setPapers((old) => old.filter((p) => p.id !== paper.id))} onReplace={() => save(paper, true)}
              />
            ))}
          </ul>
          {graded.length > 0 && !running && (
            <div className="space-y-2">
              {nameless > 0 && <p className="note note-warn">{papersLabel(nameless)} من غير اسم. اكتب الاسم علشان الدرجة تتسجل.</p>}
              {ready.length > 0 && <button type="button" disabled={busy} onClick={saveAll} className="btn-primary btn-lg w-full">سجّل درجات {papersLabel(ready.length)}</button>}
              <p className="text-xs text-ink-500 text-center">الدرجات بتتسجل في صفحة الامتحان. وصور ورق خط الإيد بتتحفظ معاها. واللي لسه محتاج مراجعة بيفضل مستنيك هناك.</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function PaperRow({ number, paper, total, busy, open, onToggle, onName, onDecide, onRemove, onReplace }) {
  const { status, items, images } = paper;
  const waiting = waitingOf(paper);
  const hasResult = items.length > 0;
  const saved = status === 'saved';
  return (
    <li className="py-3 space-y-3">
      <div className="flex items-center gap-3">
        <img src={images[0]} alt={`ورقة ${number}`} className="h-14 w-11 shrink-0 rounded border border-rule object-cover object-top" />
        <div className="min-w-0 flex-1">
          {hasResult && !saved ? (
            <input type="text" list="class-students" value={paper.name} disabled={status === 'saving'} onChange={(e) => onName(e.target.value)} placeholder="اسم الطالب" aria-label={`اسم صاحب ورقة ${number}`} className="field" />
          ) : <p className="truncate text-sm font-semibold text-ink">{paper.name || `ورقة ${number}`}</p>}
          <p className="mt-1 text-xs text-ink-600" role="status">
            {status === 'waiting' && 'مستنية التصحيح'}
            {status === 'grading' && 'بتتصحّح…'}
            {status === 'saving' && 'بتتسجل…'}
            {saved && 'اتسجلت'}
            {status === 'done' && (waiting > 0 ? `${questionsLabel(waiting)} محتاج مراجعتك` : 'جاهزة للتسجيل')}
          </p>
        </div>
        {hasResult && <p className="shrink-0 text-center tabular"><span className="text-lg font-bold text-ink">{scoreOf(paper)}</span><span className="block text-xs text-ink-500">من {total}</span></p>}
        {hasResult && (
          <button type="button" onClick={onToggle} aria-expanded={open} aria-label={`تفاصيل ورقة ${number}`} title="التفاصيل" className="btn-icon"><ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} /></button>
        )}
        {!busy && !saved && <button type="button" onClick={onRemove} aria-label={`شيل ورقة ${number}`} title="شيل الورقة" className="btn-icon"><X className="w-4 h-4" /></button>}
      </div>
      {paper.error && (
        <div role="alert" className="note note-pen flex flex-wrap items-center justify-between gap-2">
          <span>{paper.error}</span>
          {paper.duplicate && <button type="button" onClick={onReplace} className="btn-outline btn-sm">استبدل القديمة</button>}
        </div>
      )}
      {open && hasResult && (
        <div className="space-y-4 rounded-lg bg-paper p-3 sm:p-4">
          {images.map((image, i) => (
            <div key={i} className="max-h-[60vh] overflow-auto rounded-lg border border-rule" tabIndex={0} role="region" aria-label={`صورة صفحة ${i + 1}`}><img src={image} alt={`صفحة ${i + 1} من ورقة ${number}`} className="block w-full" /></div>
          ))}
          <fieldset disabled={saved || status === 'saving'}><PaperItems items={items} onDecide={onDecide} /></fieldset>
        </div>
      )}
    </li>
  );
}
