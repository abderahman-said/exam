import React, { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI } from '../services/api';
import { ChangePasswordForm } from '../components/ChangePassword';
import AuthLayout, { AuthField, FormError, SubmitButton } from '../components/AuthLayout';
import { StudentGuideLink } from '../components/GuideVideo';
import PasswordInput from '../components/PasswordInput';

export default function StudentLoginPage() {
  const navigate = useNavigate();
  // معاه كود ومش محتاج حساب: ‎/student/login?code
  const [searchParams] = useSearchParams();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [examCode, setExamCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(useLocation().state?.reason || ''); // خرج من حسابه لوحده: ليه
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

  if (searchParams.has('code')) {
    return (
      <AuthLayout
        title="دخول بكود الامتحان"
        description="من غير حساب ولا كلمة مرور."
        tab="code"
        caption="اكتب الكود، أكّد اسمك، وابدأ. الوقت مابيبدأش قبل كده"
      >
        <form onSubmit={startExam}>
          <AuthField id="s-code" letter="أ" label="كود الامتحان" done={examCode.trim().length >= 4} hint="هتلاقيه في رسالة مدرسك أو السنتر.">
            <input
              id="s-code"
              type="text"
              placeholder="K7M2XP"
              value={examCode}
              onChange={(e) => setExamCode(e.target.value)}
              className="field lp-field-code"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-describedby="s-code-note"
              required
            />
          </AuthField>
          <SubmitButton>كمّل للامتحان</SubmitButton>
        </form>
        <StudentGuideLink />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="دخول الطالب"
      description="امتحاناتك ودرجاتك عند كل مدرسينك."
      tab="student"
      caption="حل الامتحان من موبايلك، وراجع أخطاءك خطوة بخطوة"
    >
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

        <SubmitButton loading={loading} busy="بندخّلك">ادخل حسابي</SubmitButton>
      </form>
      <StudentGuideLink />
    </AuthLayout>
  );
}
