import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Camera, Minus, Plus, Share2, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { examsAPI } from '../services/api';
import { PageHeader } from './AppShell';
import { notify } from './Feedback';
import { fileToSheetImage } from '../utils/image';

/**
 * صفحة «مصحح المقالي»: السؤال بيتكتب مرة، والأوراق بتتصحّح واحدة ورا التانية.
 * examSubject و fromExam: لو المدرس جه من صفحة امتحان
 */
export default function EssayGrader({ examSubject, fromExam, onBack }) {
  const [subject, setSubject] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [modelAnswer, setModelAnswer] = useState('');
  const [maxDegree, setMaxDegree] = useState(5);

  // الورقة اللي قدامه دلوقتي
  const [studentName, setStudentName] = useState('');
  const [image, setImage] = useState(null);
  const [zoomed, setZoomed] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // ومعاه السؤال اللي اتصحّح عليه، علشان التقرير
  const [score, setScore] = useState(0);
  const resultRef = useRef(null);
  const paperRef = useRef(null);

  useEffect(() => {
    if (examSubject) setSubject(examSubject);
  }, [examSubject]);

  // على الموبايل النتيجة تحت الصورة، فبننزّله ليها
  useEffect(() => {
    if (result) resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [result]);

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    fileToSheetImage(file)
      .then((next) => {
        setImage(next);
        setZoomed(false);
        setError('');
      })
      .catch(() => notify('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.', 'error'));
  };

  const fillSample = () => {
    setSubject('الفيزياء');
    setQuestionText('علل: يفضل استخدام المحولات الرافعة للجهد عند محطات توليد الطاقة الكهربائية لنقلها لمسافات بعيدة؟');
    setModelAnswer('لأن رفع الجهد يخفض شدة التيار المنقول في الأسلاك (وفقاً للعلاقة P = V × I)، وبالتالي يقل الفقد في الطاقة الكهربائية على شكل حرارة في الأسلاك (P_lost = I^2 × R)، مما يرفع كفاءة نقل الطاقة.');
    setMaxDegree(5);
  };

  const grade = async () => {
    if (!questionText.trim()) {
      notify('اكتب نص السؤال الأول', 'error');
      document.getElementById('essay-question').focus();
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await examsAPI.aiGradeEssay({
        questionText,
        modelAnswer,
        maxDegree: parseFloat(maxDegree) || 5,
        subject,
        studentName,
        imageBase64: image
      });
      if (!res.data.success || !res.data.grading) throw new Error('no grading');
      setResult({ ...res.data.grading, questionText, subject });
      setScore(res.data.grading.score);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'الإجابة مااتصحّحتش. راجع النت وجرّب تاني، الصورة لسه موجودة.');
    } finally {
      setLoading(false);
    }
  };

  const nextPaper = () => {
    setResult(null);
    setImage(null);
    setStudentName('');
    paperRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const shareOnWhatsApp = () => {
    const list = (items, empty) => items?.map((item) => `• ${item}`).join('\n') || empty;
    const text = [
      '*تقرير تصحيح السؤال المقالي - منصة كَنترول*',
      [
        studentName.trim() && `*اسم الطالب:* ${studentName.trim()}`,
        result.subject && `*المادة:* ${result.subject}`,
        `*السؤال:* ${result.questionText}`,
      ].filter(Boolean).join('\n'),
      `*درجة الطالب:* ${score} من ${result.maxDegree} (${Math.round((score / result.maxDegree) * 100)}%)`,
      `*اللي اتقرا من خط الطالب:*\n"${result.extractedText}"`,
      `*كتبه صح:*\n${list(result.strengths, 'مفيش')}`,
      `*ناقص في الإجابة:*\n${list(result.missedPoints, 'مفيش')}`,
    ].join('\n\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const Zoom = zoomed ? ZoomOut : ZoomIn;

  return (
    <div className="text-right">
      <button type="button" onClick={onBack} className={`btn-ghost btn-sm -mr-2 mb-3 ${fromExam ? '' : 'lg:hidden'}`}>
        <ArrowRight className="w-4 h-4" />
        {fromExam ? 'رجوع للامتحان' : 'رجوع'}
      </button>
      <PageHeader
        title="مصحح المقالي"
        description="اكتب السؤال مرة واحدة، وصوّر إجابات طلابك واحدة ورا التانية. الذكاء الاصطناعي بيقرا الخط ويقترح الدرجة، والقرار الأخير ليك."
      />

      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <section className="sheet sheet-pad space-y-5" aria-labelledby="essay-question-title">
          <div className="flex items-center justify-between gap-3 min-h-9">
            <h2 id="essay-question-title" className="text-base font-bold text-ink">السؤال</h2>
            {!questionText && !modelAnswer && <button type="button" onClick={fillSample} className="btn-ghost btn-sm -ml-2">جرّب مثال جاهز</button>}
          </div>
          <div>
            <label htmlFor="essay-question" className="field-label">نص السؤال</label>
            <textarea id="essay-question" rows={3} value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="مثال: علل، اشرح، قارن بين…" className="field" />
          </div>
          <div>
            <label htmlFor="essay-model" className="field-label">الإجابة النموذجية</label>
            <textarea id="essay-model" rows={6} value={modelAnswer} onChange={(e) => setModelAnswer(e.target.value)} placeholder="النقط اللي لازم الطالب يكتبها علشان ياخد الدرجة كاملة" className="field" />
          </div>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div>
              <label htmlFor="essay-subject" className="field-label">المادة</label>
              <input id="essay-subject" type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="field" placeholder="مثال: الفيزياء" />
            </div>
            <div>
              <label htmlFor="essay-degree" className="field-label">درجة السؤال</label>
              <input id="essay-degree" type="number" min="1" max="100" value={maxDegree} onChange={(e) => setMaxDegree(e.target.value)} className="field text-center" />
            </div>
          </div>
        </section>

        <section ref={paperRef} className="sheet sheet-pad space-y-5 scroll-mt-20" aria-labelledby="essay-paper-title">
          <div className="flex items-center justify-between gap-3 min-h-9">
            <h2 id="essay-paper-title" className="text-base font-bold text-ink">إجابة الطالب</h2>
            {image && !result && !loading && <button type="button" onClick={() => setImage(null)} className="btn-ghost btn-sm -ml-2">غيّر الصورة</button>}
          </div>

          <div>
            <label htmlFor="essay-student" className="field-label">اسم الطالب (اختياري)</label>
            <input id="essay-student" type="text" value={studentName} onChange={(e) => setStudentName(e.target.value)} className="field" />
          </div>

          {!image ? (
            <div className="rounded-lg border border-dashed border-ink-400 p-4 sm:p-6 space-y-4">
              <p className="text-sm text-ink-600 text-center">صوّر الإجابة من فوق في إضاءة كويسة، والخط يكون واضح.</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="btn-primary btn-lg cursor-pointer focus-within:ring-2 focus-within:ring-brand">
                  <Camera className="w-5 h-5" />
                  صوّر الورقة
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pickImage} />
                </label>
                <label className="btn-outline btn-lg cursor-pointer focus-within:ring-2 focus-within:ring-brand">
                  <Upload className="w-5 h-5" />
                  اختار صورة
                  <input type="file" accept="image/*" className="sr-only" onChange={pickImage} />
                </label>
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-lg border border-rule bg-ink-100">
              <div className="max-h-[min(420px,60vh)] overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label="صورة إجابة الطالب">
                <img src={image} alt="ورقة الطالب" className={`block ${zoomed ? 'w-[200%] max-w-none' : 'w-full'}`} />
              </div>
              <button type="button" onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed} className="btn-outline btn-sm absolute bottom-3 left-3 shadow-lg">
                <Zoom className="w-4 h-4" />
                {zoomed ? 'صغّر' : 'كبّر'}
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="note note-pen flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
              {error}
            </p>
          )}

          {image && !result && (
            <button type="button" disabled={loading} onClick={grade} className="btn-primary btn-lg w-full">
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  بيقرا الورقة ويصحح…
                </>
              ) : 'صحّح الإجابة'}
            </button>
          )}

          {result && (
            <div ref={resultRef} className="space-y-5 scroll-mt-20 scroll-mb-28 animate-fade-in" role="status">
              <div className="flex items-center justify-between gap-4 rounded-lg bg-paper p-4">
                <p className="min-w-0 text-sm font-semibold text-ink">{result.verdict}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => setScore((s) => Math.max(0, s - 0.5))} className="btn-icon border border-rule bg-white" aria-label="نقّص نص درجة" title="نقّص نص درجة">
                    <Minus className="w-4 h-4" />
                  </button>
                  <p className="min-w-[72px] text-center tabular">
                    <span className="text-2xl font-bold text-ink">{score}</span>
                    <span className="block text-xs text-ink-500">من {result.maxDegree}</span>
                  </p>
                  <button type="button" onClick={() => setScore((s) => Math.min(result.maxDegree, s + 0.5))} className="btn-icon border border-rule bg-white" aria-label="زوّد نص درجة" title="زوّد نص درجة">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {result.needsReview && <p className="note note-warn">{result.reviewReason}. راجع الدرجة بنفسك قبل ما تعتمدها.</p>}

              <ResultBlock title="اللي اتقرا من خط الطالب"><p>«{result.extractedText}»</p></ResultBlock>
              {result.strengths?.length > 0 && <ResultBlock title="كتبه صح" tone="text-grade-700"><BulletList items={result.strengths} /></ResultBlock>}
              {result.missedPoints?.length > 0 && <ResultBlock title="ناقص في الإجابة" tone="text-pen"><BulletList items={result.missedPoints} /></ResultBlock>}

              <div className="flex flex-col sm:flex-row gap-2">
                <button type="button" onClick={nextPaper} className="btn-primary sm:flex-1">
                  <Camera className="w-4 h-4" />
                  صحّح ورقة تانية
                </button>
                <button type="button" onClick={shareOnWhatsApp} className="btn-outline sm:flex-1">
                  <Share2 className="w-4 h-4" />
                  ابعت التقرير على واتساب
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ResultBlock({ title, tone = 'text-ink', children }) {
  return (
    <section className="text-sm text-ink-700">
      <h3 className={`font-semibold ${tone}`}>{title}</h3>
      <div className="mt-1">{children}</div>
    </section>
  );
}

function BulletList({ items }) {
  return (
    <ul className="space-y-1 list-disc pr-5 marker:text-ink-400">
      {items.map((item, idx) => <li key={idx}>{item}</li>)}
    </ul>
  );
}
