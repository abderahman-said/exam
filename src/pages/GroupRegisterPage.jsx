import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  GraduationCap, UserCheck, Phone, CheckCircle2, 
  ArrowLeft, Building2, BookOpen, AlertCircle, Sparkles, Send, Loader2
} from 'lucide-react';
import { groupsAPI } from '../services/api';
import Logo from '../components/Logo';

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
      alert('يرجى كتابة اسم الطالب ورقم هاتف ولي الأمر (واتساب)');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const res = await groupsAPI.selfRegister(groupId, {
        name: studentName.trim(),
        parentPhone: parentPhone.trim(),
        studentPhone: studentPhone.trim() || undefined
      });
      setSuccessData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'فشل إرسال طلب الانضمام، يرجى المحاولة لاحقاً');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/20 to-slate-100 flex flex-col justify-between font-cairo selection:bg-[#02936C] selection:text-white p-3 sm:p-6">
      
      {/* Header */}
      <header className="max-w-md w-full mx-auto flex items-center justify-between py-2">
        <div className="cursor-pointer" onClick={() => navigate('/')}>
          <Logo size="sm" />
        </div>
        <span className="text-[10px] sm:text-xs font-bold text-slate-500 bg-white/80 border border-slate-200 px-2.5 py-1 rounded-full shadow-2xs">
          تسجيل طالب جديد 🎓
        </span>
      </header>

      {/* Main Content */}
      <main className="max-w-md w-full mx-auto my-auto py-4">
        {loading ? (
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xl text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#02936C] animate-spin mx-auto" />
            <p className="text-xs font-black text-slate-600">جاري تحميل بيانات المجموعة...</p>
          </div>
        ) : error && !groupInfo ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-red-200 shadow-xl text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-800">تعذر العثور على المجموعة</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed">{error}</p>
            <button
              onClick={() => navigate('/')}
              className="bg-[#03243F] text-white px-5 py-2.5 rounded-xl text-xs font-black hover:bg-[#063154] transition shadow-xs"
            >
              الذهاب للصفحة الرئيسية
            </button>
          </div>
        ) : successData ? (
          /* شاشة تأكيد إرسال الطلب بنجاح */
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-emerald-200/90 shadow-xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-14 h-14 rounded-3xl bg-emerald-100 text-[#02936C] flex items-center justify-center mx-auto shadow-md shadow-emerald-500/10">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#03243F]">
                أهلاً بك، {studentName} 🎉
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-bold mt-1.5 leading-relaxed">
                {successData.message}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 text-right space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-slate-500">
                <span className="font-bold">المجموعة:</span>
                <span className="font-black text-[#03243F]">{groupInfo.group.name}</span>
              </div>
              <div className="flex justify-between items-center text-slate-500">
                <span className="font-bold">المعلم / السنتر:</span>
                <span className="font-black text-[#02936C]">{groupInfo.teacherName} {groupInfo.centerName ? `(${groupInfo.centerName})` : ''}</span>
              </div>
              <div className="flex justify-between items-center text-slate-500">
                <span className="font-bold">رقم ولي الأمر المسجل:</span>
                <span className="font-mono font-black text-slate-700">{parentPhone}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 font-bold">
              بمجرد موافقة المعلم، ستتمكن من تسجيل الدخول والبدء في حل الامتحانات واستلام التقارير فوراً.
            </p>

            <button
              onClick={() => navigate('/student/login')}
              className="w-full bg-[#02936C] hover:bg-[#027d5c] text-white py-3 rounded-2xl text-xs font-black shadow-md shadow-[#02936C]/20 transition flex items-center justify-center gap-2"
            >
              <span>الانتقال لبوابة تسجيل دخول الطلاب</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* استمارة تسجيل الطالب */
          <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/90 shadow-xl space-y-4">
            
            {/* كارت تعريف المجموعة والمعلم */}
            <div className="bg-gradient-to-r from-emerald-50 via-teal-50/40 to-slate-50 p-4 rounded-2xl border border-emerald-200/70 text-right space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-black text-[#02936C]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>انضمام للمجموعة الدراسية</span>
              </div>
              <h1 className="text-base sm:text-lg font-black text-[#03243F]">
                {groupInfo.group.name}
              </h1>
              <div className="flex items-center gap-3 text-xs text-slate-600 font-bold flex-wrap pt-0.5">
                <span className="flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5 text-[#02936C]" />
                  <span>{groupInfo.teacherName}</span>
                </span>
                {groupInfo.centerName && (
                  <span className="flex items-center gap-1 text-slate-500">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{groupInfo.centerName}</span>
                  </span>
                )}
                {groupInfo.group.subject && (
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                    {groupInfo.group.subject}
                  </span>
                )}
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  اسم الطالب ثلاثياً أو رباعياً *
                </label>
                <input
                  type="text"
                  placeholder="مثال: أحمد محمد علي حسن"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 sm:p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  رقم ولي الأمر (واتساب) *
                </label>
                <input
                  type="tel"
                  placeholder="010XXXXXXXX"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 sm:p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none text-left font-mono"
                  required
                />
                <span className="text-[10px] text-slate-400 font-bold block mt-1">
                  تُرسل عليه درجات وتقارير الامتحانات وشهادات التقدير عبر واتساب
                </span>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  رقم هاتف الطالب الشخصي (اختياري)
                </label>
                <input
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 sm:p-3 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none text-left font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#02936C] hover:bg-[#027d5c] text-white py-3 sm:py-3.5 rounded-2xl text-xs sm:text-sm font-black shadow-lg shadow-[#02936C]/25 transition hover:scale-[1.01] active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري إرسال الطلب...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>إرسال طلب الانضمام للمجموعة</span>
                  </>
                )}
              </button>
            </form>

            <div className="text-center pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-400 font-bold">
                لديك حساب بالفعل؟{' '}
                <button
                  type="button"
                  onClick={() => navigate('/student/login')}
                  className="text-[#02936C] font-black hover:underline"
                >
                  تسجيل الدخول هنا
                </button>
              </span>
            </div>

          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center text-[10.5px] text-slate-400 font-bold py-2">
        منصة كَنترول SaaS التعليمية © {new Date().getFullYear()}
      </footer>

    </div>
  );
}
