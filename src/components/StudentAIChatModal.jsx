import React, { useState, useEffect, useRef } from 'react';
import { Check, Copy, Maximize2, Minimize2, RefreshCw, X } from 'lucide-react';
import { confirmAction } from './Feedback';
import Modal from './Modal';
import { studentAPI } from '../services/api';

// دالة مساعدة لفك نصوص الأسئلة المخزنة بتنسيق JSON إن وجدت
function getCleanQuestionText(raw) {
  if (!raw) return '';
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.question) return parsed.question;
    } catch (e) {}
  }
  return String(raw);
}

export default function StudentAIChatModal({ 
  isOpen, 
  onClose, 
  studentName = '',
  contextQuestion = null,
  onClearContext = null
}) {
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: `أهلاً، أنا مستر كَنترول.
اكتب سؤالك أو المسألة زي ما هي في أي مادة، وهشرحهالك خطوة بخطوة.`,
      timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [activeContext, setActiveContext] = useState(contextQuestion);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const lastProcessedContextRef = useRef(null);

  // تحديث سياق السؤال واستدعاء Gemini AI مباشرة لتحليله
  useEffect(() => {
    if (contextQuestion && isOpen) {
      setActiveContext(contextQuestion);

      const contextKey = `${contextQuestion.examTitle}-${contextQuestion.questionIndex}-${contextQuestion.studentAnswer}`;
      if (lastProcessedContextRef.current === contextKey) {
        return; // تجنب التكرار لنفس السؤال
      }
      lastProcessedContextRef.current = contextKey;

      const qText = getCleanQuestionText(contextQuestion.questionText);
      const qNum = contextQuestion.questionIndex || 1;
      const examName = contextQuestion.examTitle || 'الامتحان';

      // 1. رسالة استفسار تلقائية تظهر كأن الطالب يطلب الشرح
      const userAskMsg = {
        id: 'user-ask-' + Date.now(),
        role: 'user',
        content: `يا مستر، أخطأت في السؤال رقم (${qNum}) من امتحان "${examName}" ومحتاجك تشرحهولي:
**السؤال:** "${qText || 'سؤال في ' + (contextQuestion.subject || 'المادة')}"
• إجابتي التي اخترتها: (${contextQuestion.studentAnswer || 'فارغ'})
• الإجابة الصحيحة النموذجية: (${contextQuestion.correctAnswer || 'غير محدد'})
ممكن تشرحلي الفكرة وازاي أحله وليه اختياري كان غلط؟`,
        timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, userAskMsg]);
      setLoading(true);

      // 2. استدعاء Google Gemini AI مباشرة لتقديم الشرح الحي الفوري!
      studentAPI.aiChat({
        message: `اشرحلي السؤال رقم (${qNum}) من امتحان "${examName}". السؤال: "${qText}". إجابتي السابقة كانت (${contextQuestion.studentAnswer}) والإجابة الصحيحة هي (${contextQuestion.correctAnswer}). وضح لي فكرة السؤال، ولماذا خياري كان خطأ، وخطوات الحل النموذجي.`,
        history: [],
        subject: contextQuestion.subject || 'جميع المواد',
        contextQuestion: contextQuestion
      }).then(res => {
        const aiReply = res.data?.reply || 'أهلاً بك يا بطل! السؤال ده فكرته ممتازة، تعال نفهمها سوا خطوة بخطوة!';
        setMessages(prev => [
          ...prev,
          {
            id: 'ai-reply-' + Date.now(),
            role: 'assistant',
            content: aiReply,
            timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
            provider: res.data?.provider || 'Google Gemini AI Tutor'
          }
        ]);
      }).catch(err => {
        console.error('Failed to get AI explanation for question context:', err);
        setMessages(prev => [
          ...prev,
          {
            id: 'ai-err-' + Date.now(),
            role: 'assistant',
            content: (err.response?.status === 429 && err.response.data?.error) || `بخصوص السؤال رقم (${qNum}) من "${examName}": الإجابة الصحيحة هي (${contextQuestion.correctAnswer}). اكتب لي الجزئية اللي حسيتها مش واضحة في السؤال وهشرحهالك فوراً بمثال مبسط!`,
            timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      }).finally(() => {
        setLoading(false);
      });
    }
  }, [contextQuestion, isOpen]);

  // التمرير التلقائي لآخر رسالة
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // التركيز على حقل الإدخال عند فتح النافذة
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  const handleSendMessage = async (customText = null) => {
    const textToSend = customText || inputMessage;
    if (!textToSend.trim() || loading) return;

    const userMsg = {
      id: 'user-' + Date.now(),
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInputMessage('');
    setLoading(true);

    try {
      // تجهيز سجل المحادثة
      const history = newMessages
        .filter(m => m.id !== 'welcome')
        .map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          content: m.content
        }));

      const res = await studentAPI.aiChat({
        message: textToSend.trim(),
        history,
        subject: 'كشف تلقائي بالذكاء الاصطناعي لكافة المواد',
        contextQuestion: activeContext
      });

      const aiReply = res.data?.reply || 'عفواً يا بطل، حصل خطأ بسيط في الاتصال. اعد كتابة سؤالك وهكون معاك!';

      setMessages(prev => [
        ...prev,
        {
          id: 'ai-' + Date.now(),
          role: 'assistant',
          content: aiReply,
          timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
          provider: res.data?.provider
        }
      ]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [
        ...prev,
        {
          id: 'err-' + Date.now(),
          role: 'assistant',
          content: (err.response?.status === 429 && err.response.data?.error) || 'عذراً يا بطل، واجهت مشكلة في الاتصال بالخادم. يرجى التأكد من اتصال الإنترنت وإعادة المحاولة. مستر كَنترول في انتظارك!',
          timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyText = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearChat = async () => {
    if (await confirmAction({ title: 'تبدأ محادثة جديدة؟', body: 'الرسايل الحالية هتتمسح.', confirmLabel: 'ابدأ من جديد' })) {
      setMessages([
        {
          id: 'welcome-' + Date.now(),
          role: 'assistant',
          content: `بدأنا من جديد. اكتب سؤالك في أي مادة.`,
          timestamp: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
        }
      ]);
      setActiveContext(null);
      lastProcessedContextRef.current = null;
      if (onClearContext) onClearContext();
    }
  };

  if (!isOpen) return null;

  const dropContext = () => {
    setActiveContext(null);
    lastProcessedContextRef.current = null;
    if (onClearContext) onClearContext();
  };

  return (
    <Modal
      onClose={onClose}
      label="مستر كَنترول"
      className={`!p-0 !overflow-hidden flex flex-col h-[92dvh] ${isMaximized ? 'sm:h-[94dvh] sm:max-w-4xl' : 'sm:h-[680px] sm:max-w-2xl'}`}
    >
      <header className="on-ink bg-ink text-white pr-5 pl-2 h-16 flex items-center justify-between shrink-0">
        <div>
          <h2 className="font-bold text-base">مستر كَنترول{studentName ? ` مع ${studentName.split(' ')[0]}` : ''}</h2>
          <p className="text-xs text-ink-300">شرح بالذكاء الاصطناعي في كل المواد</p>
        </div>
        <div className="flex items-center">
          <button onClick={handleClearChat} className="btn-icon" aria-label="ابدأ محادثة جديدة" title="ابدأ محادثة جديدة"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={() => setIsMaximized(!isMaximized)} className="btn-icon hidden sm:inline-flex" aria-label={isMaximized ? 'صغّر النافذة' : 'كبّر النافذة'} title={isMaximized ? 'صغّر النافذة' : 'كبّر النافذة'}>
            {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={onClose} className="btn-icon" aria-label="إغلاق" title="إغلاق"><X className="w-5 h-5" /></button>
        </div>
      </header>

      {activeContext && (
        <div className="px-5 py-3 border-b border-rule flex items-center gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink truncate">
              سؤال {activeContext.questionIndex || 1}: {getCleanQuestionText(activeContext.questionText)}
            </p>
            <p className="text-xs">
              <span className="text-pen">إجابتك {activeContext.studentAnswer || 'فاضية'}</span>
              <span className="text-grade-700 mr-3">الصح {activeContext.correctAnswer || 'غير محدد'}</span>
            </p>
          </div>
          <button onClick={dropContext} className="btn-ghost btn-sm">سؤال تاني</button>
        </div>
      )}

      <div className="flex-1 p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 bg-paper" aria-live="polite">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`w-fit max-w-[88%] sm:max-w-[80%] ${isUser ? 'mr-auto' : ''}`}>
              <div className={`px-4 py-3 rounded-sheet text-sm whitespace-pre-line break-words ${isUser ? 'bg-ink text-white rounded-bl-sm' : 'bg-white border border-rule rounded-br-sm'}`}>
                <RichText text={msg.content} />
              </div>
              <div className={`mt-1 flex items-center gap-2 px-1 text-xs text-ink-500 tabular ${isUser ? 'justify-end' : ''}`}>
                {msg.timestamp}
                {!isUser && !msg.id.startsWith('welcome') && (
                  <button onClick={() => handleCopyText(msg.id, msg.content)} className="btn-ghost btn-sm px-2">
                    {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-grade" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === msg.id ? 'اتنسخ' : 'انسخ'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {loading && (
          <p role="status" className="w-fit flex items-center gap-3 px-4 py-3 rounded-sheet rounded-br-sm bg-white border border-rule text-sm text-ink-600">
            <span className="spinner" aria-hidden="true" />
            بيكتب الشرح…
          </p>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="flex flex-wrap items-center gap-2 p-3 sm:p-4 border-t border-rule shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <label htmlFor="ai-question" className="sr-only">سؤالك</label>
        <input
          id="ai-question"
          ref={inputRef}
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder="اكتب سؤالك في أي مادة"
          disabled={loading}
          autoComplete="off"
          className="field flex-1 min-w-0"
        />
        <button type="submit" disabled={loading || !inputMessage.trim()} className="btn-primary">ابعت</button>
        <p className="basis-full text-xs text-ink-600">
          كلامك بيتبعت لـ Google Gemini علشان يرد عليك، فماتكتبش حاجة شخصية.{' '}
          <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-4">الخصوصية</a>
        </p>
      </form>
    </Modal>
  );
}

/** الشرح بييجي بنجمتين حوالين الكلام المهم: بنعرضه خط تقيل بدل النجوم */
function RichText({ text }) {
  return String(text).split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-bold">{part}</strong> : part));
}
