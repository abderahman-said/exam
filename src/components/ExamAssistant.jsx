import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, RefreshCw, X } from 'lucide-react';
import { examsAPI } from '../services/api';
import Modal from './Modal';
import MathText from './MathText';
import { notify } from './Feedback';
import { questionsLabel } from '../utils/arabicCount';

const OFFLINE = 'مقدرناش نوصل للمساعد. اتأكد من النت وجرّب تاني.';
const FEW_LEFT = 5;

const EXAM_IDEAS = [
  'إيه أكتر سؤال الفصل غلط فيه وليه؟',
  'مين من الطلبة محتاج متابعة؟',
  'جهّزلي مراجعة للحصة الجاية على الغلط الشايع',
];
const STUDENT_IDEAS = [
  'ليه خد الدرجة دي؟',
  'إيه اللي محتاج يذاكره؟',
  'اكتبلي رسالة لولي أمره عن مستواه',
];

/**
 * المدرس بيسأل عن نتايج امتحانه. attempt: لو فاتح إجابات طالب معيّن، فالكلام عنه.
 * messages بتتحفظ عند الصفحة، فالمحادثة بتفضل لو قفل الشاشة ورجعلها
 */
export default function ExamAssistant({ exam, attempt = null, messages, onMessages, onClose }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState(null);
  const [copied, setCopied] = useState(null);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const nextId = useRef(messages.length);
  const add = (message) => onMessages((prev) => [...prev, { id: `${Date.now()}-${nextId.current++}`, ...message }]);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages, loading]);

  const request = async (question, before) => {
    setLoading(true);
    try {
      // السؤال اللي مااتردش عليه مالوش لازمة في المحادثة
      const history = before.filter((m) => !m.failed).map(({ role, content }) => ({ role, content }));
      const { data } = await examsAPI.askAssistant(exam.id, { message: question, history, attemptId: attempt?.id });
      add({ role: 'assistant', content: data.reply });
      setRemaining(data.remaining);
    } catch (err) {
      const outOfTries = err.response?.data?.remaining === 0;
      if (outOfTries) setRemaining(0);
      add({ role: 'assistant', content: err.response?.data?.error || OFFLINE, failed: true, retry: outOfTries ? null : question });
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const ask = (value) => {
    const question = value.trim();
    if (!question || loading) return;
    add({ role: 'teacher', content: question });
    setText('');
    request(question, messages);
  };

  const retry = (failed) => {
    onMessages((prev) => prev.filter((m) => m.id !== failed.id));
    // السؤال نفسه موجود قبل رسالة العطل، وبيتبعت لوحده مش مع المحادثة
    const at = messages.findIndex((m) => m.id === failed.id);
    request(failed.retry, messages.slice(0, Math.max(0, at - 1)));
  };

  const copy = async (message) => {
    try {
      await navigator.clipboard.writeText(message.content.replace(/\*\*/g, ''));
      setCopied(message.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      notify('الرد مااتنسخش. حدّده بإيدك وانسخه.', 'error');
    }
  };

  return (
    <Modal onClose={onClose} label="مساعد المدرس" className="!p-0 !overflow-hidden flex flex-col h-[92dvh] sm:h-[680px] sm:max-w-2xl">
      <header className="on-ink bg-ink text-white pr-5 pl-2 h-16 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="font-bold text-base">مساعد المدرس</h2>
          <p className="text-xs text-ink-300 truncate">
            {attempt ? `${attempt.studentName}، ${attempt.score} من ${exam.totalDegree}` : exam.title}
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn-icon" aria-label="إغلاق" title="إغلاق"><X className="w-5 h-5" /></button>
      </header>

      <div className="flex-1 p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 bg-paper" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="text-sm text-ink-700">
              {attempt ? `اسأل عن درجة ${attempt.studentName} وإجاباته في الامتحان ده.` : 'اسأل عن نتايج الامتحان، أو عن طالب باسمه.'}
            </p>
            <ul className="mt-3 space-y-2">
              {(attempt ? STUDENT_IDEAS : EXAM_IDEAS).map((idea) => (
                <li key={idea}>
                  <button type="button" onClick={() => ask(idea)} disabled={loading} className="btn-outline h-auto min-h-[44px] py-2 whitespace-normal text-right justify-start">{idea}</button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((m) => {
          const mine = m.role === 'teacher';
          return (
            <div key={m.id} className={`w-fit max-w-[92%] sm:max-w-[85%] ${mine ? 'mr-auto' : ''}`}>
              <div className={`px-4 py-3 rounded-sheet text-sm break-words ${mine ? 'bg-ink text-white rounded-bl-sm whitespace-pre-line' : m.failed ? 'note note-warn rounded-br-sm' : 'bg-white border border-rule rounded-br-sm'}`}>
                {mine || m.failed ? m.content : <Reply text={m.content} />}
              </div>
              {m.retry && (
                <button type="button" onClick={() => retry(m)} disabled={loading} className="btn-ghost btn-sm px-2 mt-1 text-ink">
                  <RefreshCw className="w-3.5 h-3.5" />
                  جرّب تاني
                </button>
              )}
              {!mine && !m.failed && (
                <button type="button" onClick={() => copy(m)} className="btn-ghost btn-sm px-2 mt-1">
                  {copied === m.id ? <Check className="w-3.5 h-3.5 text-grade" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === m.id ? 'اتنسخ' : 'انسخ الرد'}
                </button>
              )}
            </div>
          );
        })}

        {loading && (
          <p role="status" className="w-fit flex items-center gap-3 px-4 py-3 rounded-sheet rounded-br-sm bg-white border border-rule text-sm text-ink-600">
            <span className="spinner" aria-hidden="true" />
            بيراجع النتايج…
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); ask(text); }}
        className="flex flex-wrap items-center gap-2 p-3 sm:p-4 border-t border-rule shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <label htmlFor="assistant-question" className="sr-only">سؤالك للمساعد</label>
        <input
          id="assistant-question"
          ref={inputRef}
          type="text"
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          placeholder={attempt ? 'اسأل عن إجابات الطالب ده' : 'اسأل عن النتايج أو عن طالب'}
          autoComplete="off"
          className="field flex-1 min-w-0"
        />
        <button type="submit" disabled={loading || !text.trim()} className="btn-primary">اسأل</button>
        <p className="basis-full text-xs text-ink-600">
          {remaining !== null && remaining <= FEW_LEFT && <span className="font-semibold text-warn-700">{remaining === 0 ? 'خلّصت أسئلة النهارده. ' : `فاضلك ${questionsLabel(remaining)} النهارده. `}</span>}
          المساعد ممكن يغلط، ومابيغيّرش درجات. الأسئلة والإجابات بتتبعت لـ Google Gemini، وأسماء الطلبة في الكشف بتتبدّل برموز.{' '}
          <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-4">الخصوصية</a>
        </p>
      </form>
    </Modal>
  );
}

/** سطور عادية، ونقط بتبدأ بـ «- »، وكلام تقيل بين نجمتين */
function Reply({ text }) {
  return (
    <div className="space-y-1.5">
      {text.split('\n').filter((line) => line.trim()).map((line, i) => {
        const bullet = /^\s*[-*•]\s+/.exec(line);
        const body = <Line text={bullet ? line.slice(bullet[0].length) : line} />;
        return bullet
          ? <p key={i} className="flex gap-2"><span aria-hidden="true">•</span><span className="min-w-0">{body}</span></p>
          : <p key={i}>{body}</p>;
      })}
    </div>
  );
}

function Line({ text }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2
    ? <strong key={i} className="font-bold"><MathText>{part}</MathText></strong>
    : <MathText key={i}>{part}</MathText>));
}
