import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { authAPI } from '../services/api';
import AuthLayout, { FormError } from '../components/AuthLayout';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await authAPI.adminLogin({ email, password });
      localStorage.setItem('admin_token', res.data.token);
      localStorage.setItem('admin_user', JSON.stringify(res.data.user));
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'البريد أو كلمة المرور غير صحيحة.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      badge={
        <span className="chip-ink">
          <ShieldCheck className="w-3.5 h-3.5" />
          إدارة المنصة
        </span>
      }
      title="دخول مسؤول المنصة"
      description="متابعة المعلمين والاشتراكات والعمولات وإعدادات المنصة."
      aside={{
        title: 'لوحة الإدارة المركزية لكَنترول.',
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
          <input
            id="a-pass"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" disabled={loading} className="btn-ink btn-lg w-full">
          {loading ? 'جارٍ التحقق…' : 'ادخل لوحة الإدارة'}
        </button>
      </form>
    </AuthLayout>
  );
}
