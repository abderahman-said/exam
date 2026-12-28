import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI } from '../services/api';
import AuthLayout, { AuthField, FormError, RoleSwitch } from '../components/AuthLayout';
import { ScanArt } from '../components/landing/guideArt';
import PasswordInput from '../components/PasswordInput';
import PrivacyNote from '../components/PrivacyNote';
import SupportLink from '../components/SupportLink';
import { usePublicSettings } from '../utils/publicSettings';
import { daysLabel, studentsLabel } from '../utils/arabicCount';
import { whatsappPhone } from '../utils/whatsapp';

const isEgyptian = (phone) => whatsappPhone(phone)?.startsWith('20') ?? false;

export default function TeacherLoginPage() {
  const navigate = useNavigate();
  // الدخول وإنشاء الحساب صفحة واحدة، والرابط هو اللي بيحدد
  const [searchParams] = useSearchParams();
  const isRegister = searchParams.has('register');
  const trial = usePublicSettings();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const phoneRef = useRef(null);

  const checkPhone = () => {
    const wrong = isRegister && phone.trim() !== '' && !isEgyptian(phone);
    setPhoneError(wrong ? 'رقم الموبايل 11 رقم وبيبدأ بـ 01. راجعه.' : '');
    return !wrong;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!checkPhone()) {
      phoneRef.current?.focus();
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = isRegister
        ? await authAPI.teacherRegister({ name, phone, password })
        : await authAPI.teacherLogin({ phone, password });
      localStorage.setItem('teacher_token', res.data.token);
      localStorage.setItem('teacher_user', JSON.stringify(res.data.user));
      navigate('/teacher/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'مقدرناش نوصل للسيرفر. راجع النت وجرّب تاني.');
    } finally {
      setLoading(false);
    }
  };

  const clearErrors = () => {
    setError('');
    setPhoneError('');
  };

  const offer = trial?.trialDays > 0
    ? `جرّب ${daysLabel(trial.trialDays)} لحد ${studentsLabel(trial.trialStudents)}، من غير دفع.`
    : 'صحّح أول ورقة بموبايلك دلوقتي، من غير دفع.';

  return (
    <AuthLayout
      title={isRegister ? 'أنشئ حسابك مجاناً' : 'دخول المعلم'}
      description={isRegister ? offer : 'ادخل برقم موبايلك لامتحاناتك ونتايج طلابك.'}
      art={ScanArt}
      caption="صوّر ورق الإجابة بموبايلك، والدرجات تطلع لوحدها"
    >
      {!isRegister && <RoleSwitch role="teacher" />}
      <FormError>{error}</FormError>

      <form onSubmit={handleSubmit}>
        <div className="lp-fold" data-open={isRegister || undefined}><div>
          <AuthField id="t-name" letter="أ" label="اسم المعلم" done={name.trim() !== ''}>
            <input
              id="t-name"
              type="text"
              placeholder="محمد أحمد"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
              autoComplete="name"
              required={isRegister}
            />
          </AuthField>
        </div></div>

        <AuthField id="t-phone" letter={isRegister ? 'ب' : 'أ'} label="رقم الموبايل" done={isEgyptian(phone)} error={phoneError}>
          <input
            ref={phoneRef}
            id="t-phone"
            type="tel"
            inputMode="tel"
            placeholder="010XXXXXXXX"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); setPhoneError(''); }}
            onBlur={checkPhone}
            className="field tabular text-left"
            dir="ltr"
            autoComplete="tel"
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={phoneError ? 't-phone-note' : undefined}
            required
          />
        </AuthField>

        <AuthField
          id="t-pass"
          letter={isRegister ? 'ج' : 'ب'}
          label="كلمة المرور"
          done={password.trim().length >= 6}
          hint={isRegister ? '6 حروف أو أرقام على الأقل، وماتكونش سهلة زي 123456.' : (
            <SupportLink
              message="السلام عليكم، أنا مدرس ونسيت كلمة المرور بتاعة حسابي على كَنترول. رقم الموبايل المسجل: "
              fallback="نسيتها؟ كلّم إدارة كنترول تعملك واحدة جديدة."
              className="lp-auth-tap"
            >
              نسيتها؟ كلّمنا على واتساب نعملك واحدة جديدة
            </SupportLink>
          )}
        >
          <PasswordInput
            id="t-pass"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            aria-describedby="t-pass-note"
            required
          />
        </AuthField>

        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? (isRegister ? 'بننشئ حسابك…' : 'بندخّلك…') : isRegister ? 'أنشئ الحساب' : 'ادخل حسابي'}
        </button>
        {isRegister && <PrivacyNote>اعرف بنحفظ إيه عنك وعن طلابك:</PrivacyNote>}
      </form>

      <p className="lp-auth-more">
        {isRegister ? 'عندك حساب؟' : 'أول مرة تستخدم كنترول؟'}{' '}
        <Link to={isRegister ? '/teacher/login' : '/teacher/login?register'} replace onClick={clearErrors} className="lp-auth-tap">
          {isRegister ? 'ادخل حسابك' : 'أنشئ حساب مجاناً'}
        </Link>
      </p>
      {isRegister && (
        <p className="lp-auth-more" style={{ marginTop: 0 }}>
          انت طالب؟ <Link to="/student/login" className="lp-auth-tap">ادخل من هنا</Link>
        </p>
      )}
    </AuthLayout>
  );
}
