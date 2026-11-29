import React, { useState, useEffect } from 'react';
import { 
  DollarSign, Users, Award, BookOpen, ShieldCheck, 
  CheckCircle, Clock, AlertCircle, RefreshCw, Smartphone, TrendingUp, Sparkles, Percent,
  Save, CheckCircle2, XCircle, Settings, Check, Copy, Key, Cpu
} from 'lucide-react';
import { adminAPI } from '../services/api';

export default function AdminPortal() {
  const [stats, setStats] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  // إعدادات حسابات التحصيل الرسمية للمنصة
  const [instapayAccount, setInstapayAccount] = useState('');
  const [vodafoneCashAccount, setVodafoneCashAccount] = useState('');
  const [commissionRate, setCommissionRate] = useState(10);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState('');

  // إعدادات محرك الذكاء الاصطناعي ومفتاح Gemini
  const [aiStatus, setAiStatus] = useState(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [savingAi, setSavingAi] = useState(false);
  const [aiMessage, setAiMessage] = useState('');

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [statsRes, teachersRes, paymentsRes, settingsRes, aiRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getTeachers(),
        adminAPI.getPayments(),
        adminAPI.getSettings(),
        adminAPI.getAIStatus().catch(() => ({ data: { status: null } }))
      ]);
      setStats(statsRes.data.stats);
      setTeachers(teachersRes.data.teachers || []);
      setPayments(paymentsRes.data.payments || []);
      if (settingsRes.data?.settings) {
        setInstapayAccount(settingsRes.data.settings.instapayAccount || '');
        setVodafoneCashAccount(settingsRes.data.settings.vodafoneCashAccount || '');
        setCommissionRate(settingsRes.data.settings.commissionRate ?? 10);
      }
      if (aiRes.data?.status) {
        setAiStatus(aiRes.data.status);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprovePayment = async (paymentId) => {
    if (!window.confirm('هل تحققت من وصول المبلغ في محفظتك أو حساب انستاباي وتريد اعتماد الشحن للمعلم؟')) {
      return;
    }
    try {
      const res = await adminAPI.updatePaymentStatus(paymentId, 'APPROVED');
      alert(res.data?.message || 'تم اعتماد تحويل العمولة وتفعيل سعة الطلاب للمعلم بنجاح! ✅');
      loadAdminData();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل اعتماد التحويل');
    }
  };

  const handleRejectPayment = async (paymentId) => {
    const reason = window.prompt('يرجى إدخال سبب الرفض (سيظهر للمعلم في حسابه):', 'الرقم المرجعي غير مطابق أو لم يتم استلام التحويل');
    if (reason === null) return;
    try {
      await adminAPI.updatePaymentStatus(paymentId, 'REJECTED', reason);
      alert('تم رفض طلب التحويل ❌');
      loadAdminData();
    } catch (err) {
      alert('فشل رفض التحويل');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      setSettingsMessage('');
      const res = await adminAPI.updateSettings({
        instapayAccount: instapayAccount.trim(),
        vodafoneCashAccount: vodafoneCashAccount.trim(),
        commissionRate: parseFloat(commissionRate) || 10
      });
      setSettingsMessage(res.data?.message || 'تم حفظ حسابات التحصيل الرسمية بنجاح! ✅');
      setTimeout(() => setSettingsMessage(''), 3500);
    } catch (err) {
      alert(err.response?.data?.error || 'فشل حفظ إعدادات المنصة');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAIKey = async (e) => {
    e.preventDefault();
    if (!geminiKeyInput.trim()) {
      alert('يرجى إدخال مفتاح Gemini API Key');
      return;
    }
    try {
      setSavingAi(true);
      setAiMessage('');
      const res = await adminAPI.saveAIConfig({ geminiKey: geminiKeyInput.trim() });
      if (res.data?.status) {
        setAiStatus(res.data.status);
      }
      setGeminiKeyInput('');
      setAiMessage('تم تحديث وتفعيل مفتاح Google Gemini بنجاح! 🚀');
      setTimeout(() => setAiMessage(''), 4000);
    } catch (err) {
      alert(err.response?.data?.error || 'فشل حفظ مفتاح الذكاء الاصطناعي');
    } finally {
      setSavingAi(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-bold text-slate-600">جاري تحميل بيانات الأرباح والعمولات...</p>
      </div>
    );
  }

  // فرز التحويلات: الطلبات المعلقة (PENDING) أولاً
  const sortedPayments = [...payments].sort((a, b) => {
    if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
    if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const pendingCount = payments.filter(p => p.status === 'PENDING').length;

  return (
    <div className="space-y-4 sm:space-y-6 text-right pb-12 font-cairo">
      
      {/* SaaS Admin Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl sm:rounded-3xl p-4 sm:p-7 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-6">
        <div>
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1.5 flex-wrap">
            <span className="bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black px-2 sm:px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              لوحة تحكم صاحب المشروع
            </span>
            <span className="text-[10px] sm:text-xs text-amber-200/80">عمولة {commissionRate}% لكل طالب</span>
          </div>
          <h1 className="text-base sm:text-2xl font-black">أرباح وعمولات المنصة ({commissionRate}% Share)</h1>
          <p className="text-[10px] sm:text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
            تحصيل نسبة عمولة {commissionRate}% من اشتراك كل طالب، ومتابعة تحويلات المدرسين المباشرة لمحفظتك أو حساب انستاباي واعتمادها.
          </p>
        </div>

        <button
          onClick={loadAdminData}
          className="self-end sm:self-auto bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center gap-1.5 shrink-0 border border-white/10 active:scale-95"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث الأرقام</span>
        </button>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        
        {/* عمولة المنصة الشهرية المتوقعة */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">العمولة المتوقعة ({commissionRate}%)</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
              <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-black text-amber-600">
            {stats?.expectedMonthlyCommissionEGP?.toLocaleString()} <span className="text-[10px] sm:text-xs font-bold text-slate-400">ج.م/شهر</span>
          </p>
          <span className="text-[9px] sm:text-[11px] text-slate-500 font-medium block truncate">
            أرباحك من {stats?.totalStudents || 0} طالب
          </span>
        </div>

        {/* إجمالي حجم التداول المالي عبر المنصة (GMV) */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">دخل المدرسين (GMV)</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-black text-slate-900">
            {stats?.grossMarketVolumeEGP?.toLocaleString()} <span className="text-[10px] sm:text-xs font-bold text-slate-400">ج.م</span>
          </p>
          <span className="text-[9px] sm:text-[11px] text-slate-400 font-medium block truncate">
            إجمالي الاشتراكات (100%)
          </span>
        </div>

        {/* إجمالي العمولات المحصلة فعلياً */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">العمولات المحصلة كاش</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-black text-emerald-600">
            {stats?.totalCollectedCommissionEGP?.toLocaleString()} <span className="text-[10px] sm:text-xs font-bold text-slate-400">ج.م</span>
          </p>
          <div className="flex items-center justify-between text-[9px] sm:text-[11px]">
            <span className="text-emerald-700 font-medium">معتمدة</span>
            {pendingCount > 0 && (
              <span className="text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200">
                انتظار: {pendingCount}
              </span>
            )}
          </div>
        </div>

        {/* المعلمون والطلاب النشطين */}
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">المعلمون والطلاب</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-black text-slate-900">
            {stats?.totalTeachers} <span className="text-[10px] sm:text-xs text-slate-400 font-normal">معلم</span> • {stats?.totalStudents} <span className="text-[10px] sm:text-xs text-slate-400 font-normal">طالب</span>
          </p>
          <span className="text-[9px] sm:text-[11px] text-slate-400 font-medium block truncate">
            في {stats?.totalExams} امتحان منشور
          </span>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* قسم ضبط حسابات التحصيل الرسمية للمنصة (انستاباي & فودافون كاش) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-black text-slate-900">إعدادات حسابات تحصيل المنصة الرسمية</h2>
              <p className="text-[10px] sm:text-xs text-slate-400">الحسابات التي تظهر للمدرسين عند شحن رصيد الطلاب لتحويل عمولة المنصة</p>
            </div>
          </div>
          {settingsMessage && (
            <span className="text-[10px] sm:text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {settingsMessage}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 pt-1 sm:pt-2">
          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-slate-700 mb-1">
              ⚡ اسم حساب انستاباي (InstaPay Handle)
            </label>
            <input
              type="text"
              placeholder="مثال: owner@instapay"
              value={instapayAccount}
              onChange={(e) => setInstapayAccount(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none bg-slate-50/50"
            />
            <span className="text-[9px] sm:text-[10px] text-slate-400 block mt-0.5">يظهر للمعلم كخيار تحويل انستاباي</span>
          </div>

          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-slate-700 mb-1">
              📱 رقم محفظة فودافون كاش
            </label>
            <input
              type="text"
              placeholder="مثال: 010XXXXXXXX"
              value={vodafoneCashAccount}
              onChange={(e) => setVodafoneCashAccount(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none bg-slate-50/50"
            />
            <span className="text-[9px] sm:text-[10px] text-slate-400 block mt-0.5">يظهر للمعلم كخيار محفظة إلكترونية</span>
          </div>

          <div>
            <label className="block text-[11px] sm:text-xs font-bold text-slate-700 mb-1">
              📊 نسبة عمولة المنصة (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                max="50"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                className="w-20 sm:w-24 border border-slate-200 rounded-xl px-2 py-2 text-xs font-bold text-center text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none bg-slate-50/50"
              />
              <button
                type="submit"
                disabled={savingSettings}
                className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-black py-2 px-3 sm:py-2.5 sm:px-4 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
              </button>
            </div>
            <span className="text-[9px] sm:text-[10px] text-slate-400 block mt-0.5">النسبة الافتراضية 10% لكل طالب</span>
          </div>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* قسم إعدادات وتأمين محرك الذكاء الاصطناعي (Google Gemini AI Engine) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-sm font-black text-slate-900">محرك ومفاتيح الذكاء الاصطناعي (AI Engine)</h2>
                <span className={`text-[9px] font-black px-2 py-0.5 rounded-md border ${
                  aiStatus?.hasGemini 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {aiStatus?.hasGemini ? '🟢 Gemini متصل ونشط' : '🟡 يعمل بالمحرك الاحتياطي'}
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400">
                المحرك النشط حالياً: <span className="font-bold text-slate-600">{aiStatus?.activeProvider || 'جاري الفحص...'}</span>
              </p>
            </div>
          </div>
          {aiMessage && (
            <span className="text-[10px] sm:text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {aiMessage}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveAIKey} className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 pt-1 sm:pt-2 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] sm:text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Key className="w-3.5 h-3.5 text-purple-600" />
              <span>مفتاح Google Gemini API Key الجديد</span>
            </label>
            <input
              type="password"
              placeholder={aiStatus?.hasGemini ? '•••••••••••••••••••••••••••••••• (مفتاح نشط - أدخل مفتاحاً جديداً للتحديث)' : 'أدخل مفتاح AIzaSy... لتفعيل قراءة الورق وتصحيح المقالي'}
              value={geminiKeyInput}
              onChange={(e) => setGeminiKeyInput(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 focus:outline-none bg-slate-50/50"
            />
            <span className="text-[9px] sm:text-[10px] text-slate-400 block mt-0.5">
              يُستخدم في رقمنة الامتحانات وسكرين شوت الرسومات البيانية وتصحيح المقالي وشات "مستر كَنترول".
            </span>
          </div>

          <div>
            <button
              type="submit"
              disabled={savingAi || !geminiKeyInput.trim()}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-black py-2 px-3 sm:py-2.5 sm:px-4 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>{savingAi ? 'جاري التحديث...' : 'تحديث وتأمين مفتاح الـ AI'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* سجل التحويلات الواردة عبر انستاباي وفودافون كاش */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900">سجل تحويلات العمولات وإشعارات الشحن</h2>
              {pendingCount > 0 && (
                <span className="bg-amber-500 text-slate-950 text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse">
                  {pendingCount} بانتظار المراجعة
                </span>
              )}
            </div>
            <p className="text-[10px] sm:text-xs text-slate-400">تحويلات المدرسين المباشرة لمحفظتك أو حساب انستاباي للمراجعة والاعتماد</p>
          </div>
        </div>

        {/* عرض الموبايل: كروت منظمة بدلاً من جدول عريض معقد */}
        <div className="md:hidden p-2.5 space-y-2.5">
          {sortedPayments.length > 0 ? (
            sortedPayments.map((p) => (
              <div
                key={p.id}
                className={`p-3 rounded-2xl border transition space-y-2.5 ${
                  p.status === 'PENDING'
                    ? 'bg-amber-50/50 border-amber-200 shadow-2xs'
                    : 'bg-white border-slate-200/90'
                }`}
              >
                {/* رأس الكارت: المعلم والحالة */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black text-slate-900">{p.teacher?.name}</h4>
                    <p className="text-[10px] text-slate-400 font-mono">{p.teacher?.phone}</p>
                  </div>

                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${
                    p.status === 'APPROVED' 
                      ? 'bg-emerald-100 text-emerald-800' 
                      : p.status === 'REJECTED'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                  }`}>
                    {p.status === 'APPROVED' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>معتمد ومفعل</span>
                      </>
                    ) : p.status === 'REJECTED' ? (
                      <>
                        <XCircle className="w-3 h-3 text-red-600" />
                        <span>مرفوض</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3 text-amber-600" />
                        <span>قيد المراجعة</span>
                      </>
                    )}
                  </span>
                </div>

                {/* تفاصيل المبلغ وطريقة التحويل والتاريخ */}
                <div className="flex items-center justify-between text-xs bg-slate-50/80 p-2 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-medium">العمولة ({commissionRate}%):</span>
                    <span className="font-black text-amber-600 text-xs sm:text-sm">{p.amount} ج.م</span>
                    <span className="text-[9px] text-slate-400 font-normal mr-1">({p.studentCount} طالب)</span>
                  </div>

                  <div className="text-center">
                    <span className="text-[10px] text-slate-400 block font-medium">طريقة الدفع:</span>
                    <span className="font-bold text-slate-700 text-[10px] sm:text-[11px]">
                      {p.paymentMethod === 'INSTAPAY' ? '⚡ انستاباي' : '📱 فودافون'}
                    </span>
                  </div>

                  <div className="text-left">
                    <span className="text-[10px] text-slate-400 block font-medium">التاريخ:</span>
                    <span className="text-slate-500 text-[10px] font-mono">
                      {new Date(p.createdAt).toLocaleDateString('ar-EG')}
                    </span>
                  </div>
                </div>

                {/* رقم المعاملة المرجعي وملاحظات الأدمن */}
                <div className="bg-white p-2 rounded-xl border border-slate-200/80 space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 text-[10px]">الرقم المرجعي / المحفظة:</span>
                    <span className="font-mono font-black text-slate-800 text-[11px] select-all">
                      {p.transactionRef || '-'}
                    </span>
                  </div>
                  {p.adminNotes && (
                    <p className="text-[10px] text-red-600 font-medium pt-1 border-t border-slate-100">
                      سبب الرفض: {p.adminNotes}
                    </p>
                  )}
                </div>

                {/* أزرار الإجراء للمشرف */}
                {p.status === 'PENDING' ? (
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      onClick={() => handleApprovePayment(p.id)}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 rounded-xl font-bold text-xs transition shadow-xs flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد وتفعيل السعة</span>
                    </button>
                    <button
                      onClick={() => handleRejectPayment(p.id)}
                      className="bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 py-2 px-3 rounded-xl font-bold text-xs transition border border-slate-200"
                    >
                      رفض
                    </button>
                  </div>
                ) : p.status === 'APPROVED' ? (
                  <p className="text-emerald-700 font-bold text-[10px] text-center bg-emerald-50 py-1.5 rounded-xl border border-emerald-100">
                    تم اعتماد التحويل وتفعيل سعة الطلاب للمعلم بنجاح ✓
                  </p>
                ) : (
                  <p className="text-red-600 font-bold text-[10px] text-center bg-red-50 py-1.5 rounded-xl border border-red-100">
                    تم رفض طلب التحويل ✕
                  </p>
                )}
              </div>
            ))
          ) : (
            <div className="text-center p-6 text-slate-400 font-bold text-xs">
              لا توجد إشعارات تحويل مسجلة حتى الآن.
            </div>
          )}
        </div>

        {/* عرض الديسكتوب: جدول كامل */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
              <tr>
                <th className="p-4">المعلم</th>
                <th className="p-4">قيمة العمولة ({commissionRate}%)</th>
                <th className="p-4">طريقة التحويل</th>
                <th className="p-4">رقم المعاملة / المحفظة المحول منها</th>
                <th className="p-4">التاريخ</th>
                <th className="p-4">الحالة</th>
                <th className="p-4 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedPayments.length > 0 ? (
                sortedPayments.map((p) => (
                  <tr key={p.id} className={`transition ${p.status === 'PENDING' ? 'bg-amber-50/50 hover:bg-amber-50' : 'hover:bg-slate-50/80'}`}>
                    <td className="p-4 font-bold text-slate-900">
                      {p.teacher?.name}
                      <span className="block text-[10px] text-slate-400">{p.teacher?.phone}</span>
                    </td>
                    <td className="p-4 font-black text-amber-600 text-sm">
                      {p.amount} ج.م
                      <span className="block text-[10px] text-slate-400 font-normal">عن {p.studentCount} طالب</span>
                    </td>
                    <td className="p-4">
                      <span className="font-semibold text-slate-700">
                        {p.paymentMethod === 'INSTAPAY' ? '⚡ انستاباي' : '📱 فودافون كاش'}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-slate-700 text-xs font-bold">
                      {p.transactionRef || '-'}
                      {p.adminNotes && (
                        <span className="block text-[10px] text-red-500 font-sans mt-0.5">سبب الرفض: {p.adminNotes}</span>
                      )}
                    </td>
                    <td className="p-4 text-slate-400 text-[11px]">
                      {new Date(p.createdAt).toLocaleDateString('ar-EG')}
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                        p.status === 'APPROVED' 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : p.status === 'REJECTED'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                      }`}>
                        {p.status === 'APPROVED' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>معتمد ومفعل</span>
                          </>
                        ) : p.status === 'REJECTED' ? (
                          <>
                            <XCircle className="w-3 h-3 text-red-600" />
                            <span>مرفوض</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>قيد المراجعة</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      {p.status === 'PENDING' ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleApprovePayment(p.id)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl font-bold text-[11px] transition shadow-xs flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>اعتماد وتفعيل</span>
                          </button>
                          <button
                            onClick={() => handleRejectPayment(p.id)}
                            className="bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition border border-slate-200"
                          >
                            رفض
                          </button>
                        </div>
                      ) : p.status === 'APPROVED' ? (
                        <span className="text-emerald-600 font-bold text-[11px]">تم التفعيل ✓</span>
                      ) : (
                        <span className="text-red-500 font-bold text-[11px]">مرفوض</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="text-center p-6 text-slate-400 font-bold">
                    لا توجد إشعارات تحويل مسجلة حتى الآن.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* كشف المعلمين والعمولات المستحقة */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">كشف المعلمين والعمولات المستحقة ({commissionRate}%)</h2>
            <p className="text-[10px] sm:text-xs text-slate-400">حصر دقيق لكل معلم: عدد الطلاب، إجمالي الدخل، وعمولة المنصة الصافية</p>
          </div>
        </div>

        {/* عرض الموبايل: كروت منظمة للمعلمين */}
        <div className="md:hidden p-2.5 space-y-2.5">
          {teachers.map((t) => (
            <div key={t.id} className="p-3 rounded-2xl bg-slate-50/60 border border-slate-200/90 space-y-2.5">
              
              {/* رأس كارت المعلم */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-slate-900">{t.name}</h4>
                  <p className="text-[10px] text-slate-400">{t.centerName ? `${t.centerName} • ` : ''}{t.phone}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  t.subscriptionStatus === 'ACTIVE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {t.subscriptionStatus === 'ACTIVE' ? 'نشط ومسدد' : 'فترة تجريبية'}
                </span>
              </div>

              {/* بيانات الإحصائيات في شبكة 3 أعمدة */}
              <div className="grid grid-cols-3 gap-1.5 bg-white p-2 rounded-xl border border-slate-100 text-center text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block font-medium leading-tight">الطلاب:</span>
                  <span className="font-black text-slate-800 text-xs">{t.studentCount} طالب</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block font-medium leading-tight">الامتحانات:</span>
                  <span className="font-bold text-slate-600 text-xs">{t.examCount} امتحان</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block font-medium leading-tight">الاشتراك:</span>
                  <span className="font-bold text-slate-700 text-xs">{t.studentFee} ج.م</span>
                </div>
              </div>

              {/* التفصيل المالي: دخل المعلم وعمولة المنصة */}
              <div className="flex flex-col min-[560px]:flex-row min-[560px]:items-center min-[560px]:justify-between gap-2 text-xs bg-white p-2.5 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between gap-2 min-[560px]:block">
                  <span className="text-[11px] text-slate-500 font-medium min-[560px]:block">إجمالي الدخل:</span>
                  <span className="font-bold text-slate-700 text-xs">{t.totalCollectedFromStudents?.toLocaleString()} ج.م</span>
                </div>
                <div className="flex items-center justify-between gap-2 min-[560px]:block min-[560px]:text-center">
                  <span className="text-[11px] text-slate-500 font-medium min-[560px]:block">نصيب المعلم:</span>
                  <span className="font-bold text-emerald-600 text-xs">{t.teacherShare?.toLocaleString()} ج.م</span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200/80 min-[560px]:block min-[560px]:text-left">
                  <span className="text-[11px] text-amber-800 font-black min-[560px]:block">عمولة المنصة ({commissionRate}%):</span>
                  <span className="font-black text-amber-700 text-xs">{t.platformDueCommission?.toLocaleString()} ج.م</span>
                </div>
              </div>

            </div>
          ))}
        </div>

        {/* عرض الديسكتوب: جدول كامل */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
              <tr>
                <th className="p-4">المعلم</th>
                <th className="p-4">عدد الطلاب</th>
                <th className="p-4">الامتحانات</th>
                <th className="p-4">اشتراك الطالب</th>
                <th className="p-4">إجمالي الدخل</th>
                <th className="p-4">نصيب المعلم</th>
                <th className="p-4">عمولة المنصة ({commissionRate}%)</th>
                <th className="p-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teachers.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/80 transition">
                  <td className="p-4 font-bold text-slate-900">
                    {t.name}
                    <span className="block text-[10px] text-slate-400">{t.centerName || t.phone}</span>
                  </td>
                  <td className="p-4 font-black text-slate-700">{t.studentCount} طالب</td>
                  <td className="p-4 font-medium text-slate-500">{t.examCount} امتحان</td>
                  <td className="p-4 font-bold text-slate-700">{t.studentFee} ج.م</td>
                  <td className="p-4 font-black text-slate-900">{t.totalCollectedFromStudents?.toLocaleString()} ج.م</td>
                  <td className="p-4 font-bold text-emerald-600">
                    {t.teacherShare?.toLocaleString()} ج.م
                  </td>
                  <td className="p-4 font-black text-amber-600 text-sm">
                    {t.platformDueCommission?.toLocaleString()} ج.م
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      t.subscriptionStatus === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {t.subscriptionStatus === 'ACTIVE' ? 'نشط ومسدد' : 'فترة تجريبية'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
