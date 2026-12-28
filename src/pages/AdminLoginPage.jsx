import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { ChangePasswordForm } from '../components/ChangePassword';
import AuthLayout, { FormError } from '../components/AuthLayout';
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
      setError(err.response?.data?.error || 'البريد أو كلمة المرور غير صحيحة.');
    } finally {
      setLoading(false);
    }
  };

  if (pending) {
    return (
      <AuthLayout title="اختار كلمة مرور جديدة" description="كلمة المرور الحالية سهلة وأي حد يخمّنها، فلازم تغيّرها مرة واحدة. اختار كلمة جديدة وهتدخل على طول." aside={{ title: 'حسابك ليك انت بس', body: 'كلمة مرور خاصة بيك بتحمي بياناتك ونتايجك.' }}>
        <ChangePasswordForm known={password} token={pending.token} onDone={(token) => enter(token, pending.user)} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="دخول مسؤول المنصة"
      description="متابعة المعلمين والاشتراكات وأرقام التجربة وإعدادات المنصة."
      aside={{
        title: 'لوحة إدارة كَنترول',
        body: 'اعتماد تحويلات المعلمين، حسابات التحصيل، وإعدادات محرك الذكاء الاصطناعي.',
      }}
    >
      <FormError>{error}</FormError>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label htmlFor="a-email" className="field-label">البريد الإلكتروني</label>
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
        </div>

        <div>
          <label htmlFor="a-pass" className="field-label">كلمة المرور</label>
          <PasswordInput
            id="a-pass"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'جارٍ التحقق…' : 'ادخل لوحة الإدارة'}
        </button>
      </form>
    </AuthLayout>
  );
}
