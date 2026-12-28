import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI } from '../services/api';
import { ChangePasswordForm } from '../components/ChangePassword';
import AuthLayout, { FormError } from '../components/AuthLayout';
import PasswordInput from '../components/PasswordInput';

export default function TeacherLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isRegister, setIsRegister] = useState(searchParams.has('register'));
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // دخل بكلمة مرور افتراضية

  const enter = (token, user) => {
    localStorage.setItem('teacher_token', token);
    localStorage.setItem('teacher_user', JSON.stringify(user));
    navigate('/teacher/dashboard');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      let res;
      if (isRegister) {
        res = await authAPI.teacherRegister({ name, phone, password });
      } else {
        res = await authAPI.teacherLogin({ phone, password });
      }

      if (res.data.mustChangePassword) setPending({ token: res.data.token, user: res.data.user });
      else enter(res.data.token, res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'رقم الموبايل أو كلمة المرور غير صحيحة. راجعهم وحاول مرة أخرى.');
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
      title={isRegister ? 'أنشئ حساب معلم مجاناً' : 'دخول المعلم'}
      description={isRegister ? 'صحّح أول ورقة بموبايلك دلوقتي، من غير دفع.' : 'ادخل برقم موبايلك للوصول لامتحاناتك ونتائج طلابك.'}
      aside={{
        title: 'امتحان السنتر كله متصحّح قبل ما تروّح',
        points: [
          'مفتاح إجابة في سطر واحد',
          'تصحيح الأوراق بكاميرا الموبايل',
          'كشف إكسل وتقارير واتساب لأولياء الأمور',
        ],
      }}
    >
      <FormError>{error}</FormError>

      <form onSubmit={handleSubmit} className="space-y-5">
        {isRegister && (
          <div>
            <label htmlFor="t-name" className="field-label">اسم المعلم</label>
            <input
              id="t-name"
              type="text"
              placeholder="أ. محمد أحمد"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
              autoComplete="name"
              required
            />
          </div>
        )}

        <div>
          <label htmlFor="t-phone" className="field-label">رقم الموبايل</label>
          <input
            id="t-phone"
            type="tel"
            inputMode="tel"
            placeholder="010XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="field tabular text-left"
            dir="ltr"
            autoComplete="tel"
            required
          />
        </div>

        <div>
          <label htmlFor="t-pass" className="field-label">كلمة المرور</label>
          <PasswordInput
            id="t-pass"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
          />
          <span className="field-hint">{isRegister ? '6 حروف أو أرقام على الأقل، وماتكونش سهلة زي 123456.' : 'نسيتها؟ كلّم إدارة كَنترول تعملك واحدة جديدة.'}</span>
        </div>

        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'جارٍ التحقق…' : isRegister ? 'أنشئ الحساب' : 'ادخل لوحة المعلم'}
        </button>
      </form>

      <p className="mt-6 text-sm text-ink-600 text-center">
        {isRegister ? 'عندك حساب؟' : 'أول مرة تستخدم كَنترول؟'}{' '}
        <button
          type="button"
          onClick={() => { setIsRegister(!isRegister); setError(''); }}
          className="font-semibold text-grade-700 underline underline-offset-4 py-2"
        >
          {isRegister ? 'سجّل الدخول' : 'أنشئ حساب معلم'}
        </button>
      </p>
    </AuthLayout>
  );
}
