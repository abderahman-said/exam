import React, { useState, useEffect } from 'react';
import { 
  CreditCard, CheckCircle2, ShieldCheck, Zap, 
  Smartphone, Calendar, ArrowRight, DollarSign, Clock, AlertTriangle, TrendingUp, Sparkles, Copy, Check, Users, ShieldAlert, PlusCircle, Save
} from 'lucide-react';
import { subscriptionAPI } from '../services/api';

export default function TeacherSubscriptionView({ onBack }) {
  const [sub, setSub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('INSTAPAY');
  const [transactionRef, setTransactionRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState('');
  
  // شحن رصيد الطلاب
  const [rechargeCount, setRechargeCount] = useState(30);

  // تعديل اشتراك الطالب المحدد من قِبل المعلم (بحد أقصى 200 ج.م)
  const [customPriceInput, setCustomPriceInput] = useState('50');
  const [savingPrice, setSavingPrice] = useState(false);
  const [priceError, setPriceError] = useState('');
  const [priceSuccess, setPriceSuccess] = useState('');

  // حسابات تحصيل المعلم من طلابه
  const [teacherVodafone, setTeacherVodafone] = useState('');
  const [teacherInstapay, setTeacherInstapay] = useState('');
  const [teacherInstructions, setTeacherInstructions] = useState('');
  const [savingCollection, setSavingCollection] = useState(false);
  const [collectionSuccess, setCollectionSuccess] = useState('');
  const [collectionError, setCollectionError] = useState('');

  useEffect(() => {
    loadSubscription();
  }, []);

  const loadSubscription = async () => {
    try {
      setLoading(true);
      const res = await subscriptionAPI.get();
      const s = res.data.subscription;
      setSub(s);
      setCustomPriceInput(String(s.studentSubscriptionFee || 50));
      
      // تعبئة حسابات المعلم الخاصة بالتحصيل
      if (s.teacherCollection) {
        setTeacherVodafone(s.teacherCollection.vodafoneCash || '');
        setTeacherInstapay(s.teacherCollection.instapayHandle || '');
        setTeacherInstructions(s.teacherCollection.paymentInstructions || '');
      }

      // تحديد وسيلة الدفع الافتراضية لحسابات المنصة
      if (s.paymentOptions && s.paymentOptions.length > 0) {
        setPaymentMethod(s.paymentOptions[0].method);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedAccount(key);
    setTimeout(() => setCopiedAccount(''), 2000);
  };

  // شحن رصيد طلاب إضافي بعد تحويل العمولة مقدماً
  const handlePay = async (e) => {
    e.preventDefault();
    if (!transactionRef.trim()) {
      alert('يرجى إدخال رقم المعاملة في انستاباي أو رقم المحفظة المحول منها');
      return;
    }
    if (!rechargeCount || rechargeCount < 1) {
      alert('يرجى تحديد عدد طلاب صالح للشحن');
      return;
    }
    setSubmitting(true);
    try {
      const res = await subscriptionAPI.pay({
        paymentMethod,
        transactionRef: transactionRef.trim(),
        studentCount: rechargeCount
      });
      alert(res.data?.message || `تم إرسال طلب شحن رصيد ${rechargeCount} طالب بنجاح! الطلب قيد المراجعة بواسطة إدارة المنصة وسيتم التفعيل فور التحقق.`);
      setTransactionRef('');
      await loadSubscription();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل تسجيل عملية التحويل');
    } finally {
      setSubmitting(false);
    }
  };

  // حفظ بيانات استلام المعلم للمصروفات من طلابه
  const handleSaveCollection = async (e) => {
    if (e) e.preventDefault();
    setCollectionError('');
    setCollectionSuccess('');
    setSavingCollection(true);
    try {
      const res = await subscriptionAPI.updateCollection({
        vodafoneCash: teacherVodafone.trim(),
        instapayHandle: teacherInstapay.trim(),
        paymentInstructions: teacherInstructions.trim()
      });
      setCollectionSuccess(res.data?.message || 'تم حفظ بيانات استلام الاشتراكات من طلابك بنجاح ✅');
      setTimeout(() => setCollectionSuccess(''), 3500);
    } catch (err) {
      setCollectionError(err.response?.data?.error || 'فشل حفظ بيانات التحصيل');
    } finally {
      setSavingCollection(false);
    }
  };

  // حفظ اشتراك الطالب الشهري المخصص (بحد أقصى 200 ج.م)
  const handleSavePrice = async (e) => {
    if (e) e.preventDefault();
    setPriceError('');
    setPriceSuccess('');

    const val = parseFloat(customPriceInput);
    if (isNaN(val) || val < 10) {
      setPriceError('أقل قيمة لاشتراك الطالب هي 10 جنيهات');
      return;
    }
    if (val > 200) {
      setPriceError('الحد الأقصى لاشتراك الطالب هو 200 جنيه مصري شهرياً');
      return;
    }

    try {
      setSavingPrice(true);
      const res = await subscriptionAPI.updatePricing({ pricePerStudent: val });
      setPriceSuccess(res.data?.message || 'تم تحديث سعر اشتراك الطالب بنجاح');
      await loadSubscription();
      setTimeout(() => setPriceSuccess(''), 3500);
    } catch (err) {
      setPriceError(err.response?.data?.error || 'فشل تحديث السعر');
    } finally {
      setSavingPrice(false);
    }
  };

  const applyPresetPrice = (preset) => {
    setCustomPriceInput(String(preset));
    setPriceError('');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4 font-cairo">
        <div className="w-10 h-10 border-4 border-[#02936C] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-black text-[#03243F]">جاري تحميل بيانات الرصيد واشتراكات الطلاب...</p>
      </div>
    );
  }

  if (!sub) return null;

  const currentPrice = sub.studentSubscriptionFee || 50.0;
  const commissionRateFraction = (sub.commissionRate || 10) / 100.0;
  const commissionPerStudent = (currentPrice * commissionRateFraction).toFixed(1);
  const teacherSharePerStudent = (currentPrice * (1 - commissionRateFraction)).toFixed(1);

  // حسابات شحن الرصيد
  const totalCommissionToPay = (rechargeCount * parseFloat(commissionPerStudent)).toFixed(1);
  const totalTeacherRevenueFromRecharge = (rechargeCount * currentPrice).toLocaleString();
  const netTeacherEarningsFromRecharge = (rechargeCount * parseFloat(teacherSharePerStudent)).toLocaleString();

  const quotaUsedPercent = sub.studentLimit > 0 
    ? Math.min(100, Math.round((sub.activeStudentsCount / sub.studentLimit) * 100))
    : 100;

  return (
    <div className="teacher-subscription-readable space-y-4 sm:space-y-6 text-right pb-12 font-cairo">
      
      {/* رأس الصفحة وزر الرجوع */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-slate-500 hover:text-[#03243F] bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 transition shadow-2xs"
        >
          <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>الرجوع للداشبورد</span>
        </button>

        <span className="text-[10px] sm:text-xs font-bold text-slate-400">
          إدارة الاشتراكات والفوترة ونظام الأكواد
        </span>
      </div>

      {/* ========================================================================= */}
      {/* بانر نموذج الأكواد والشحن بنسبة العمولة */}
      {/* ========================================================================= */}
      <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-l from-[#03243F] via-[#053258] to-[#02936C] p-4 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5 sm:mb-2 flex-wrap">
            <span className="bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              أنت صاحب الدخل الكامل
            </span>
            <span className="text-[10px] sm:text-xs text-emerald-200 font-bold">
              المنصة تأخذ فقط {sub.commissionRate || 10}% عند شحن الأكواد
            </span>
          </div>

          <h1 className="text-lg sm:text-2xl font-black">رصيد الطلاب واشتراك المنصة</h1>
          <p className="text-[11px] sm:text-xs text-slate-200 mt-1 max-w-xl leading-relaxed">
            أنت تحدد سعر اشتراك الطالب شهرياً ({currentPrice} ج.م)، وتحصّل المبلغ كاملاً بنفسك مباشرة من طلابك. المنصة تتقاضى فقط عمولة {sub.commissionRate || 10}% ({commissionPerStudent} ج.م عن كل كود طالب) عند شحن سعتك.
          </p>
        </div>

        {/* بطاقة الحساب السريع للأرباح */}
        <div className="bg-white/10 backdrop-blur-md p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-white/20 text-center w-full sm:w-auto min-w-[180px] shrink-0">
          <span className="text-[10px] sm:text-[11px] text-emerald-200 font-bold block mb-0.5 sm:mb-1">أرباحك الصافية الحالية</span>
          <p className="text-xl sm:text-2xl font-black text-white">{sub.teacherNetRevenue?.toLocaleString()} <span className="text-xs font-normal">ج.م/شهر</span></p>
          <span className="text-[9.5px] sm:text-[10px] text-slate-300 block mt-0.5">
            من إجمالي {sub.activeStudentsCount} طالب مسجل لديك
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* بطاقة سعة الطلاب المشحونة واستيعاب المجموعات (Capacity Meter) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-3.5 sm:p-6 shadow-xs space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-[#02936C] flex items-center justify-center font-bold shrink-0">
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-black text-[#03243F]">سعة الطلاب المشحونة بحسابك</h2>
              <p className="text-[10px] sm:text-xs text-slate-400">
                مستهلك {sub.activeStudentsCount} طالب من إجمالي سعة مشحونة: {sub.studentLimit} طالب
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-[10px] sm:text-xs font-black px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-lg sm:rounded-xl border ${
              sub.availableStudentQuota > 0 
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                : 'bg-red-50 text-red-700 border-red-200'
            }`}>
              المتبقي: {sub.availableStudentQuota} كود طالب متاح
            </span>
          </div>
        </div>

        {/* شريط السعة التفاعلي */}
        <div className="space-y-1">
          <div className="w-full bg-slate-100 h-2.5 sm:h-3 rounded-full overflow-hidden p-0.5 border border-slate-200">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                quotaUsedPercent >= 90 ? 'bg-red-500' : quotaUsedPercent >= 75 ? 'bg-amber-500' : 'bg-[#02936C]'
              }`}
              style={{ width: `${quotaUsedPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] sm:text-[11px] font-bold text-slate-400">
            <span>استهلاكك الحالي: {quotaUsedPercent}%</span>
            <span>إجمالي السعة المشحونة: {sub.studentLimit} طالب</span>
          </div>
        </div>

        {sub.availableStudentQuota === 0 && (
          <div className="bg-amber-50 p-2.5 sm:p-3 rounded-xl border border-amber-200 text-[11px] sm:text-xs text-amber-900 font-bold flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>لقد استهلكت رصيد الطلاب المشحون لديك بالكامل! يرجى شحن رصيد طلاب إضافي أدناه لإضافة المزيد من الطلاب لمجموعاتك.</span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        
        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[10.5px] sm:text-xs font-bold text-slate-400">سعة الطلاب الإجمالية</span>
          <p className="text-lg sm:text-xl font-black text-[#03243F] mt-1">{sub.studentLimit} <span className="text-xs font-normal">طالب</span></p>
          <span className="text-[9.5px] sm:text-[10px] text-slate-400 font-bold block mt-0.5">مشحونة ومفعلة</span>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[10.5px] sm:text-xs font-bold text-slate-400">الطلاب النشطين حالياً</span>
          <p className="text-lg sm:text-xl font-black text-[#02936C] mt-1">{sub.activeStudentsCount} <span className="text-xs font-normal">طالب</span></p>
          <span className="text-[9.5px] sm:text-[10px] text-emerald-600 font-bold block mt-0.5">داخل المجموعات</span>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[10.5px] sm:text-xs font-bold text-slate-400">اشتراك الطالب الشهري</span>
          <p className="text-lg sm:text-xl font-black text-purple-700 mt-1">{currentPrice} <span className="text-xs font-normal">ج.م</span></p>
          <span className="text-[9.5px] sm:text-[10px] text-purple-600 font-bold block mt-0.5">تحدده أنت لكل طالب</span>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[10.5px] sm:text-xs font-bold text-slate-400">عمولة المنصة للكود</span>
          <p className="text-lg sm:text-xl font-black text-amber-600 mt-1">{commissionPerStudent} <span className="text-xs font-normal">ج.م</span></p>
          <span className="text-[9.5px] sm:text-[10px] text-amber-600 font-bold block mt-0.5">فقط {sub.commissionRate || 10}% مقدماً</span>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* تخصيص سعر اشتراك الطالب (Custom Pricing) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-3.5 sm:p-8 shadow-xs space-y-4 sm:space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#02936C]" />
            <h2 className="text-base font-black text-[#03243F]">
              تخصيص قيمة اشتراك الطالب الشهري
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-bold mt-1">
            حدد القيمة التي يدفعها الطالب لك شهرياً (الافتراضي 50 ج.م، وبحد أقصى 200 ج.م). المنصة ستحتسب عمولتها ({sub.commissionRate || 10}%) بناءً على هذا السعر.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
            <span className="col-span-3 sm:col-span-1 text-xs font-bold text-slate-400">أسعار سريعة مقترحة:</span>
            {[30, 45, 50, 75, 100, 150].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPresetPrice(preset)}
                className={`w-full sm:w-auto px-2 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition border ${
                  customPriceInput === String(preset)
                    ? 'bg-[#03243F] text-white border-[#03243F]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset} ج.م
              </button>
            ))}
          </div>

          <form onSubmit={handleSavePrice} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <input
                type="number"
                min="10"
                max="200"
                step="1"
                value={customPriceInput}
                onChange={(e) => {
                  setCustomPriceInput(e.target.value);
                  setPriceError('');
                  setPriceSuccess('');
                }}
                className="w-full border-2 border-slate-200 rounded-2xl p-3 pl-32 text-base sm:text-sm font-black text-[#03243F] focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none transition"
                placeholder="أدخل السعر بالجنيه (مثال: 50)"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                ج.م / طالب شهرياً
              </span>
            </div>

            <button
              type="submit"
              disabled={savingPrice || customPriceInput === String(currentPrice)}
              className="bg-[#02936C] hover:bg-[#027d5c] disabled:opacity-40 text-white font-black px-6 py-3 rounded-2xl text-xs transition flex items-center justify-center gap-2 shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>{savingPrice ? 'جاري الحفظ...' : 'حفظ السعر الجديد'}</span>
            </button>
          </form>

          {priceError && (
            <p className="text-xs font-bold text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{priceError}</span>
            </p>
          )}

          {priceSuccess && (
            <p className="text-xs font-bold text-emerald-700 bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>{priceSuccess}</span>
            </p>
          )}

          {parseFloat(customPriceInput) >= 10 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500 font-bold">اشتراك الطالب المحصّل:</p>
                <p className="text-base font-black text-[#03243F] mt-0.5">{parseFloat(customPriceInput) || 0} ج.م</p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-r border-slate-200 pt-3 sm:pt-0 sm:pr-3">
                <p className="text-[#02936C] font-black">أرباحك الصافية ({100 - (sub.commissionRate || 10)}%):</p>
                <p className="text-base font-black text-[#02936C] mt-0.5">
                  {((parseFloat(customPriceInput) || 0) * (1 - commissionRateFraction)).toFixed(1)} ج.م
                </p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-r border-slate-200 pt-3 sm:pt-0 sm:pr-3">
                <p className="text-purple-700 font-black">عمولة المنصة ({sub.commissionRate || 10}%):</p>
                <p className="text-base font-black text-purple-800 mt-0.5">
                  {((parseFloat(customPriceInput) || 0) * commissionRateFraction).toFixed(1)} ج.م فقط
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* حسابات المعلم الخاصة لاستلام الاشتراكات من الطلاب وأولياء الأمور */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-3.5 sm:p-8 shadow-xs space-y-4 sm:space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-50 text-[#02936C] flex items-center justify-center font-bold shrink-0">
              <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#03243F]">
                حساباتك لاستلام الاشتراكات من طلابك (فودافون كاش / انستاباي)
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-500 font-bold mt-0.5">
                أدخل أرقامك ومحافظك الشخصية؛ ستظهر هذه البيانات لطلابك وأولياء أمورهم في بوابة الطالب لسداد مصاريف الدروس لك مباشرة
              </p>
            </div>
          </div>
          {collectionSuccess && (
            <span className="text-[11px] sm:text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1">
              <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {collectionSuccess}
            </span>
          )}
          {collectionError && (
            <span className="text-[11px] sm:text-xs font-bold text-red-700 bg-red-50 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-red-200 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {collectionError}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveCollection} className="space-y-3.5 sm:space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                📱 رقم محفظة فودافون كاش الخاصة بك:
              </label>
              <input
                type="text"
                placeholder="مثال: 010XXXXXXXX"
                value={teacherVodafone}
                onChange={(e) => setTeacherVodafone(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 sm:p-3 text-base sm:text-sm font-mono font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
              />
              <span className="text-[9.5px] sm:text-[10px] text-slate-400 font-bold mt-1 block">رقم المحفظة التي يستقبل عليها المعلم تحويلات الطلاب</span>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                ⚡ اسم حساب انستاباي الخاص بك (InstaPay Handle):
              </label>
              <input
                type="text"
                placeholder="مثال: teacher@instapay"
                value={teacherInstapay}
                onChange={(e) => setTeacherInstapay(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 sm:p-3 text-base sm:text-sm font-mono font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
              />
              <span className="text-[9.5px] sm:text-[10px] text-slate-400 font-bold mt-1 block">يظهر للطالب للتحويل اللحظي بدون عمولة بنكية</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">
              📝 تعليمات سداد المصاريف للطلاب وأولياء الأمور (اختياري):
            </label>
            <textarea
              rows="2"
              placeholder="مثال: يرجى كتابة اسم الطالب ثلاثي في رسالة التحويل، وإرسال لقطة شاشة (سكرين شوت) على واتساب المعلم لتأكيد التفعيل."
              value={teacherInstructions}
              onChange={(e) => setTeacherInstructions(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-2.5 sm:p-3 text-base sm:text-sm font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCollection}
              className="w-full sm:w-auto bg-[#02936C] hover:bg-[#027d5c] disabled:opacity-50 text-white font-black py-2 sm:py-2.5 px-6 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{savingCollection ? 'جاري الحفظ...' : 'حفظ بيانات التحصيل للطلاب'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* شحن رصيد أكواد إضافية وتحويل عمولة المنصة */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-3.5 sm:p-8 shadow-xs space-y-4 sm:space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#02936C]" />
            <h2 className="text-base font-black text-[#03243F]">
              شحن رصيد أكواد طلاب جديدة (تحويل عمولة المنصة مقدماً)
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-bold mt-1">
            حدد عدد الطلاب الذين تريد شحن أكواد لهم، وحوّل عمولة المنصة فقط ({commissionPerStudent} ج.م عن كل طالب) عبر الحسابات الرسمية للمنصة أدناه
          </p>
        </div>

        {/* حاسبة شحن الطلاب */}
        <div className="bg-slate-50/80 p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="text-xs font-black text-slate-700">كم طالباً تريد شحن رصيد لهم؟</label>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              {[15, 30, 50, 100].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRechargeCount(num)}
                  className={`w-full sm:w-auto px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs font-black transition border ${
                    rechargeCount === num 
                      ? 'bg-[#02936C] text-white border-[#02936C] shadow-xs' 
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  +{num} طالب
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="number"
              min="1"
              max="500"
              value={rechargeCount}
              onChange={(e) => setRechargeCount(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-32 border-2 border-slate-200 rounded-xl p-2.5 text-center text-base sm:text-sm font-black text-[#03243F] bg-white focus:border-[#02936C] focus:outline-none"
            />
            <span className="text-xs font-black text-slate-600">طالب</span>
          </div>

          {/* ملخص الحسبة الذكية */}
          <div className="p-3 sm:p-4 rounded-xl bg-white border border-emerald-100 text-xs space-y-3">
            <div className="flex flex-col min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between gap-1 text-slate-600 font-bold">
              <span className="break-words">إجمالي ما ستحصله أنت من هؤلاء الطلاب (100%):</span>
              <span className="font-black text-[#03243F] text-sm">{totalTeacherRevenueFromRecharge} ج.م</span>
            </div>
            <div className="flex flex-col min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between gap-1 text-[#02936C] font-bold">
              <span className="break-words">أرباحك الصافية المتبقية معك كمعلم ({100 - (sub.commissionRate || 10)}%):</span>
              <span className="font-black text-sm">{netTeacherEarningsFromRecharge} ج.م</span>
            </div>
            <div className="border-t border-slate-100 pt-2 flex flex-col min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between gap-1 text-purple-900 font-black">
              <span className="break-words">عمولة المنصة المطلوبة مقدماً لشحن الأكواد ({sub.commissionRate || 10}%):</span>
              <span className="text-base text-purple-700 bg-purple-50 px-3 py-1 rounded-lg border border-purple-200">
                {totalCommissionToPay} ج.م فقط
              </span>
            </div>
          </div>
        </div>

        {/* بيانات المحافظ المعتمدة الرسمية للمنصة (ديناميكية تماماً) */}
        <div className="space-y-3">
          <label className="text-xs font-black text-slate-700 block">اختر وسيلة التحويل لحساب المنصة الرسمي:</label>
          
          {sub.paymentOptions && sub.paymentOptions.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {sub.paymentOptions.map((opt) => (
                <div 
                  key={opt.method}
                  className={`p-4 rounded-2xl border-2 transition cursor-pointer ${
                    paymentMethod === opt.method 
                      ? 'border-[#02936C] bg-emerald-50/40 shadow-xs' 
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`} 
                  onClick={() => setPaymentMethod(opt.method)}
                >
                  <div className="flex items-center gap-3 mb-2.5">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-base shrink-0 ${
                      opt.method === 'INSTAPAY' ? 'bg-purple-100 text-purple-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {opt.method === 'INSTAPAY' ? '⚡' : '📱'}
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#03243F]">{opt.label}</p>
                      <span className="text-[10px] text-slate-400 font-bold">{opt.instructions}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-black text-slate-900">
                    <span className="min-w-0 break-all">{opt.account}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(opt.account, opt.method);
                      }}
                      className="p-1 hover:text-emerald-600 transition flex items-center gap-1 text-[11px]"
                    >
                      {copiedAccount === opt.method ? (
                        <span className="text-emerald-600 font-sans font-bold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> تم النسخ
                        </span>
                      ) : (
                        <span className="text-slate-400 font-sans flex items-center gap-1">
                          <Copy className="w-3.5 h-3.5" /> نسخ
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-amber-900 text-xs font-bold text-center">
              ⚠️ لم تقم إدارة المنصة بضبط حسابات التحصيل الرسمية بعد. يرجى التواصل مع إدارة المنصة للاستفسار عن وسيلة التحويل المعتمدة.
            </div>
          )}
        </div>

        {/* نموذج تسجيل التحويل */}
        <form onSubmit={handlePay} className="border-t border-slate-100 pt-5 space-y-4">
          <div>
            <label className="block text-xs font-black text-slate-700 mb-1.5">
              رقم العملية في انستاباي أو رقم المحفظة المحول منها *
            </label>
            <input
              type="text"
              placeholder="مثال: رقم العملية البنكية أو 010XXXXXXXX"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-3 text-base sm:text-sm font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
              required
            />
          </div>

          <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl flex items-center gap-2 text-xs text-blue-900 font-bold">
            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
            <span>فلو الاعتماد: فور تسجيل التحويل يدخل الطلب قيد مراجعة إدارة المنصة (Pending) وسيتم تفعيل الرصيد فور مطابقة التحويل.</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#02936C] hover:bg-[#027d5c] text-white font-black py-3.5 rounded-2xl text-xs shadow-md shadow-[#02936C]/20 transition flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submitting 
                ? 'جاري إرسال إشعار التحويل...' 
                : `إرسال إشعار تحويل (${totalCommissionToPay} ج.م) لشحن رصيد ${rechargeCount} طالب 🚀`}
            </span>
          </button>
        </form>

        {/* حماية الأكواد ومكافحة التلاعب */}
        <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200/80 flex items-start gap-3 text-xs text-amber-900 leading-relaxed font-bold">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-black text-amber-950 mb-0.5">ضمان حماية حقوقك وحقوق المنصة بالأكواد الفردية:</p>
            <p>
              الأكواد الصادرة في المنصة مشفرة ومخصصة استخدام مرة واحدة (Single-use)؛ فور دخول الطالب للامتحان يُربط الكود باسمه ويُحرق في قاعدة البيانات تلقائياً، ويمنع النظام تماماً دخول أي طالب ثانٍ بنفس الكود.
            </p>
          </div>
        </div>

      </div>

      {/* سجل التحويلات السابقة وحالتها */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-3.5 sm:p-6 shadow-xs">
        <h3 className="text-sm font-black text-[#03243F] mb-3">سجل عمليات الشحن والتحويلات السابقة</h3>
        {sub.invoices && sub.invoices.length > 0 ? (
          <div className="space-y-2">
            {sub.invoices.map((inv) => (
              <div key={inv.id} className="p-3.5 bg-slate-50 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-2">
                <div className="flex items-center gap-2">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                    inv.status === 'APPROVED' 
                      ? 'bg-emerald-100 text-[#02936C]' 
                      : inv.status === 'REJECTED'
                      ? 'bg-red-100 text-red-600'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {inv.status === 'APPROVED' ? '✓' : inv.status === 'REJECTED' ? '✕' : '⏳'}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-[#03243F]">
                        {inv.amount} ج.م - شحن رصيد ({inv.studentCount || 30} طالب)
                      </p>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        inv.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.status === 'REJECTED'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                      }`}>
                        {inv.status === 'APPROVED' ? 'تم الاعتماد والتفعيل' : inv.status === 'REJECTED' ? 'مرفوض' : 'قيد مراجعة الإدارة'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5 break-all">
                      {inv.paymentMethod === 'INSTAPAY' ? 'انستاباي' : 'فودافون كاش'} • مرجع: {inv.transactionRef || '-'}
                      {inv.adminNotes && <span className="text-red-500 font-sans mr-2">ملاحظة الإدارة: {inv.adminNotes}</span>}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400 font-bold">
                  {new Date(inv.createdAt).toLocaleDateString('ar-EG')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-4 font-bold">لا توجد عمليات شحن سابقة مسجلة حتى الآن.</p>
        )}
      </div>

    </div>
  );
}
