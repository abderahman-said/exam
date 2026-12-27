import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

/* مخزن صغير خارج React علشان أي دالة تقدر تنادي notify / confirmAction من غير context */
let state = { toasts: [], confirm: null };
const listeners = new Set();
let nextId = 1;

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const dismiss = (id) => setState({ toasts: state.toasts.filter((t) => t.id !== id) });

/** رسالة قصيرة مابتوقفش الشغل. tone: 'success' | 'error' */
export function notify(message, tone = 'success') {
  const id = nextId++;
  // رسائل السيرفر فيها إيموجي أحياناً
  const text = String(message).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim();
  setState({ toasts: [...state.toasts.slice(-2), { id, message: text, tone }] });
  setTimeout(() => dismiss(id), tone === 'error' ? 9000 : 5000);
}

/** بديل window.confirm. بيرجّع Promise<boolean> */
export function confirmAction({ title, body, confirmLabel = 'تأكيد', danger = false }) {
  return new Promise((resolve) => {
    state.confirm?.resolve(false);
    setState({ confirm: { title, body, confirmLabel, danger, resolve } });
  });
}

function ConfirmDialog({ request }) {
  const ref = useRef(null);
  const answer = useRef(false);

  useEffect(() => {
    ref.current.showModal();
  }, []);

  const close = (value) => {
    answer.current = value;
    ref.current.close();
  };

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setState({ confirm: null });
        request.resolve(answer.current);
      }}
      aria-labelledby="confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-sheet bg-white p-5 sm:p-6 text-right text-ink shadow-lift animate-pop backdrop:bg-ink/60"
    >
      <h2 id="confirm-title" className="text-base font-bold">{request.title}</h2>
      {request.body && <p className="mt-2 text-sm text-ink-600 whitespace-pre-line">{request.body}</p>}
      <div className="mt-6 flex gap-2">
        <button type="button" autoFocus onClick={() => close(true)} className={`${request.danger ? 'btn-danger' : 'btn-primary'} flex-1`}>
          {request.confirmLabel}
        </button>
        <button type="button" onClick={() => close(false)} className="btn-outline flex-1">رجوع</button>
      </div>
    </dialog>
  );
}

export default function FeedbackHost() {
  const { toasts, confirm } = useSyncExternalStore(subscribe, () => state, () => state);
  const host = useRef(null);

  // popover بيخلي الرسالة تظهر فوق أي <dialog> مفتوح
  useEffect(() => {
    const el = host.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts]);

  return (
    <>
      <div
        ref={host}
        popover="manual"
        role="status"
        aria-live="polite"
        className="fixed inset-x-0 top-auto bottom-24 lg:bottom-6 m-0 mx-auto w-[calc(100%-2rem)] max-w-md bg-transparent p-0 overflow-visible space-y-2"
      >
        {toasts.map((t) => (
          <div key={t.id} className="flex items-start gap-3 rounded-lg bg-ink py-3 pr-4 pl-2 text-sm text-white shadow-lift animate-pop on-ink">
            {t.tone === 'error'
              ? <AlertCircle className="mt-0.5 w-5 h-5 shrink-0 text-[#FF9E94]" />
              : <CheckCircle2 className="mt-0.5 w-5 h-5 shrink-0 text-grade-300" />}
            <p className="flex-1 whitespace-pre-line">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} className="btn-icon w-8 h-8 -my-1" aria-label="إخفاء الرسالة">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      {confirm && <ConfirmDialog key={confirm.title} request={confirm} />}
    </>
  );
}
