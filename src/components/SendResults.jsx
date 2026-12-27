import React, { useRef } from 'react';
import { Check, MessageSquare } from 'lucide-react';
import Modal, { ModalHeader } from './Modal';
import { studentsLabel } from '../utils/arabicCount';
import { SKIPPED } from '../utils/useSentResults';
import { parentResultMessage, whatsappPhone } from '../utils/whatsapp';

/** مين جاهز يتبعتله، ومين درجته لسه مؤقتة، ومين رقمه ناقص */
export function sortForSending(rows, sent) {
  const done = rows.filter(({ att }) => att.isCompleted);
  const isPending = ({ att }) => att.answers?.some((a) => a.needsReview);
  const graded = done.filter((r) => !isPending(r));
  const ready = graded.filter(({ att }) => whatsappPhone(att.parentPhone));
  return {
    ready,
    pending: done.filter(isPending),
    noPhone: graded.filter(({ att }) => !whatsappPhone(att.parentPhone)),
    // الدرجة اللي اتغيّرت بعد الإرسال بترجع الدور تاني
    left: ready.filter(({ att }) => sent[att.id] !== SKIPPED && sent[att.id] !== att.score),
  };
}

export default function SendResults({ exam, rows, sent, onMark, onClose }) {
  const { ready, pending, noPhone, left } = sortForSending(rows, sent);
  const next = left[0];
  const finished = ready.length - left.length;
  const lastOpen = useRef(0);

  const open = ({ att, waLink }) => {
    // ضغطتين ورا بعض كانوا هيعدّوا طالب من غير ما رسالته تتبعت
    if (Date.now() - lastOpen.current < 900) return;
    lastOpen.current = Date.now();
    // على الكمبيوتر بنحاول نستخدم نفس التاب بدل ما نفتح تاب لكل طالب
    window.open(waLink, window.matchMedia('(pointer: fine)').matches ? 'kontrol-whatsapp' : '_blank');
    onMark(att.id, att.score);
  };

  const oldScore = next && sent[next.att.id];

  return (
    <Modal onClose={onClose} label="إرسال النتايج لأولياء الأمور" className="sm:max-w-lg space-y-5">
      <ModalHeader
        title="ابعت النتايج لأولياء الأمور"
        description="هنفتح واتساب على ولي الأمر والرسالة مكتوبة. دوس إرسال هناك، وارجع هنا للي بعده."
        onClose={onClose}
      />

      {ready.length > 0 && (
        <div>
          <p className="text-sm text-ink-700 tabular" role="status">خلصت {finished} من {ready.length}</p>
          <div className="mt-2 h-2 rounded-full bg-ink-100 overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-grade transition-[width] duration-300" style={{ width: `${(finished / ready.length) * 100}%` }} />
          </div>
        </div>
      )}

      {next && (
        <div className="rounded-lg border border-rule p-4 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-ink-500">الدور على</p>
              <p className="text-lg font-bold text-ink break-words" data-next>{next.att.studentName}</p>
              <p className="text-sm text-ink-600 tabular"><bdi dir="ltr">{next.att.parentPhone}</bdi></p>
            </div>
            <p className="shrink-0 tabular">
              <span className="text-xl font-bold text-ink">{next.att.score}</span>
              <span className="text-sm text-ink-500"> من {exam.totalDegree}</span>
            </p>
          </div>
          {typeof oldScore === 'number' && (
            <p className="note note-warn">درجته كانت {oldScore} لما فتحت رسالته، واتغيّرت بعدها.</p>
          )}
          <details>
            <summary className="cursor-pointer text-sm text-ink-600">شوف الرسالة</summary>
            <p className="mt-2 rounded-lg bg-ink-100 p-3 text-sm text-ink-700 whitespace-pre-line break-words">{parentResultMessage(next.att, exam)}</p>
          </details>
          <div className="flex gap-2">
            <button type="button" onClick={() => open(next)} className="btn-primary btn-lg flex-1">
              <MessageSquare className="w-5 h-5" />
              افتح واتساب
            </button>
            <button type="button" onClick={() => onMark(next.att.id, SKIPPED)} className="btn-outline btn-lg">تخطّى</button>
          </div>
        </div>
      )}

      {!next && ready.length > 0 && (
        <p className="note note-grade font-semibold">خلصت كل أولياء الأمور الجاهزين.</p>
      )}

      {pending.length > 0 && (
        <div className="note note-warn">
          <p className="font-semibold">درجات لسه مؤقتة: {studentsLabel(pending.length)}</p>
          <p>{names(pending)}. خلّص «إجابات مستنية قرارك» الأول، وبعدها ابعت نتيجتهم من هنا.</p>
        </div>
      )}

      {noPhone.length > 0 && (
        <List title="رقم ولي الأمر ناقص أو غلط" hint="واتساب هيفتح، وانت اختار ولي الأمر من عندك.">
          {noPhone.map((r) => <Row key={r.att.id} row={r} state={sent[r.att.id]} onOpen={open} />)}
        </List>
      )}

      {ready.length > 0 && (
        <List title="كل الطلبة">
          {ready.map((r) => <Row key={r.att.id} row={r} state={sent[r.att.id]} onOpen={open} />)}
        </List>
      )}
    </Modal>
  );
}

function names(rows) {
  const shown = rows.slice(0, 5).map(({ att }) => att.studentName).join('، ');
  return rows.length > 5 ? `${shown}، و${studentsLabel(rows.length - 5)} كمان` : shown;
}

function List({ title, hint, children }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {hint && <p className="text-xs text-ink-500">{hint}</p>}
      <ul className="mt-2 divide-y divide-rule rounded-lg border border-rule">{children}</ul>
    </section>
  );
}

function Row({ row, state, onOpen }) {
  const { att } = row;
  const opened = state === att.score;
  return (
    <li className="flex items-center gap-3 py-2 pr-4 pl-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink truncate">{att.studentName}</p>
        {opened && (
          <p className="flex items-center gap-1 text-xs text-grade-700"><Check className="w-3.5 h-3.5" />فتحت رسالته</p>
        )}
        {state === SKIPPED && <p className="text-xs text-ink-500">اتخطّى</p>}
      </div>
      <button
        type="button"
        onClick={() => onOpen(row)}
        className="btn-ghost btn-sm shrink-0"
        aria-label={`${opened ? 'افتح تاني رسالة' : 'افتح رسالة'} ${att.studentName}`}
      >
        {opened ? 'افتحها تاني' : 'افتح رسالته'}
      </button>
    </li>
  );
}
