import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import AuthLayout, { FormError } from '../components/AuthLayout';

export default function StudentLoginPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [directExamCode, setDirectExamCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await authAPI.studentLogin({ phone, password });
      localStorage.setItem('student_token', res.data.token);
      localStorage.setItem('student_user', JSON.stringify(res.data.user));
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'الرقم ده مش مسجّل عند أي مدرس، أو كلمة المرور غير صحيحة.');
    } finally {
      setLoading(false);
    }
  };

  const handleDirectExamStart = (e) => {
    e.preventDefault();
    if (!directExamCode.trim()) return;
    navigate(`/student/exam/${directExamCode.trim().toUpperCase()}`);
  };

  return (
    <AuthLayout
      title="دخول الطالب"
      description="تابع امتحاناتك المفتوحة ودرجاتك وبنك أخطائك."
      aside={{
        title: 'كل امتحاناتك عند كل مدرسينك في حساب واحد.',
        points: [
          'الامتحانات المفتوحة ومواعيدها',
          'درجاتك وترتيبك في كل امتحان',
          'شرح أخطائك خطوة بخطوة',
        ],
      }}
    >
      {/* كود امتحان مباشر */}
      <form onSubmit={handleDirectExamStart} className="rounded-lg bg-paper p-4">
        <label htmlFor="s-code" className="field-label">معاك كود امتحان؟ ادخل من غير حساب</label>
        <div className="flex gap-2">
            <input
              id="s-code"
              type="text"
              placeholder="PHY101"
              value={directExamCode}
              onChange={(e) => setDirectExamCode(e.target.value)}
              className="field flex-1 min-w-0 uppercase tracking-[0.12em]"
              dir="ltr"
              autoComplete="off"
            />
          <button type="submit" disabled={!directExamCode.trim()} className="btn-outline">
            ادخل الامتحان
          </button>
        </div>
      </form>

      <div className="flex items-center gap-3 my-7 text-xs text-ink-500" aria-hidden="true">
        <span className="h-px flex-1 bg-rule" />
        أو ادخل حسابك
        <span className="h-px flex-1 bg-rule" />
      </div>

      <FormError>{error}</FormError>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label htmlFor="s-phone" className="field-label">رقم موبايل الطالب أو ولي الأمر</label>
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
            required
          />
          <span className="field-hint">الرقم اللي مدرسك سجّلك بيه في المجموعة.</span>
        </div>

        <div>
          <label htmlFor="s-pass" className="field-label">كلمة المرور</label>
          <input
            id="s-pass"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
            autoComplete="current-password"
            required
          />
          <span className="field-hint">لو المدرس هو اللي سجّلك، كلمة المرور الافتراضية 123456.</span>
        </div>

        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
          {loading ? 'جارٍ التحقق…' : 'ادخل حسابي'}
        </button>
      </form>
    </AuthLayout>
  );
}
