import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { ChangePasswordForm } from '../components/ChangePassword';
import AuthLayout, { AuthField, FormError } from '../components/AuthLayout';
import PasswordInput from '../components/PasswordInput';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // دخل بكلمة مرور افتراضية

  const enter = (token, user) => {
    localStorage.setItem('admin_token', token);
    localStorage.setItem('admin_user', JSON.stringify(user));
    navigate('/admin/dashboard');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await authAPI.adminLogin({ email, password });
      if (res.data.mustChangePassword) setPending({ token: res.data.token, user: res.data.user });
      else enter(res.data.token, res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'مقدرناش نوصل للسيرفر. راجع النت وجرّب تاني.');
    } finally {
      setLoading(false);
    }
  };

  if (pending) {
    return (
      <AuthLayout title="اختار كلمة مرور جديدة" description="كلمة المرور الحالية سهلة وأي حد يخمّنها، فلازم تغيّرها مرة واحدة. بعدها هتدخل على طول.">
        <ChangePasswordForm known={password} token={pending.token} onDone={(token) => enter(token, pending.user)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="دخول مسؤول المنصة"
      description="متابعة المعلمين والاشتراكات وأرقام التجربة وإعدادات المنصة."
    >
      <FormError>{error}</FormError>

      <form onSubmit={handleLogin}>
        <AuthField id="a-email" letter="أ" label="البريد الإلكتروني" done={email.includes('@')}>
          <input
            id="a-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field text-left"
            dir="ltr"
            autoComplete="username"
            required
          />
        </AuthField>

        <AuthField id="a-pass" letter="ب" label="كلمة المرور" done={password.trim().length >= 6}>
          <PasswordInput
            id="a-pass"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </AuthField>

        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'بندخّلك…' : 'ادخل لوحة الإدارة'}
        </button>
      </form>
    </AuthLayout>
  );
}
