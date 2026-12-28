import React, { useState } from 'react';
import { authAPI } from '../services/api';
import { notify } from './Feedback';
import Modal, { ModalHeader } from './Modal';
import PasswordInput from './PasswordInput';

/**
 * فورم تغيير كلمة المرور. known: كلمة المرور اللي لسه داخل بيها، فمابتتطلبش تاني.
 * token: توكن الدخول المؤقت قبل ما يتحفظ. onDone(token) بالتوكن الجديد
 */
export function ChangePasswordForm({ known, token, hint, onDone }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    if (next.trim() !== again.trim()) {
      setError('الكلمتين الجداد مش زي بعض');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await authAPI.changePassword({ currentPassword: known ?? current, newPassword: next }, token);
      onDone(data.token);
    } catch (err) {
      setError(err.response?.data?.error || 'كلمة المرور مااتغيّرتش. راجع النت وجرّب تاني.');
    } finally {
      setSaving(false);
    }
  };

  const field = (id, label, value, onChange, autoComplete) => (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <PasswordInput id={id} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} required />
    </div>
  );

  return (
    <form onSubmit={save} className="space-y-5">
      {error && <p role="alert" className="note note-pen">{error}</p>}
      {known === undefined && field('cp-current', 'كلمة المرور الحالية', current, setCurrent, 'current-password')}
      {field('cp-new', 'كلمة المرور الجديدة', next, setNext, 'new-password')}
      {field('cp-again', 'اكتبها تاني', again, setAgain, 'new-password')}
      <p className="field-hint">6 حروف أو أرقام على الأقل، وماتكونش سهلة زي 123456.{hint && ` ${hint}`}</p>
      <button type="submit" disabled={saving} className="btn-primary btn-lg w-full">{saving ? 'بنحفظ…' : 'احفظ كلمة المرور'}</button>
    </form>
  );
}

/** من جوه الحساب. tokenKey: مكان التوكن في المتصفح */
export default function ChangePasswordModal({ tokenKey, onClose, onChanged }) {
  return (
    <Modal onClose={onClose} label="تغيير كلمة المرور" className="sm:max-w-sm space-y-5">
      <ModalHeader title="غيّر كلمة المرور" onClose={onClose} />
      <ChangePasswordForm
        hint={tokenKey === 'student_token' ? 'لو عندك أكتر من مدرس، خلّيها واحدة عندهم كلهم علشان نتايجك تظهر في حساب واحد.' : undefined}
        onDone={(token) => {
          localStorage.setItem(tokenKey, token);
          notify('كلمة المرور اتغيّرت');
          onChanged?.();
          onClose();
        }}
      />
    </Modal>
  );
}
