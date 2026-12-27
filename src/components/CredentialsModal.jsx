import React, { useState } from 'react';
import { Check, Copy, MessageSquare } from 'lucide-react';
import { studentsLabel } from '../utils/arabicCount';
import { whatsappPhone } from '../utils/whatsapp';
import Modal, { ModalHeader } from './Modal';

const loginUrl = () => `${window.location.origin}/student/login`;
const message = (c) => `أهلاً، دي بيانات دخول ${c.name} على كَنترول:\nالرابط: ${loginUrl()}\nالموبايل: ${c.phone}\nكلمة المرور: ${c.password}`;

/** كلمات مرور الطلاب الجديدة. السيرفر مابيحتفظش بيها مقروءة، فبتظهر المرة دي بس */
export default function CredentialsModal({ credentials, onClose }) {
  const [copied, setCopied] = useState(false);
  const copyAll = async () => {
    await navigator.clipboard.writeText(credentials.map((c) => `${c.name}\t${c.phone}\t${c.password}`).join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal onClose={onClose} label="كلمات مرور الطلاب" className="sm:max-w-lg space-y-5">
      <ModalHeader title="كلمات مرور الطلاب" description={`${studentsLabel(credentials.length)}. ابعت لكل طالب كلمته.`} onClose={onClose} />
      <p className="note note-warn">بتظهر هنا مرة واحدة بس. انسخها قبل ما تقفل، ولو ضاعت اعمل للطالب واحدة جديدة من جنب اسمه.</p>
      <ul className="max-h-80 overflow-y-auto divide-y divide-rule rounded-lg border border-rule">
        {credentials.map((c, i) => (
          <li key={i} className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink truncate">{c.name}</p>
              <p className="text-xs text-ink-500 tabular"><bdi dir="ltr">{c.phone}</bdi></p>
            </div>
            <bdi dir="ltr" className="font-bold text-ink tabular tracking-[0.08em] select-all">{c.password}</bdi>
            <a
              href={`https://wa.me/${whatsappPhone(c.parentPhone || c.phone) || ''}?text=${encodeURIComponent(message(c))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-icon"
              aria-label={`ابعت بيانات ${c.name} على واتساب`}
              title="ابعتها على واتساب"
            >
              <MessageSquare className="w-4 h-4 text-grade" />
            </a>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" onClick={copyAll} className="btn-primary flex-1">
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'اتنسخوا' : 'انسخ الكل'}
        </button>
        <button type="button" onClick={onClose} className="btn-outline">خلصت</button>
      </div>
    </Modal>
  );
}
