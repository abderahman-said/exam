import React, { useState, useEffect } from 'react';
import { 
  CreditCard, CheckCircle2, ShieldCheck, Zap, 
  Smartphone, Calendar, ArrowRight, DollarSign, Clock, AlertTriangle, TrendingUp, Sparkles, Copy, Check, Users, ShieldAlert, PlusCircle, Save
} from 'lucide-react';
import { subscriptionAPI } from '../services/api';
import { PageHeader } from './AppShell';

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
        <div className="w-10 h-10 border-4 border-grade border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-black text-ink">جاري تحميل بيانات الرصيد واشتراكات الطلاب...</p>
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
    <div className="max-w-6xl space-y-6 text-right pb-12">

      <PageHeader
        meta={<span className="chip-ink">عمولة المنصة {sub.commissionRate || 10}% عند شحن الأكواد فقط</span>}
        title="الاشتراك والأكواد"
        description={`أنت تحدد اشتراك الطالب (${currentPrice} ج.م شهرياً) وتحصّله كاملاً بنفسك. المنصة تأخذ ${commissionPerStudent} ج.م عن كل كود طالب تشحنه.`}
        stats={[
          { label: 'صافي أرباحك', value: (sub.teacherNetRevenue ?? 0).toLocaleString(), unit: 'ج.م / شهر', tone: 'text-grade-700', hint: `من ${sub.activeStudentsCount} طالب` },
          { label: 'الطلاب النشطون', value: sub.activeStudentsCount, unit: `/ ${sub.studentLimit}`, hint: 'من السعة المشحونة' },
          { label: 'اشتراك الطالب', value: currentPrice, unit: 'ج.م', hint: 'شهرياً، تحدده أنت' },
          { label: 'عمولة الكود', value: commissionPerStudent, unit: 'ج.م', hint: `${sub.commissionRate || 10}% تُدفع مقدماً` },
        ]}
      />

      {/* سعة الطلاب */}
      <div className="sheet p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-semibold text-lg text-ink">سعة الطلاب</h2>
            <p className="text-[13px] text-ink-500 tabular">مستخدم {sub.activeStudentsCount} من {sub.studentLimit} كود طالب</p>
          </div>
          <span className={sub.availableStudentQuota > 0 ? 'chip-grade self-start' : 'chip-pen self-start'}>
            متبقي {sub.availableStudentQuota} كود
          </span>
        </div>

        <div
          className="w-full bg-ink-100 h-2 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={quotaUsedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة استخدام سعة الطلاب"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              quotaUsedPercent >= 90 ? 'bg-pen' : quotaUsedPercent >= 75 ? 'bg-amber-500' : 'bg-grade'
            }`}
            style={{ width: `${quotaUsedPercent}%` }}
          />
        </div>

        {sub.availableStudentQuota === 0 && (
          <div className="px-4 py-3 rounded-xl bg-amber-50 text-sm text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>السعة المشحونة خلصت. اشحن أكواد إضافية من الأسفل علشان تقدر تضيف طلاب جدد لمجموعاتك.</span>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* تخصيص سعر اشتراك الطالب (Custom Pricing) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-8 shadow-xs space-y-4 sm:space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-grade" />
            <h2 className="text-base font-black text-ink">
              تخصيص قيمة اشتراك الطالب الشهري
            </h2>
          </div>
          <p className="text-xs text-ink-500 font-bold mt-1">
            حدد القيمة التي يدفعها الطالب لك شهرياً (الافتراضي 50 ج.م، وبحد أقصى 200 ج.م). المنصة ستحتسب عمولتها ({sub.commissionRate || 10}%) بناءً على هذا السعر.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
            <span className="col-span-3 sm:col-span-1 text-xs font-bold text-ink-500">أسعار سريعة مقترحة:</span>
            {[30, 45, 50, 75, 100, 150].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPresetPrice(preset)}
                className={`w-full sm:w-auto px-2 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition border ${
                  customPriceInput === String(preset)
                    ? 'bg-ink text-white border-ink'
                    : 'bg-paper text-ink-700 border-rule hover:bg-ink-100'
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
                className="w-full border-2 border-rule rounded-xl p-3 pl-32 text-base sm:text-sm font-black text-ink focus:border-grade focus:ring-2 focus:ring-grade/20 focus:outline-none transition"
                placeholder="أدخل السعر بالجنيه (مثال: 50)"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-ink-500">
                ج.م / طالب شهرياً
              </span>
            </div>

            <button
              type="submit"
              disabled={savingPrice || customPriceInput === String(currentPrice)}
              className="bg-grade hover:bg-grade-600 disabled:opacity-40 text-white font-black px-6 py-3 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>{savingPrice ? 'جاري الحفظ...' : 'حفظ السعر الجديد'}</span>
            </button>
          </form>

          {priceError && (
            <p className="text-xs font-bold text-pen bg-pen-100 p-2.5 rounded-xl border border-pen/30 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{priceError}</span>
            </p>
          )}

          {priceSuccess && (
            <p className="text-xs font-bold text-grade-700 bg-grade-50 p-2.5 rounded-xl border border-grade-200 flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>{priceSuccess}</span>
            </p>
          )}

          {parseFloat(customPriceInput) >= 10 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-paper rounded-xl border border-rule text-xs">
              <div>
                <p className="text-ink-500 font-bold">اشتراك الطالب المحصّل:</p>
                <p className="text-base font-black text-ink mt-0.5">{parseFloat(customPriceInput) || 0} ج.م</p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-r border-rule pt-3 sm:pt-0 sm:pr-3">
                <p className="text-grade font-black">أرباحك الصافية ({100 - (sub.commissionRate || 10)}%):</p>
                <p className="text-base font-black text-grade mt-0.5">
                  {((parseFloat(customPriceInput) || 0) * (1 - commissionRateFraction)).toFixed(1)} ج.م
                </p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-r border-rule pt-3 sm:pt-0 sm:pr-3">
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
      <div className="bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-8 shadow-xs space-y-4 sm:space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-xl bg-grade-50 text-grade flex items-center justify-center font-bold shrink-0">
              <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-ink">
                حساباتك لاستلام الاشتراكات من طلابك (فودافون كاش / انستاباي)
              </h2>
              <p className="text-[12px] sm:text-xs text-ink-500 font-bold mt-0.5">
                أدخل أرقامك ومحافظك الشخصية؛ ستظهر هذه البيانات لطلابك وأولياء أمورهم في بوابة الطالب لسداد مصاريف الدروس لك مباشرة
              </p>
            </div>
          </div>
          {collectionSuccess && (
            <span className="text-xs sm:text-xs font-bold text-grade-700 bg-grade-50 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-grade-200 flex items-center gap-1">
              <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {collectionSuccess}
            </span>
          )}
          {collectionError && (
            <span className="text-xs sm:text-xs font-bold text-pen bg-pen-100 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-pen/30 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {collectionError}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveCollection} className="space-y-3.5 sm:space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-black text-ink-700 mb-1">
                📱 رقم محفظة فودافون كاش الخاصة بك:
              </label>
              <input
                type="text"
                placeholder="مثال: 010XXXXXXXX"
                value={teacherVodafone}
                onChange={(e) => setTeacherVodafone(e.target.value)}
                className="w-full border border-rule rounded-xl p-2.5 sm:p-3 text-base sm:text-sm font-mono font-bold focus:border-grade focus:ring-2 focus:ring-grade/20 focus:outline-none"
              />
              <span className="text-[12px] sm:text-[12px] text-ink-500 font-bold mt-1 block">رقم المحفظة التي يستقبل عليها المعلم تحويلات الطلاب</span>
            </div>

            <div>
              <label className="block text-xs font-black text-ink-700 mb-1">
                ⚡ اسم حساب انستاباي الخاص بك (InstaPay Handle):
              </label>
              <input
                type="text"
                placeholder="مثال: teacher@instapay"
                value={teacherInstapay}
                onChange={(e) => setTeacherInstapay(e.target.value)}
                className="w-full border border-rule rounded-xl p-2.5 sm:p-3 text-base sm:text-sm font-mono font-bold focus:border-grade focus:ring-2 focus:ring-grade/20 focus:outline-none"
              />
              <span className="text-[12px] sm:text-[12px] text-ink-500 font-bold mt-1 block">يظهر للطالب للتحويل اللحظي بدون عمولة بنكية</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-ink-700 mb-1">
              📝 تعليمات سداد المصاريف للطلاب وأولياء الأمور (اختياري):
            </label>
            <textarea
              rows="2"
              placeholder="مثال: يرجى كتابة اسم الطالب ثلاثي في رسالة التحويل، وإرسال لقطة شاشة (سكرين شوت) على واتساب المعلم لتأكيد التفعيل."
              value={teacherInstructions}
              onChange={(e) => setTeacherInstructions(e.target.value)}
              className="w-full border border-rule rounded-xl p-2.5 sm:p-3 text-base sm:text-sm font-bold focus:border-grade focus:ring-2 focus:ring-grade/20 focus:outline-none resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCollection}
              className="w-full sm:w-auto bg-grade hover:bg-grade-600 disabled:opacity-50 text-white font-black py-2 sm:py-2.5 px-6 rounded-xl text-sm transition flex items-center justify-center gap-1.5 shadow-sm"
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
      <div className="bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-8 shadow-xs space-y-4 sm:space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-grade" />
            <h2 className="text-base font-black text-ink">
              شحن رصيد أكواد طلاب جديدة (تحويل عمولة المنصة مقدماً)
            </h2>
          </div>
          <p className="text-xs text-ink-500 font-bold mt-1">
            حدد عدد الطلاب الذين تريد شحن أكواد لهم، وحوّل عمولة المنصة فقط ({commissionPerStudent} ج.م عن كل طالب) عبر الحسابات الرسمية للمنصة أدناه
          </p>
        </div>

        {/* حاسبة شحن الطلاب */}
        <div className="bg-paper/80 p-3.5 sm:p-5 rounded-xl border border-rule space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="text-xs font-black text-ink-700">كم طالباً تريد شحن رصيد لهم؟</label>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              {[15, 30, 50, 100].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRechargeCount(num)}
                  className={`w-full sm:w-auto px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs font-black transition border ${
                    rechargeCount === num 
                      ? 'bg-grade text-white border-grade shadow-xs' 
                      : 'bg-white text-ink-700 border-rule hover:bg-ink-100'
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
              className="w-32 border-2 border-rule rounded-xl p-2.5 text-center text-base sm:text-sm font-black text-ink bg-white focus:border-grade focus:outline-none"
            />
            <span className="text-xs font-black text-ink-600">طالب</span>
          </div>

          {/* ملخص الحسبة الذكية */}
          <div className="p-3 sm:p-4 rounded-xl bg-white border border-grade-200 text-xs space-y-3">
            <div className="flex flex-col min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between gap-1 text-ink-600 font-bold">
              <span className="break-words">إجمالي ما ستحصله أنت من هؤلاء الطلاب (100%):</span>
              <span className="font-black text-ink text-sm">{totalTeacherRevenueFromRecharge} ج.م</span>
            </div>
            <div className="flex flex-col min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between gap-1 text-grade font-bold">
              <span className="break-words">أرباحك الصافية المتبقية معك كمعلم ({100 - (sub.commissionRate || 10)}%):</span>
              <span className="font-black text-sm">{netTeacherEarningsFromRecharge} ج.م</span>
            </div>
            <div className="border-t border-rule pt-2 flex flex-col min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between gap-1 text-purple-900 font-black">
              <span className="break-words">عمولة المنصة المطلوبة مقدماً لشحن الأكواد ({sub.commissionRate || 10}%):</span>
              <span className="text-base text-purple-700 bg-purple-50 px-3 py-1 rounded-lg border border-purple-200">
                {totalCommissionToPay} ج.م فقط
              </span>
            </div>
          </div>
        </div>

        {/* بيانات المحافظ المعتمدة الرسمية للمنصة (ديناميكية تماماً) */}
        <div className="space-y-3">
          <label className="text-xs font-black text-ink-700 block">اختر وسيلة التحويل لحساب المنصة الرسمي:</label>
          
          {sub.paymentOptions && sub.paymentOptions.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {sub.paymentOptions.map((opt) => (
                <div 
                  key={opt.method}
                  className={`p-4 rounded-xl border-2 transition cursor-pointer ${
                    paymentMethod === opt.method 
                      ? 'border-grade bg-grade-50/40 shadow-xs' 
                      : 'border-rule bg-paper hover:border-rule-strong'
                  }`} 
                  onClick={() => setPaymentMethod(opt.method)}
                >
                  <div className="flex items-center gap-3 mb-2.5">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base shrink-0 ${
                      opt.method === 'INSTAPAY' ? 'bg-purple-100 text-purple-700' : 'bg-pen-100 text-pen'
                    }`}>
                      {opt.method === 'INSTAPAY' ? '⚡' : '📱'}
                    </div>
                    <div>
                      <p className="text-xs font-black text-ink">{opt.label}</p>
                      <span className="text-[12px] text-ink-500 font-bold">{opt.instructions}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-rule text-xs font-mono font-black text-ink">
                    <span className="min-w-0 break-all">{opt.account}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(opt.account, opt.method);
                      }}
                      className="p-1 hover:text-grade-700 transition flex items-center gap-1 text-xs"
                    >
                      {copiedAccount === opt.method ? (
                        <span className="text-grade-700 font-sans font-bold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> تم النسخ
                        </span>
                      ) : (
                        <span className="text-ink-500 font-sans flex items-center gap-1">
                          <Copy className="w-3.5 h-3.5" /> نسخ
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 text-amber-900 text-xs font-bold text-center">
              ⚠️ لم تقم إدارة المنصة بضبط حسابات التحصيل الرسمية بعد. يرجى التواصل مع إدارة المنصة للاستفسار عن وسيلة التحويل المعتمدة.
            </div>
          )}
        </div>

        {/* نموذج تسجيل التحويل */}
        <form onSubmit={handlePay} className="border-t border-rule pt-5 space-y-4">
          <div>
            <label className="block text-xs font-black text-ink-700 mb-1.5">
              رقم العملية في انستاباي أو رقم المحفظة المحول منها *
            </label>
            <input
              type="text"
              placeholder="مثال: رقم العملية البنكية أو 010XXXXXXXX"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              className="w-full border border-rule rounded-xl p-3 text-base sm:text-sm font-bold focus:border-grade focus:ring-2 focus:ring-grade/20 focus:outline-none"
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
            className="w-full bg-grade hover:bg-grade-600 text-white font-black py-3.5 rounded-xl text-sm shadow-xs transition flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-50"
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
        <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/80 flex items-start gap-3 text-xs text-amber-900 leading-relaxed font-bold">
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
      <div className="bg-white rounded-xl sm:rounded-sheet border border-rule p-3.5 sm:p-6 shadow-xs">
        <h3 className="text-sm font-black text-ink mb-3">سجل عمليات الشحن والتحويلات السابقة</h3>
        {sub.invoices && sub.invoices.length > 0 ? (
          <div className="space-y-2">
            {sub.invoices.map((inv) => (
              <div key={inv.id} className="p-3.5 bg-paper rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-2">
                <div className="flex items-center gap-2">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                    inv.status === 'APPROVED' 
                      ? 'bg-grade-100 text-grade' 
                      : inv.status === 'REJECTED'
                      ? 'bg-pen-100 text-pen'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {inv.status === 'APPROVED' ? '✓' : inv.status === 'REJECTED' ? '✕' : '⏳'}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-ink">
                        {inv.amount} ج.م - شحن رصيد ({inv.studentCount || 30} طالب)
                      </p>
                      <span className={`px-2 py-0.5 rounded-full text-[12px] font-bold ${
                        inv.status === 'APPROVED'
                          ? 'bg-grade-100 text-grade-700'
                          : inv.status === 'REJECTED'
                          ? 'bg-pen-100 text-pen'
                          : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                      }`}>
                        {inv.status === 'APPROVED' ? 'تم الاعتماد والتفعيل' : inv.status === 'REJECTED' ? 'مرفوض' : 'قيد مراجعة الإدارة'}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink-500 font-mono mt-0.5 break-all">
                      {inv.paymentMethod === 'INSTAPAY' ? 'انستاباي' : 'فودافون كاش'} • مرجع: {inv.transactionRef || '-'}
                      {inv.adminNotes && <span className="text-pen font-sans mr-2">ملاحظة الإدارة: {inv.adminNotes}</span>}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-ink-500 font-bold">
                  {new Date(inv.createdAt).toLocaleDateString('ar-EG')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-500 text-center py-4 font-bold">لا توجد عمليات شحن سابقة مسجلة حتى الآن.</p>
        )}
      </div>

    </div>
  );
}
