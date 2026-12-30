import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, Check, Copy, ImagePlus, Maximize2, Minimize2, RefreshCw, Send, Square, X } from 'lucide-react';
import ChatReply from './ChatReply';
import { confirmAction, notify } from './Feedback';
import MathText from './MathText';
import Modal from './Modal';
import { keepTutorChat, savedTutorChat, streamTutorChat } from '../services/tutorChat';
import { timesLabel } from '../utils/arabicCount';
import { toPlainText } from '../utils/chatText';
import { fileToSheetImage } from '../utils/image';

const OFFLINE = 'مقدرناش نوصل لمستر كَنترول. اتأكد من النت وجرّب تاني.';
const MAX_MESSAGE = 2000;
const HISTORY = 10;
const FEW_LEFT = 3;
const IDEAS = [
  'اشرحلي قانون أوم بمثال من البيت',
  'إيه الفرق بين الحال والتمييز؟',
  'اعملّي 5 أسئلة تدريب على المعادلات ومعاهم الحل',
  'نظّملي جدول مذاكرة لأسبوع الامتحانات',
];

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function StudentAIChatModal({ isOpen, onClose, studentId = '', studentName = '', contextQuestion = null, onClearContext }) {
  const [messages, setMessages] = useState(() => savedTutorChat(studentId));
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [writing, setWriting] = useState(null); // الرد وهو بيتكتب. null: مفيش رد شغال
  const [remaining, setRemaining] = useState(null);
  const [copied, setCopied] = useState(null);
  const [maximized, setMaximized] = useState(false);
  const [context, setContext] = useState(null);
  const [atEnd, setAtEnd] = useState(true);
  const running = useRef(null);
  const lastContext = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const loading = writing !== null;

  const add = (message) => setMessages((prev) => [...prev, { id: newId(), ...message }]);

  useEffect(() => keepTutorChat(studentId, messages), [messages, studentId]);

  useEffect(() => () => running.current?.abort(), []);

  // الطالب طلع يقرا اللي فوق: مابننزّلوش لتحت غصب عنه
  useEffect(() => {
    if (isOpen && atEnd) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, writing, isOpen, atEnd]);

  useEffect(() => {
    // على الموبايل الكيبورد بيغطي نص الشاشة، فبيفتح لما الطالب يلمس الخانة بس
    if (isOpen && window.matchMedia('(any-pointer: fine)').matches) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 140)}px`;
  }, [text, isOpen]);

  /** before: المحادثة قبل السؤال ده. الخدمة لو ماردتش، الطالب بيعرف ومعاه زرار يجرّب بنفس السؤال */
  const request = async (question, before) => {
    const control = new AbortController();
    running.current = control;
    let soFar = '';
    setWriting('');
    setAtEnd(true);
    const history = before.filter((m) => !m.failed).slice(-HISTORY)
      .map((m) => ({ role: m.role, content: m.content || 'بعتّ صورة سؤال' }));
    try {
      const result = await streamTutorChat({ ...question, history }, {
        signal: control.signal,
        onText: (value) => { soFar = value; setWriting(value); },
      });
      if (Number.isFinite(result.remaining)) setRemaining(result.remaining);
      add({ role: 'model', content: result.reply, more: result.saved ? question : null });
    } catch (err) {
      if (control.signal.aborted) {
        if (soFar.trim()) add({ role: 'model', content: soFar.trim(), stopped: true });
        else add({ role: 'model', content: 'وقّفت الرد.', failed: true, retry: question });
        return;
      }
      console.error('Tutor chat failed:', err);
      const data = err.response?.data;
      const outOfTries = err.response?.status === 429 && data?.remaining === 0;
      if (outOfTries) setRemaining(0);
      add({ role: 'model', content: data?.error || OFFLINE, failed: true, retry: outOfTries ? null : question });
    } finally {
      if (running.current === control) running.current = null;
      setWriting(null);
    }
  };

  const ask = (value, extra = {}) => {
    const message = value.trim();
    if ((!message && !image) || loading) return;
    const question = { message, image: image || undefined, contextQuestion: context || undefined, ...extra };
    add({ role: 'user', content: message, image });
    setText('');
    setImage(null);
    request(question, messages);
  };

  const retry = (failed) => {
    if (loading) return;
    const at = messages.findIndex((m) => m.id === failed.id);
    setMessages((prev) => prev.filter((m) => m.id !== failed.id));
    // السؤال نفسه موجود قبل رسالة العطل، وبيتبعت لوحده مش مع المحادثة
    request(failed.retry, messages.slice(0, Math.max(0, at - 1)));
  };

  const explainMore = (answer) => {
    if (loading) return;
    add({ role: 'user', content: 'اشرحهالي بالتفصيل خطوة بخطوة.' });
    request({ ...answer.more, message: `${answer.more.message}\n\nاشرحهالي بالتفصيل خطوة بخطوة.`.slice(0, MAX_MESSAGE), detailed: true }, messages);
  };

  // «اسأل مستر كَنترول» جنب سؤال في النتيجة أو بنك الأخطاء: بيتشرح على طول
  useEffect(() => {
    if (!contextQuestion || !isOpen || loading) return;
    const key = JSON.stringify([contextQuestion.examTitle, contextQuestion.questionIndex, contextQuestion.studentAnswer]);
    if (lastContext.current === key) return;
    lastContext.current = key;
    setContext(contextQuestion);
    const message = `اشرحلي سؤال ${contextQuestion.questionIndex || 1} من «${contextQuestion.examTitle || 'الامتحان'}»: فكرته إيه، وإجابتي غلط ليه، وأوصل للصح إزاي؟`;
    add({ role: 'user', content: message });
    request({ message, contextQuestion }, []);
  }, [contextQuestion, isOpen, loading]);

  const dropContext = () => {
    setContext(null);
    lastContext.current = null;
    onClearContext?.();
  };

  const startOver = async () => {
    if (messages.length > 0 && !await confirmAction({ title: 'تبدأ محادثة جديدة؟', body: 'الرسايل الحالية هتتمسح.', confirmLabel: 'ابدأ من جديد' })) return;
    running.current?.abort();
    dropContext();
    setMessages([]);
  };

  const attach = async (file) => {
    if (!file) return;
    try {
      setImage(await fileToSheetImage(file, 1600, 0.8));
      inputRef.current?.focus();
    } catch {
      notify('الصورة مااتفتحتش. جرّب صورة تانية.', 'error');
    }
  };

  const copy = async (message) => {
    try {
      await navigator.clipboard.writeText(toPlainText(message.content));
      setCopied(message.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      notify('الرد مااتنسخش. حدّده بإيدك وانسخه.', 'error');
    }
  };

  if (!isOpen) return null;

  const firstName = studentName.split(' ')[0];
  const onKeyDown = (e) => {
    // على الموبايل Enter سطر جديد، والإرسال من الزرار
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || !window.matchMedia('(any-pointer: fine)').matches) return;
    e.preventDefault();
    ask(text);
  };

  return (
    <Modal
      onClose={onClose}
      label="مستر كَنترول"
      className={`!p-0 !overflow-hidden flex flex-col h-[92dvh] ${maximized ? 'sm:h-[94dvh] sm:max-w-4xl' : 'sm:h-[680px] sm:max-w-2xl'}`}
    >
      <header className="on-ink bg-ink text-white pr-5 pl-2 h-16 flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <h2 className="font-bold text-base">مستر كَنترول</h2>
          <p className="text-xs text-ink-300 truncate">اسأله في أي مادة، بالكتابة أو بصورة</p>
        </div>
        <div className="flex items-center">
          <button type="button" onClick={startOver} className="btn-icon" aria-label="ابدأ محادثة جديدة" title="ابدأ محادثة جديدة"><RefreshCw className="w-4 h-4" /></button>
          <button type="button" onClick={() => setMaximized(!maximized)} className="btn-icon hidden sm:inline-flex" aria-label={maximized ? 'صغّر النافذة' : 'كبّر النافذة'} title={maximized ? 'صغّر النافذة' : 'كبّر النافذة'}>
            {maximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="إغلاق" title="إغلاق"><X className="w-5 h-5" /></button>
        </div>
      </header>

      {context && (
        <div className="px-5 py-3 border-b border-rule flex items-center gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink truncate">سؤال {context.questionIndex || 1}: <MathText>{context.questionText}</MathText></p>
            <p className="text-xs truncate">
              <span className="text-pen">إجابتك {context.studentAnswer || 'فاضية'}</span>
              <span className="text-grade-700 mr-3">الصح {context.correctAnswer || 'غير محدد'}</span>
            </p>
          </div>
          <button type="button" onClick={dropContext} className="btn-ghost btn-sm">سؤال تاني</button>
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        <div
          ref={listRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setAtEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 60);
          }}
          className="h-full p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 bg-paper"
          role="log"
          aria-busy={loading}
        >
          {messages.length === 0 && !loading && (
            <div>
              <p className="text-lg font-bold text-ink">{firstName ? `أهلاً يا ${firstName}، ` : ''}محتاج مساعدة في إيه؟</p>
              <p className="mt-1 text-sm text-ink-600">اكتب سؤالك زي ما هو، أو صوّره من الكتاب.</p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {IDEAS.map((idea) => (
                  <li key={idea}>
                    <button type="button" onClick={() => ask(idea)} className="btn-outline w-full h-full min-h-[48px] py-2 whitespace-normal text-right justify-start">{idea}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {messages.map((m) => (m.role === 'user' ? (
            <div key={m.id} className="w-fit max-w-[88%] sm:max-w-[80%] mr-auto px-4 py-3 rounded-sheet rounded-bl-sm bg-ink text-white text-sm break-words whitespace-pre-line">
              {m.image && <img src={m.image} alt="صورة السؤال" className="max-h-56 rounded-lg mb-2 last:mb-0" />}
              {m.hadImage && <p className="text-xs text-ink-300">بعتّ صورة سؤال</p>}
              {m.content && <MathText>{m.content}</MathText>}
            </div>
          ) : (
            <div key={m.id} className="max-w-full">
              <div className={`px-4 py-3 rounded-sheet rounded-br-sm text-sm break-words ${m.failed ? 'note note-warn w-fit' : 'bg-white border border-rule'}`}>
                {m.failed ? m.content : <ChatReply text={m.content} />}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1 px-1 text-xs text-ink-500">
                {m.stopped && <span className="px-1">وقّفت الرد هنا</span>}
                {m.more && <button type="button" onClick={() => explainMore(m)} disabled={loading} className="btn-outline btn-sm">اشرحهالي بالتفصيل</button>}
                {m.retry && (
                  <button type="button" onClick={() => retry(m)} disabled={loading} className="btn-ghost btn-sm px-2 text-ink">
                    <RefreshCw className="w-3.5 h-3.5" />
                    جرّب تاني
                  </button>
                )}
                {!m.failed && (
                  <button type="button" onClick={() => copy(m)} className="btn-ghost btn-sm px-2">
                    {copied === m.id ? <Check className="w-3.5 h-3.5 text-grade" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied === m.id ? 'اتنسخ' : 'انسخ'}
                  </button>
                )}
              </div>
            </div>
          )))}

          {loading && (writing
            ? <div className="px-4 py-3 rounded-sheet rounded-br-sm bg-white border border-rule text-sm break-words"><ChatReply text={writing} /></div>
            : (
              <p role="status" className="w-fit flex items-center gap-3 px-4 py-3 rounded-sheet rounded-br-sm bg-white border border-rule text-sm text-ink-600">
                <span className="spinner" aria-hidden="true" />
                بيفكّر…
              </p>
            ))}
        </div>
        {!atEnd && (
          <button type="button" onClick={() => setAtEnd(true)} className="absolute bottom-3 right-1/2 translate-x-1/2 btn-outline btn-sm rounded-full shadow-lift">
            <ArrowDown className="w-4 h-4" />
            آخر الرد
          </button>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="p-3 sm:p-4 border-t border-rule shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {image && (
          <div className="mb-2 flex items-center gap-3">
            <img src={image} alt="الصورة اللي هتتبعت" className="h-16 rounded-lg border border-rule" />
            <button type="button" onClick={() => setImage(null)} className="btn-ghost btn-sm"><X className="w-4 h-4" />شيل الصورة</button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="btn-icon h-11 w-11 cursor-pointer focus-within:ring-2 focus-within:ring-brand" title="ابعت صورة سؤال">
            <ImagePlus className="w-5 h-5" />
            <span className="sr-only">ابعت صورة سؤال</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <label htmlFor="ai-question" className="sr-only">سؤالك</label>
          <textarea
            id="ai-question"
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={MAX_MESSAGE}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={image ? 'عايز إيه منها؟' : 'اكتب سؤالك'}
            className="field flex-1 min-w-0 !min-h-[44px] resize-none"
          />
          {loading ? (
            <button type="button" onClick={() => running.current?.abort()} className="btn-ink"><Square className="w-4 h-4" fill="currentColor" />وقّف</button>
          ) : (
            <button type="submit" disabled={!text.trim() && !image} className="btn-primary"><Send className="w-4 h-4 -scale-x-100" />ابعت</button>
          )}
        </div>
        <p className="mt-2 text-xs text-ink-600">
          {remaining !== null && remaining <= FEW_LEFT && (
            <span className="font-semibold text-warn-700">{remaining === 0 ? 'خلّصت أسئلتك المتاحة. ' : `فاضلك ${timesLabel(remaining)}. `}</span>
          )}
          ممكن يغلط، فراجع المهم مع مدرسك. كلامك والصور بيتبعتوا لـ Google Gemini، فماتبعتش حاجة شخصية.{' '}
          <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-4">الخصوصية</a>
        </p>
      </form>
    </Modal>
  );
}
