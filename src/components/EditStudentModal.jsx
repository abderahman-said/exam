import React, { useState } from 'react';
import { groupsAPI } from '../services/api';
import { confirmAction, notify } from './Feedback';
import Modal, { ModalHeader } from './Modal';

/** بيانات طالب: تعديل، ونقل لمجموعة تانية، وكلمة مرور جديدة، وحذف */
export default function EditStudentModal({ student, group, groups, onClose, onChanged, onCredentials }) {
  const [form, setForm] = useState({
    name: student.name, parentPhone: student.parentPhone || '', studentPhone: student.studentPhone || '', groupId: group.id,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const run = async (action, failed) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.error || failed);
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await groupsAPI.updateStudent(group.id, student.id, form);
      notify('بيانات الطالب اتحفظت');
      onChanged();
      onClose();
    }, 'البيانات مااتحفظتش. جرّب تاني.');
  };

  const newPassword = async () => {
    if (!(await confirmAction({ title: `تعمل كلمة مرور جديدة لـ ${student.name}؟`, body: 'القديمة مش هتنفع بعدها.', confirmLabel: 'اعمل واحدة جديدة' }))) return;
    run(async () => {
      const { data } = await groupsAPI.resetPasswords(group.id, [student.id]);
      onClose();
      onCredentials(data.credentials);
    }, 'كلمة المرور مااتغيّرتش. جرّب تاني.');
  };

  const remove = async () => {
    if (!(await confirmAction({
      title: `تحذف ${student.name}؟`,
      body: 'حسابه هيتقفل ومكانه في باقتك هيفضى. نتايجه القديمة هتفضل عندك في الامتحانات. الحذف مابيرجعش.',
      confirmLabel: 'احذف الطالب',
      danger: true,
    }))) return;
    run(async () => {
      await groupsAPI.deleteStudent(group.id, student.id);
      notify('الطالب اتحذف');
      onChanged();
      onClose();
    }, 'الطالب مااتحذفش. جرّب تاني.');
  };

  return (
    <Modal onClose={onClose} label="بيانات الطالب" className="sm:max-w-md">
      <form onSubmit={save} className="space-y-5">
        <ModalHeader title="بيانات الطالب" description={group.name} onClose={onClose} />
        {error && <p role="alert" className="note note-pen">{error}</p>}
        <div>
          <label htmlFor="es-name" className="field-label">اسم الطالب</label>
          <input id="es-name" type="text" value={form.name} onChange={set('name')} className="field" required />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="es-parent" className="field-label">واتساب ولي الأمر</label>
            <input id="es-parent" type="tel" value={form.parentPhone} onChange={set('parentPhone')} className="field text-left tabular" dir="ltr" required />
          </div>
          <div>
            <label htmlFor="es-phone" className="field-label">موبايل الطالب (اختياري)</label>
            <input id="es-phone" type="tel" value={form.studentPhone} onChange={set('studentPhone')} className="field text-left tabular" dir="ltr" />
          </div>
        </div>
        {groups.length > 1 && (
          <div>
            <label htmlFor="es-group" className="field-label">المجموعة</label>
            <select id="es-group" value={form.groupId} onChange={set('groupId')} className="field">
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">احفظ التعديل</button>
        <div className="pt-4 border-t border-rule flex flex-wrap gap-2">
          <button type="button" onClick={newPassword} disabled={busy} className="btn-outline btn-sm">كلمة مرور جديدة</button>
          <button type="button" onClick={remove} disabled={busy} className="btn-ghost btn-sm text-pen mr-auto">احذف الطالب</button>
        </div>
      </form>
    </Modal>
  );
}
