import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { groupsAPI } from '../services/api';
import Logo from '../components/Logo';
import PasswordInput from '../components/PasswordInput';
import PrivacyNote from '../components/PrivacyNote';

export default function GroupRegisterPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();

  const [groupInfo, setGroupInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Form fields
  const [studentName, setStudentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [password, setPassword] = useState('');

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);

  useEffect(() => {
    loadGroup();
  }, [groupId]);

  const loadGroup = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await groupsAPI.getPublicInfo(groupId);
      setGroupInfo(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'رابط المجموعة غير صحيح أو تم إيقافه من قبل المعلم');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!studentName.trim() || !parentPhone.trim()) {
      setError('اكتب اسم الطالب ورقم ولي الأمر');
      return;
    }
    if (password.trim().length < 6) {
      setError('كلمة المرور لازم تكون 6 حروف أو أرقام على الأقل');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const res = await groupsAPI.selfRegister(groupId, {
        name: studentName.trim(),
        parentPhone: parentPhone.trim(),
        studentPhone: studentPhone.trim() || undefined,
        password: password.trim()
      });
      setSuccessData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'فشل إرسال طلب الانضمام، يرجى المحاولة لاحقاً');
    } finally {
      setSubmitting(false);
    }
  };

  const teacher = groupInfo && [groupInfo.teacherName, groupInfo.centerName].filter(Boolean).join('، ');

  return (
    <div dir="rtl" className="min-h-screen bg-white">
      <header className="on-ink bg-ink text-white">
        <div className="max-w-lg mx-auto h-16 px-4 flex items-center justify-between">
          <Logo size="sm" variant="dark" />
          <button onClick={() => navigate('/student/login')} className="btn-ghost btn-sm">عندي حساب</button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-8 animate-fade-in">
        {loading ? (
          <div role="status" aria-label="جارٍ تحميل بيانات المجموعة" className="space-y-4">
            <div className="skeleton h-8 w-2/3" />
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-64 w-full" />
          </div>
        ) : error && !groupInfo ? (
          <div className="py-10 text-center">
            <h1 className="text-xl font-bold text-ink">المجموعة دي مش موجودة</h1>
            <p className="mt-2 text-sm text-ink-600">{error}</p>
            <button onClick={() => navigate('/')} className="btn-outline mt-6">روح للصفحة الرئيسية</button>
          </div>
        ) : successData ? (
          <div className="py-6" role="status">
            <CheckCircle2 className="w-10 h-10 text-grade" strokeWidth={1.75} />
            <h1 className="mt-4 text-xl font-bold text-ink">أهلاً يا {studentName}</h1>
            <p className="mt-1 text-sm text-ink-600">{successData.message}</p>
            <dl className="mt-6 divide-y divide-rule border-y border-rule text-sm">
              {[['المجموعة', groupInfo.group.name], ['المعلم', teacher], ['رقم ولي الأمر', parentPhone]].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-3">
                  <dt className="text-ink-500">{label}</dt>
                  <dd className="font-medium text-ink text-left tabular">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-ink-600">أول ما المعلم يوافق، هتقدر تدخل حسابك وتحل الامتحانات.</p>
            <button onClick={() => navigate('/student/login')} className="btn-primary btn-lg w-full mt-6">روح لصفحة الدخول</button>
          </div>
        ) : (
          <>
            <h1 className="text-xl sm:text-2xl font-bold text-ink">انضم لمجموعة {groupInfo.group.name}</h1>
            <p className="mt-1 text-sm text-ink-600">{[groupInfo.group.subject, teacher].filter(Boolean).join('، ')}</p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              {error && <p role="alert" className="note note-pen">{error}</p>}
              <div>
                <label htmlFor="reg-name" className="field-label">اسم الطالب ثلاثي أو رباعي</label>
                <input id="reg-name" type="text" placeholder="أحمد محمد علي حسن" value={studentName} onChange={(e) => setStudentName(e.target.value)} className="field" autoComplete="name" required />
              </div>
              <div>
                <label htmlFor="reg-parent" className="field-label">واتساب ولي الأمر</label>
                <input id="reg-parent" type="tel" placeholder="010XXXXXXXX" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} className="field text-left tabular" dir="ltr" required />
                <span className="field-hint">الدرجات والتقارير بتتبعت على الرقم ده.</span>
              </div>
              <div>
                <label htmlFor="reg-phone" className="field-label">موبايل الطالب (اختياري)</label>
                <input id="reg-phone" type="tel" placeholder="01XXXXXXXXX" value={studentPhone} onChange={(e) => setStudentPhone(e.target.value)} className="field text-left tabular" dir="ltr" />
              </div>
              <div>
                <label htmlFor="reg-pass" className="field-label">كلمة مرور لحسابك</label>
                <PasswordInput id="reg-pass" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} required />
                <span className="field-hint">6 حروف أو أرقام على الأقل. هتدخل بيها مع رقم الموبايل بعد موافقة المدرس.</span>
              </div>
              <button type="submit" disabled={submitting} className="btn-primary btn-lg w-full">
                {submitting ? 'بنبعت الطلب…' : 'ابعت طلب الانضمام'}
              </button>
              <PrivacyNote>لو سن الطالب أقل من 15 سنة، ولي أمره لازم يوافق قبل ما تبعت. اعرف بنحفظ إيه ومين بيشوفه:</PrivacyNote>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
