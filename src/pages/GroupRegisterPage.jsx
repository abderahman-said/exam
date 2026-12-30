import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { groupsAPI } from '../services/api';
import AuthLayout, { AuthField, FormError, SubmitButton } from '../components/AuthLayout';
import PasswordInput from '../components/PasswordInput';
import { StudentGuideLink } from '../components/GuideVideo';
import PrivacyNote from '../components/PrivacyNote';
import { whatsappPhone } from '../utils/whatsapp';

export default function GroupRegisterPage() {
  const { groupId } = useParams();

  const [groupInfo, setGroupInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false); // النت قطع، غير إن الرابط نفسه غلط
  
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
      setOffline(!err.response || err.response.status >= 500);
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
      setError(err.response?.data?.error || 'الطلب مااتبعتش. راجع النت وجرّب تاني.');
    } finally {
      setSubmitting(false);
    }
  };

  const teacher = groupInfo && [groupInfo.teacherName, groupInfo.centerName].filter(Boolean).join('، ');
  const signIn = { to: '/student/login', label: 'عندي حساب' };

  if (loading) {
    return (
      <AuthLayout title="انضم لمجموعتك" description="بنجيب بيانات المجموعة…" action={signIn}>
        <div role="status" aria-label="جارٍ تحميل بيانات المجموعة" className="space-y-5">
          {[1, 2, 3].map((n) => <div key={n} className="skeleton h-20 w-full" />)}
        </div>
      </AuthLayout>
    );
  }

  if (!groupInfo) {
    return offline ? (
      <AuthLayout title="الصفحة مافتحتش" description="مقدرناش نوصل للسيرفر. راجع النت وجرّب تاني." action={signIn}>
        <button type="button" onClick={loadGroup} className="lp-btn lp-btn-blue">جرّب تاني</button>
      </AuthLayout>
    ) : (
      <AuthLayout title="المجموعة دي مش موجودة" description={error} action={signIn}>
        <p>اطلب من مدرسك يبعتلك رابط الانضمام تاني.</p>
      </AuthLayout>
    );
  }

  if (successData) {
    return (
      <AuthLayout title={`أهلاً يا ${studentName.trim().split(/\s+/)[0]}`} description={successData.message} action={signIn}>
        <dl className="lp-auth-facts" role="status">
          {[['الطالب', studentName], ['المجموعة', groupInfo.group.name], ['المعلم', teacher], ['رقم ولي الأمر', parentPhone]].map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd className="tabular">{value}</dd></div>
          ))}
        </dl>
        <p>أول ما المعلم يوافق، هتقدر تدخل حسابك وتحل الامتحانات.</p>
        <Link to="/student/login" className="lp-btn lp-btn-blue">روح لصفحة الدخول</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={`انضم لمجموعة ${groupInfo.group.name}`}
      description={[groupInfo.group.subject, teacher].filter(Boolean).join('، ')}
      action={signIn}
    >
      <FormError>{error}</FormError>
      <form onSubmit={handleSubmit}>
        <AuthField id="reg-name" letter="أ" label="اسم الطالب ثلاثي أو رباعي" done={studentName.trim().split(/\s+/).length > 2}>
          <input id="reg-name" type="text" placeholder="أحمد محمد علي حسن" value={studentName} onChange={(e) => setStudentName(e.target.value)} className="field" autoComplete="name" required />
        </AuthField>
        <AuthField id="reg-parent" letter="ب" label="واتساب ولي الأمر" done={Boolean(whatsappPhone(parentPhone))} hint="الدرجات والتقارير بتتبعت على الرقم ده.">
          <input id="reg-parent" type="tel" inputMode="tel" placeholder="010XXXXXXXX" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} className="field text-left tabular" dir="ltr" aria-describedby="reg-parent-note" required />
        </AuthField>
        <AuthField id="reg-phone" letter="ج" label="موبايل الطالب (اختياري)" done={Boolean(whatsappPhone(studentPhone))}>
          <input id="reg-phone" type="tel" inputMode="tel" placeholder="010XXXXXXXX" value={studentPhone} onChange={(e) => setStudentPhone(e.target.value)} className="field text-left tabular" dir="ltr" />
        </AuthField>
        <AuthField id="reg-pass" letter="د" label="كلمة مرور لحسابك" done={password.trim().length >= 6} hint="6 حروف أو أرقام على الأقل. هتدخل بيها مع رقم الموبايل بعد موافقة المدرس.">
          <PasswordInput id="reg-pass" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} aria-describedby="reg-pass-note" required />
        </AuthField>
        <SubmitButton loading={submitting} busy="بنبعت الطلب">ابعت طلب الانضمام</SubmitButton>
        <StudentGuideLink />
        <PrivacyNote>لو سن الطالب أقل من 15 سنة، ولي أمره لازم يوافق قبل ما تبعت. اعرف بنحفظ إيه ومين بيشوفه:</PrivacyNote>
      </form>
    </AuthLayout>
  );
}
