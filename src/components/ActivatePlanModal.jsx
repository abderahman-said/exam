import React, { useEffect, useRef, useState } from 'react';
import { papersLabel, studentsLabel } from '../utils/arabicCount';
import { X } from 'lucide-react';
import { adminAPI } from '../services/api';

/** تفعيل باقة لمعلم دفع على واتساب */
export default function ActivatePlanModal({ teacher, paperPack, onClose, onActivated }) {
  const [choice, setChoice] = useState(teacher.suggestedPlan ? String(teacher.suggestedPlan.students) : 'custom');
  const [customStudents, setCustomStudents] = useState(teacher.studentCount || '');
  const [customAmount, setCustomAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);

  // <dialog> بيدير التركيز وزرار Esc لوحده
  useEffect(() => { dialogRef.current?.showModal(); }, []);

  const plan = teacher.plans.find((p) => String(p.students) === choice);
  const pack = choice === 'papers' ? paperPack : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await adminAPI.activatePlan(teacher.id, {
        note,
        ...(pack ? { paperPack: true, amount: pack.price } : plan
          ? { planStudents: plan.students, amount: plan.amount }
          : { customStudents: Number(customStudents), amount: Number(customAmount) }),
      });
      onActivated(res.data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'الباقة ماتفعّلتش. جرّب تاني.');
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="activate-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-sheet p-0 text-right shadow-lift animate-pop backdrop:bg-ink/60"
      dir="rtl"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="activate-title" className="text-lg font-bold text-ink">فعّل باقة لـ {teacher.name}</h2>
            <p className="mt-1 text-sm text-ink-600">عنده {studentsLabel(teacher.studentCount)}، وسعته الحالية {teacher.studentLimit}.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="إغلاق"><X className="w-4 h-4" /></button>
        </div>

        <div>
          <label htmlFor="activate-plan" className="field-label">الباقة</label>
          <select id="activate-plan" value={choice} onChange={(e) => setChoice(e.target.value)} className="field">
            {teacher.plans.map((p) => (
              <option key={p.students} value={p.students} disabled={p.students < teacher.studentCount}>
                لحد {p.students} طالب، {p.kind === 'TOPUP' ? `ترقية بفرق ${p.amount}` : `شهر بـ ${p.amount}`} ج.م
              </option>
            ))}
            {paperPack?.price > 0 && <option value="papers">باقة ورق زيادة، {papersLabel(paperPack.papers)} بـ {paperPack.price} ج.م</option>}
            <option value="custom">سعر خاص</option>
          </select>
        </div>

        {!plan && !pack && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="activate-students" className="field-label">عدد الطلاب</label>
              <input id="activate-students" type="number" min={Math.max(1, teacher.studentCount)} required value={customStudents} onChange={(e) => setCustomStudents(e.target.value)} className="field tabular" />
            </div>
            <div>
              <label htmlFor="activate-amount" className="field-label">المبلغ (ج.م)</label>
              <input id="activate-amount" type="number" min="0" step="any" required value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} className="field tabular" />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="activate-note" className="field-label">رقم التحويل (اختياري)</label>
          <input id="activate-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} className="field" />
        </div>

        <p className="note">
          {pack
            ? 'الورق هيتضاف لرصيد التصحيح. الاشتراك والسعة زي ما هم.'
            : plan
            ? `الباقة هتبقى شغالة لحد ${new Date(plan.until).toLocaleDateString('ar-EG-u-nu-latn')}${plan.kind === 'TOPUP' ? '، نفس ميعاده الحالي' : ''}.`
            : 'هيتضاف شهر، والسعة هتبقى عدد الطلاب اللي كتبته.'}
        </p>

        {error && <p role="alert" className="note note-pen">{error}</p>}

        <button type="submit" disabled={saving} className="btn-primary btn-lg w-full">
          {saving ? 'بنفعّل…' : `استلمت ${pack ? pack.price : plan ? plan.amount : customAmount || 0} ج.م، ${pack ? 'ضيف الورق' : 'فعّل الباقة'}`}
        </button>
      </form>
    </dialog>
  );
}
