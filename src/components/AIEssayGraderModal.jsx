import React, { useState, useRef } from 'react';
import { AlertTriangle, Camera, Minus, Plus, Share2, Upload } from 'lucide-react';
import { examsAPI } from '../services/api';
import Modal, { ModalHeader } from './Modal';
import { notify } from './Feedback';

export default function AIEssayGraderModal({ isOpen, onClose, defaultSubject = '', defaultExamTitle = '' }) {
  const [subject, setSubject] = useState(defaultSubject || '');
  const [studentName, setStudentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [modelAnswer, setModelAnswer] = useState('');
  const [maxDegree, setMaxDegree] = useState(5);
  
  // الصورة
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  
  // حالة المعالجة والنتيجة
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [adjustedScore, setAdjustedScore] = useState(null);
  const [copiedWA, setCopiedWA] = useState(false);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  if (!isOpen) return null;

  // اختيار ملف من الجهاز
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // تعبئة نموذج تجريبي جاهز
  const handleLoadSample = () => {
    setSubject('الفيزياء');
    setQuestionText('علل: يفضل استخدام المحولات الرافعة للجهد عند محطات توليد الطاقة الكهربائية لنقلها لمسافات بعيدة؟');
    setModelAnswer('لأن رفع الجهد يخفض شدة التيار المنقول في الأسلاك (وفقاً للعلاقة P = V × I)، وبالتالي يقل الفقد في الطاقة الكهربائية على شكل حرارة في الأسلاك (P_lost = I^2 × R)، مما يرفع كفاءة نقل الطاقة.');
    setMaxDegree(5);
    setStudentName('عمر خالد مصطفى');
  };

  // إرسال الصورة والبيانات للذكاء الاصطناعي للتصحيح وقراءة خط اليد
  const handleGrade = async () => {
    if (!imagePreview) {
      notify('صوّر ورقة الطالب أو اختار صورتها الأول', 'error');
      return;
    }
    if (!questionText.trim()) {
      notify('اكتب نص السؤال الأول', 'error');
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
        imageBase64: imagePreview
      });

      if (res.data.success && res.data.grading) {
        setResult(res.data.grading);
        setAdjustedScore(res.data.grading.score);
      } else {
        throw new Error('لم يتم استرجاع نتيجة التصحيح');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || err.message || 'حدث خطأ أثناء التصحيح بالذكاء الاصطناعي');
    } finally {
      setLoading(false);
    }
  };

  // مشاركة التقييم عبر واتساب لولي الأمر
  const handleShareWhatsApp = () => {
    if (!result) return;
    const finalScore = adjustedScore !== null ? adjustedScore : result.score;
    const waText = `*تقرير تصحيح السؤال المقالي - منصة كَنترول 🎓*
--------------------------------
👨‍🎓 *اسم الطالب:* ${studentName}
📘 *المادة:* ${subject}
📝 *السؤال:* ${questionText}

📊 *درجة الطالب:* ${finalScore} من ${result.maxDegree} (${Math.round((finalScore / result.maxDegree) * 100)}%)
🏆 *التقييم العام:* ${result.verdict}

🔍 *ما تم قراءته من خط يد الطالب:*
"${result.extractedText}"

✅ *نقاط القوة:*
${result.strengths?.map(s => '• ' + s).join('\n') || 'إجابة طيبة وموفقة'}

⚠️ *الملاحظات والتوجيه:*
${result.missedPoints?.map(m => '• ' + m).join('\n') || 'لا توجد أخطاء'}

💡 *نصيحة المعلم والـ AI:*
${result.constructiveFeedback || ''}
--------------------------------
تم التصحيح والتدقيق عبر الذكاء الاصطناعي لمنصة كَنترول (Kontrol) ✓`;

    const phoneClean = (parentPhone || '').replace(/[^0-9]/g, '');
    const waUrl = phoneClean && phoneClean.length >= 10
      ? `https://wa.me/2${phoneClean}?text=${encodeURIComponent(waText)}`
      : `https://wa.me/?text=${encodeURIComponent(waText)}`;

    window.open(waUrl, '_blank');
  };

  const finalScore = result ? (adjustedScore !== null ? adjustedScore : result.score) : 0;

  return (
    <Modal onClose={onClose} label="تصحيح سؤال مقالي" className="sm:max-w-2xl">
      <ModalHeader
        title="تصحيح سؤال مقالي"
        description="صوّر إجابة الطالب، والذكاء الاصطناعي يقرا الخط ويقترح الدرجة. القرار الأخير ليك."
        onClose={onClose}
      />

      {error && (
        <p role="alert" className="note note-pen mt-4 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-1" />
          {error}
        </p>
      )}

      {!result ? (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_120px] gap-3">
            <div>
              <label htmlFor="essay-subject" className="field-label">المادة</label>
              <input id="essay-subject" type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className="field" placeholder="مثال: الفيزياء" />
            </div>
            <div className="order-last col-span-2 sm:order-none sm:col-span-1">
              <label htmlFor="essay-student" className="field-label">اسم الطالب (اختياري)</label>
              <input id="essay-student" type="text" value={studentName} onChange={(e) => setStudentName(e.target.value)} className="field" />
            </div>
            <div>
              <label htmlFor="essay-degree" className="field-label">درجة السؤال</label>
              <input id="essay-degree" type="number" min="1" max="100" value={maxDegree} onChange={(e) => setMaxDegree(e.target.value)} className="field text-center" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="essay-question" className="field-label">نص السؤال</label>
              <button type="button" onClick={handleLoadSample} className="btn-ghost btn-sm -ml-2">جرّب مثال جاهز</button>
            </div>
            <textarea id="essay-question" rows={2} value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="مثال: علل، اشرح، قارن بين…" className="field" />
          </div>

          <div>
            <label htmlFor="essay-model" className="field-label">الإجابة النموذجية</label>
            <textarea id="essay-model" rows={3} value={modelAnswer} onChange={(e) => setModelAnswer(e.target.value)} placeholder="النقط اللي لازم الطالب يكتبها علشان ياخد الدرجة كاملة" className="field" />
          </div>

          <div>
            <p className="field-label">صورة إجابة الطالب</p>
            {!imagePreview ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="btn-outline btn-lg cursor-pointer focus-within:ring-2 focus-within:ring-grade">
                  <Camera className="w-5 h-5" />
                  صوّر الورقة
                  <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={handleFileChange} />
                </label>
                <label className="btn-outline btn-lg cursor-pointer focus-within:ring-2 focus-within:ring-grade">
                  <Upload className="w-5 h-5" />
                  اختار صورة
                  <input ref={fileInputRef} type="file" accept="image/*" className="sr-only" onChange={handleFileChange} />
                </label>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-rule p-2.5">
                <img src={imagePreview} alt="ورقة الطالب" className="w-16 h-16 object-cover rounded-md" />
                <p className="flex-1 text-sm font-medium text-ink">الصورة جاهزة للتصحيح</p>
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                  }}
                  className="btn-ghost btn-sm"
                >
                  غيّر الصورة
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <button type="button" disabled={loading || !imagePreview} onClick={handleGrade} className="btn-primary flex-1">
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  بيقرا الورقة ويصحح…
                </>
              ) : 'صحّح الإجابة'}
            </button>
            <button type="button" onClick={onClose} className="btn-outline">إلغاء</button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <div className="flex items-center justify-between gap-4 rounded-lg bg-paper p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{result.verdict}</p>
              <p className="text-xs text-ink-500 truncate">{[studentName, subject].filter(Boolean).join('، ')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAdjustedScore(prev => Math.max(0, (prev !== null ? prev : result.score) - 0.5))}
                className="btn-icon border border-rule bg-white"
                aria-label="نقّص نص درجة"
                title="نقّص نص درجة"
              >
                <Minus className="w-4 h-4" />
              </button>
              <p className="min-w-[72px] text-center tabular" aria-live="polite">
                <span className="text-2xl font-bold text-ink">{finalScore}</span>
                <span className="block text-xs text-ink-500">من {result.maxDegree}</span>
              </p>
              <button
                type="button"
                onClick={() => setAdjustedScore(prev => Math.min(result.maxDegree, (prev !== null ? prev : result.score) + 0.5))}
                className="btn-icon border border-rule bg-white"
                aria-label="زوّد نص درجة"
                title="زوّد نص درجة"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <ResultBlock title="اللي اتقرا من خط الطالب"><p>«{result.extractedText}»</p></ResultBlock>
          {result.strengths && result.strengths.length > 0 && (
            <ResultBlock title="كتبه صح" tone="text-grade-700"><BulletList items={result.strengths} /></ResultBlock>
          )}
          {result.missedPoints && result.missedPoints.length > 0 && (
            <ResultBlock title="ناقص في الإجابة" tone="text-pen"><BulletList items={result.missedPoints} /></ResultBlock>
          )}
          {result.constructiveFeedback && (
            <ResultBlock title="نصيحة للطالب"><p>{result.constructiveFeedback}</p></ResultBlock>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <button type="button" onClick={handleShareWhatsApp} className="btn-primary flex-1">
              <Share2 className="w-4 h-4" />
              ابعت التقرير على واتساب
            </button>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setImageFile(null);
                setImagePreview(null);
                setAdjustedScore(null);
              }}
              className="btn-outline"
            >
              صحّح ورقة تانية
            </button>
          </div>
        </div>
      )}
    </Modal>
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
