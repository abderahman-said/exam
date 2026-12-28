import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { ChangePasswordForm } from '../components/ChangePassword';
import AuthLayout, { AuthField, FormError, RoleSwitch } from '../components/AuthLayout';
import { AnswerArt } from '../components/landing/guideArt';
import PasswordInput from '../components/PasswordInput';

export default function StudentLoginPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [examCode, setExamCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // دخل بكلمة مرور افتراضية

  const enter = (token, user) => {
    localStorage.setItem('student_token', token);
    localStorage.setItem('student_user', JSON.stringify(user));
    navigate('/student/dashboard');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');

    try {
      const res = await authAPI.studentLogin({ phone, password });
      if (res.data.mustChangePassword) setPending({ token: res.data.token, user: res.data.user });
      else enter(res.data.token, res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'مقدرناش نوصل للسيرفر. راجع النت وجرّب تاني.');
    } finally {
      setLoading(false);
    }
  };

  const startExam = (e) => {
    e.preventDefault();
    if (!examCode.trim()) return;
    navigate(`/student/exam/${encodeURIComponent(examCode.trim().toUpperCase())}`);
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
      title="دخول الطالب"
      description="امتحاناتك ودرجاتك عند كل مدرسينك في مكان واحد."
      art={AnswerArt}
      caption="حل الامتحان من موبايلك، وراجع أخطاءك خطوة بخطوة"
    >
      <RoleSwitch role="student" />

      <form onSubmit={startExam} className="lp-auth-code">
        <label htmlFor="s-code" className="field-label">معاك كود امتحان؟ ادخل من غير حساب</label>
        <div>
          <input
            id="s-code"
            type="text"
            placeholder="K7M2XP"
            value={examCode}
            onChange={(e) => setExamCode(e.target.value)}
            className="field"
            dir="ltr"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button type="submit" disabled={!examCode.trim()} className="lp-btn lp-btn-navy">ابدأ</button>
        </div>
      </form>

      <h2>ادخل حسابك</h2>
      <FormError>{error}</FormError>

      <form onSubmit={handleLogin}>
        <AuthField id="s-phone" letter="أ" label="موبايل الطالب أو ولي الأمر" done={phone.trim().length >= 10} hint="الرقم اللي مدرسك سجّلك بيه.">
          <input
            id="s-phone"
            type="tel"
            inputMode="tel"
            placeholder="010XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="field tabular text-left"
            dir="ltr"
            autoComplete="tel"
            aria-describedby="s-phone-note"
            required
          />
        </AuthField>

        <AuthField id="s-pass" letter="ب" label="كلمة المرور" done={password.trim().length >= 6} hint="أول مرة تدخل أو نسيتها؟ اطلبها من مدرسك.">
          <PasswordInput
            id="s-pass"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            aria-describedby="s-pass-note"
            required
          />
        </AuthField>

        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'بندخّلك…' : 'ادخل حسابي'}
        </button>
      </form>
    </AuthLayout>
  );
}
