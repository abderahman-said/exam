import React, { useId, useRef, useState } from 'react';
import { Check, Copy, ImageUp } from 'lucide-react';
import FileDrop from './FileDrop';
import { fileToSheetImage } from '../utils/image';

/**
 * الدفع بالتحويل: يختار الحساب، يحوّل من موبايله، ويرفع صورة الإيصال.
 * نفس النموذج للمعلم اللي بيشترك، وللطالب اللي بيدفع المصاريف.
 */
export default function ReceiptForm({ accounts, amount, hint, onSubmit }) {
  const [method, setMethod] = useState(accounts[0].method);
  const [copied, setCopied] = useState('');
  const [receipt, setReceipt] = useState('');
  const [reading, setReading] = useState(false);
  const [transactionRef, setTransactionRef] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const fileInput = useRef(null);
  const id = useId(); // ممكن يبقى فيه أكتر من نموذج في صفحة الطالب

  const copy = async (account) => {
    try {
      await navigator.clipboard.writeText(account);
      setCopied(account);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setError('النسخ مش شغال على جهازك. اكتب الرقم بإيدك.');
    }
  };

  const pickImage = async (file) => {
    setError('');
    setReading(true);
    try {
      setReceipt(await fileToSheetImage(file, 1500, 0.72));
    } catch {
      setError('الملف ده مش بيفتح كصورة. ارفع سكرين شوت للإيصال.');
    } finally {
      setReading(false);
      fileInput.current.value = '';
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!receipt) {
      setError('ارفع صورة الإيصال الأول.');
      fileInput.current.focus();
      return;
    }
    setError('');
    setSending(true);
    try {
      await onSubmit({ method, receipt, transactionRef: transactionRef.trim() });
    } catch (err) {
      setError(err.response?.data?.error || 'الإيصال ماتبعتش. راجع النت وجرّب تاني.');
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset>
        <legend className="field-label">1. حوّل {amount.toLocaleString()} ج.م على</legend>
        <div className="rounded-lg border border-rule bg-white divide-y divide-rule">
          {accounts.map((a) => (
            <div key={a.method} className="flex items-center gap-3 p-3">
              <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                <input
                  type="radio"
                  name={`${id}method`}
                  checked={method === a.method}
                  onChange={() => setMethod(a.method)}
                  className="mt-1.5 w-4 h-4 shrink-0"
                />
                <span className="min-w-0">
                  <span className="block text-sm text-ink-600">{a.label}</span>
                  <bdi dir="ltr" className="block text-base font-semibold text-ink break-all tabular">{a.account}</bdi>
                </span>
              </label>
              <button type="button" onClick={() => copy(a.account)} className="btn-outline btn-sm shrink-0" aria-label={`انسخ حساب ${a.label}`}>
                {copied === a.account ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
                {copied === a.account ? 'اتنسخ' : 'انسخ'}
              </button>
            </div>
          ))}
        </div>
      </fieldset>

      <div>
        <p className="field-label">2. ارفع صورة الإيصال</p>
        {receipt && (
          <img src={receipt} alt="صورة الإيصال اللي اخترتها" className="mb-2 max-h-72 w-full rounded-lg border border-rule bg-ink-100 object-contain" />
        )}
        <FileDrop
          icon={ImageUp}
          inputRef={fileInput}
          accept="image/*"
          title={reading ? 'بنجهّز الصورة…' : receipt ? 'غيّر الصورة' : 'اختار صورة الإيصال'}
          hint="سكرين شوت من انستاباي، أو رسالة فودافون كاش"
          onFile={pickImage}
        />
      </div>

      <div>
        <label htmlFor={`${id}ref`} className="field-label">رقم العملية (اختياري)</label>
        <input
          id={`${id}ref`}
          type="text"
          dir="ltr"
          maxLength={60}
          autoComplete="off"
          value={transactionRef}
          onChange={(e) => setTransactionRef(e.target.value)}
          className="field text-right tabular"
        />
      </div>

      {error && <p role="alert" className="note note-pen">{error}</p>}

      <button type="submit" disabled={sending || reading} className="btn-primary btn-lg w-full">
        {sending ? 'بنبعت الإيصال…' : 'ابعت الإيصال للمراجعة'}
      </button>
      {hint && <p className="text-xs text-ink-500 text-center">{hint}</p>}
    </form>
  );
}
