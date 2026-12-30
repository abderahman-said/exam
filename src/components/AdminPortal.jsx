import React, { useState, useEffect } from 'react';
import { examsLabel, studentsLabel } from '../utils/arabicCount';
import { RefreshCw } from 'lucide-react';
import { adminAPI } from '../services/api';
import { PageHeader } from './AppShell';
import ActivatePlanModal from './ActivatePlanModal';
import { confirmAction, notify } from './Feedback';
import Modal, { ModalHeader } from './Modal';
import ReceiptModal from './ReceiptModal';
import AdminBillingSettings from './AdminBillingSettings';
import AdminPilotMetrics from './AdminPilotMetrics';
import { createRenewalReminderLink } from '../utils/whatsapp';
import { PAYMENT_METHODS, formatDate, subscriptionPaymentText } from '../utils/payments';

const PLAN_STATES = {
  PAID: { label: 'مشترك', chip: 'chip-grade' },
  FREE: { label: 'مجاني', chip: 'chip-ink' },
  TRIAL: { label: 'بيجرّب', chip: 'chip-warn' },
  TRIAL_ENDED: { label: 'تجربته خلصت', chip: 'chip-pen' },
  GRACE: { label: 'في المهلة', chip: 'chip-warn' },
  EXPIRED: { label: 'منتهي', chip: 'chip-pen' },
};

const stateOf = (teacher) => (teacher.trialEnded ? 'TRIAL_ENDED' : teacher.planState);

export default function AdminPortal() {
  const [stats, setStats] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [newPassword, setNewPassword] = useState(null); // { teacher, password } بتظهر مرة واحدة
  const [reviewing, setReviewing] = useState(null); // التحويل اللي بنراجع إيصاله
  const [activating, setActivating] = useState(null); // المعلم اللي بنفعّل له باقة

  // إعدادات محرك الذكاء الاصطناعي ومفتاح Gemini
  const [aiStatus, setAiStatus] = useState(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [savingAi, setSavingAi] = useState(false);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    try {
      setLoading(true);
      setLoadError('');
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
      setSettings(settingsRes.data.settings);
      if (aiRes.data?.status) {
        setAiStatus(aiRes.data.status);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('admin_token');
        window.location.href = '/admin/login';
        return;
      }
      console.error(err);
      const message = err.response?.data?.error || 'راجع النت وجرّب تاني.';
      setLoadError(message);
      notify(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const reviewPayment = async (status, reason) => {
    const res = await adminAPI.updatePaymentStatus(reviewing.id, status, reason);
    setReviewing(null);
    notify(res.data.message);
    loadAdminData();
  };

  const handleActivated = (message) => {
    setActivating(null);
    notify(message);
    loadAdminData();
  };

  // تحديث الأرقام بعد حفظ الإعدادات، من غير ما الصفحة تتحمّل من الأول
  const refreshPlans = async () => {
    const res = await adminAPI.getTeachers();
    setTeachers(res.data.teachers || []);
  };

  const handleResetPassword = async (t) => {
    if (!(await confirmAction({
      title: `كلمة مرور جديدة لـ ${t.name}؟`,
      body: 'اتأكد الأول إن اللي بيكلمك هو صاحب الحساب ومن رقمه. القديمة مش هتنفع بعدها.',
      confirmLabel: 'اعمل كلمة جديدة',
    }))) return;
    try {
      const { data } = await adminAPI.resetTeacherPassword(t.id);
      setNewPassword({ teacher: t, password: data.password });
    } catch (err) {
      notify(err.response?.data?.error || 'كلمة المرور مااتغيّرتش. جرّب تاني.', 'error');
    }
  };

  const handleSaveAIKey = async (e) => {
    e.preventDefault();
    if (!geminiKeyInput.trim()) {
      notify('الصق المفتاح الأول', 'error');
      return;
    }
    try {
      setSavingAi(true);
      const res = await adminAPI.saveAIConfig({ geminiKey: geminiKeyInput.trim() });
      if (res.data?.status) {
        setAiStatus(res.data.status);
      }
      setGeminiKeyInput('');
      notify('المفتاح اتحفظ');
    } catch (err) {
      notify(err.response?.data?.error || 'المفتاح مااتحفظش. راجعه وجرّب تاني.', 'error');
    } finally {
      setSavingAi(false);
    }
  };

  if (!stats) {
    return loadError ? (
      <div className="sheet px-6 py-14 text-center">
        <h1 className="text-base font-bold text-ink">بيانات المنصة ماتحملتش</h1>
        <p className="mt-1 text-sm text-ink-600">{loadError}</p>
        <button onClick={loadAdminData} className="btn-primary mt-5">حاول تاني</button>
      </div>
    ) : (
      <div role="status" aria-label="جارٍ تحميل بيانات المنصة" className="space-y-6">
        <div className="skeleton h-9 w-40" />
        <div className="skeleton h-24 rounded-sheet" />
        <div className="skeleton h-64 rounded-sheet" />
        <div className="skeleton h-80 rounded-sheet" />
      </div>
    );
  }

  // فرز التحويلات: الطلبات المعلقة (PENDING) أولاً
  const sortedPayments = [...payments].sort((a, b) => {
    if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
    if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const followUpCount = teachers.filter(t => t.needsFollowUp).length;
  const pendingCount = payments.filter(p => p.status === 'PENDING').length;

  return (
    <div className="text-right space-y-6">
      <PageHeader
        title="المنصة"
        actions={
          <button onClick={loadAdminData} disabled={loading} className="btn-outline">
            {loading ? <span className="spinner" aria-hidden="true" /> : <RefreshCw className="w-4 h-4" />}
            حدّث الأرقام
          </button>
        }
        stats={[
          {
            label: 'دخل آخر 30 يوم',
            value: (stats.revenueLast30DaysEGP ?? 0).toLocaleString(),
            unit: 'ج.م',
            tone: 'text-grade-700',
            hint: `الإجمالي ${(stats.totalRevenueEGP ?? 0).toLocaleString()} ج.م`,
          },
          {
            label: 'معلمين مشتركين',
            value: stats.payingTeachers ?? 0,
            unit: `من ${stats.totalTeachers ?? 0}`,
            hint: 'باقة مدفوعة وسارية',
          },
          {
            label: 'تحويلات منتظرة',
            value: pendingCount,
            hint: pendingCount > 0 ? `بـ ${(stats.pendingRevenueEGP ?? 0).toLocaleString()} ج.م` : 'مفيش حاجة منتظرة',
          },
          {
            label: 'الطلاب',
            value: stats.totalStudents ?? 0,
            hint: examsLabel(stats.totalExams ?? 0),
          },
        ]}
      />

      {/* المعلمين وباقاتهم */}
      <section className="sheet" aria-labelledby="teachers-title">
        <div className="px-4 sm:px-6 py-4 border-b border-rule">
          <h2 id="teachers-title" className="text-base font-bold text-ink">المعلمين</h2>
          <p className="text-sm text-ink-600">
            لو معلم دفع على واتساب، فعّل باقته من هنا.
            {followUpCount > 0 && <strong className="font-semibold text-warn-700"> {followUpCount} محتاجين متابعة للتجديد، وهم أول القايمة.</strong>}
          </p>
        </div>
        <ul className="divide-y divide-rule">
          {teachers.map((t) => (
            <li key={t.id} className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 flex-wrap text-sm font-semibold text-ink">
                  {t.name}
                  <span className={PLAN_STATES[stateOf(t)].chip}>{PLAN_STATES[stateOf(t)].label}</span>
                  {t.hasPendingPayment && <span className="chip-ink">تحويل منتظر</span>}
                </p>
                <p className="mt-0.5 text-xs text-ink-600 tabular">
                  {t.studentCount} من {studentsLabel(t.studentLimit)}، {examsLabel(t.examCount)}، {stateOf(t) === 'FREE' ? 'من غير مدة' : `${['EXPIRED', 'GRACE', 'TRIAL_ENDED'].includes(stateOf(t)) ? 'انتهى' : 'لحد'} ${formatDate(t.subscriptionExpiresAt)}`}
                </p>
                <p className="text-xs text-ink-500 tabular">
                  {t.centerName ? `${t.centerName}، ` : ''}<span dir="ltr">{t.phone}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {t.needsFollowUp && !t.hasPendingPayment && (
                  <a href={createRenewalReminderLink(t)} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                    فكّره على واتساب
                  </a>
                )}
                <button type="button" onClick={() => handleResetPassword(t)} className="btn-ghost btn-sm">نسي كلمة المرور</button>
                <button type="button" onClick={() => setActivating(t)} disabled={t.hasPendingPayment} className="btn-outline btn-sm">
                  فعّل باقة
                </button>
              </div>
            </li>
          ))}
        </ul>
        {teachers.length === 0 && <p className="px-6 py-10 text-center text-sm text-ink-600">لسه مفيش معلمين مسجلين.</p>}
      </section>

      {/* الاشتراكات والتحويلات */}
      <section className="sheet" aria-labelledby="payments-title">
        <div className="px-4 sm:px-6 py-4 border-b border-rule flex items-center justify-between gap-3">
          <h2 id="payments-title" className="text-base font-bold text-ink">الاشتراكات والتحويلات</h2>
          {pendingCount > 0 && <span className="chip-warn">{pendingCount} مستني مراجعتك</span>}
        </div>

        {sortedPayments.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-ink-600">لسه مفيش اشتراكات مسجلة.</p>
        ) : (
          <>
            <ul className="md:hidden divide-y divide-rule">
              {sortedPayments.map((p) => (
                <li key={p.id} className="px-4 py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{p.teacher?.name}</p>
                      <p className="text-xs text-ink-500 tabular" dir="ltr">{p.teacher?.phone}</p>
                    </div>
                    <PaymentStatus status={p.status} />
                  </div>
                  <p className="text-sm text-ink-700 tabular">
                    <strong className="font-bold text-ink">{p.amount} ج.م</strong>، {subscriptionPaymentText(p)}
                  </p>
                  <p className="text-xs text-ink-500 tabular">
                    {PAYMENT_METHODS[p.paymentMethod] || p.paymentMethod}، {formatDate(p.createdAt)}
                    {p.transactionRef ? `، رقم ${p.transactionRef}` : ''}
                  </p>
                  {p.adminNotes && <p className="text-xs text-pen">سبب الرفض: {p.adminNotes}</p>}
                  {p.status === 'PENDING' && (
                    <button onClick={() => setReviewing(p)} className="btn-primary w-full">راجع التحويل</button>
                  )}
                  {p.status !== 'PENDING' && p.hasReceipt && (
                    <button onClick={() => setReviewing(p)} className="btn-outline btn-sm">شوف الإيصال</button>
                  )}
                </li>
              ))}
            </ul>
            <div className="hidden md:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>المعلم</th>
                    <th>المبلغ</th>
                    <th>الطريقة</th>
                    <th>رقم التحويل</th>
                    <th>التاريخ</th>
                    <th>الحالة</th>
                    <th><span className="sr-only">إجراءات</span></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPayments.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <span className="font-semibold text-ink">{p.teacher?.name}</span>
                        <span className="block text-xs text-ink-500 tabular">{p.teacher?.phone}</span>
                      </td>
                      <td className="tabular">
                        <span className="font-semibold text-ink">{p.amount} ج.م</span>
                        <span className="block text-xs text-ink-500">{subscriptionPaymentText(p)}</span>
                      </td>
                      <td>{PAYMENT_METHODS[p.paymentMethod] || p.paymentMethod}</td>
                      <td className="tabular">
                        {p.transactionRef || '-'}
                        {p.adminNotes && <span className="block text-xs text-pen">{p.adminNotes}</span>}
                      </td>
                      <td className="text-ink-600 tabular whitespace-nowrap">{formatDate(p.createdAt)}</td>
                      <td><PaymentStatus status={p.status} /></td>
                      <td>
                        {(p.status === 'PENDING' || p.hasReceipt) && (
                          <button onClick={() => setReviewing(p)} className={`${p.status === 'PENDING' ? 'btn-primary' : 'btn-outline'} btn-sm`}>
                            {p.status === 'PENDING' ? 'راجع التحويل' : 'شوف الإيصال'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <AdminPilotMetrics />

      {settings && <AdminBillingSettings key={JSON.stringify(settings)} settings={settings} onSaved={refreshPlans} />}

      {/* مفتاح Gemini */}
      <section className="sheet sheet-pad" aria-labelledby="ai-title">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 id="ai-title" className="text-base font-bold text-ink">مفتاح الذكاء الاصطناعي</h2>
          <span className={aiStatus?.hasGemini ? 'chip-grade' : 'chip-warn'}>{aiStatus?.hasGemini ? 'Gemini شغال' : 'مفيش مفتاح'}</span>
        </div>
        <p className="mt-1 text-sm text-ink-600">
          من غيره قراءة الورق وتصحيح المقالي والشات مش هيشتغلوا.
          {aiStatus?.activeProvider && <> الشغال دلوقتي: <span dir="auto">{aiStatus.activeProvider}</span>.</>}
        </p>
        <form onSubmit={handleSaveAIKey} className="mt-4 max-w-xl">
          <label htmlFor="gemini-key" className="field-label">{aiStatus?.hasGemini ? 'غيّر مفتاح Gemini' : 'مفتاح Gemini'}</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="gemini-key"
              type="password"
              autoComplete="off"
              dir="ltr"
              placeholder="AIzaSy..."
              value={geminiKeyInput}
              onChange={(e) => setGeminiKeyInput(e.target.value)}
              className="field sm:flex-1"
            />
            <button type="submit" disabled={savingAi || !geminiKeyInput.trim()} className="btn-primary">
              {savingAi ? 'بنحفظ…' : 'احفظ المفتاح'}
            </button>
          </div>
        </form>
      </section>

      {newPassword && (
        <Modal onClose={() => setNewPassword(null)} label="كلمة المرور الجديدة" className="sm:max-w-sm space-y-5">
          <ModalHeader title="كلمة المرور الجديدة" description={`${newPassword.teacher.name}، ${newPassword.teacher.phone}`} onClose={() => setNewPassword(null)} />
          <p className="rounded-lg bg-paper py-4 text-center"><bdi dir="ltr" className="text-2xl font-bold text-ink tracking-[0.12em] tabular select-all">{newPassword.password}</bdi></p>
          <p className="text-sm text-ink-600">بتظهر مرة واحدة بس. ابعتها للمعلم وقوله يغيّرها من جوه حسابه.</p>
          <button type="button" onClick={() => setNewPassword(null)} className="btn-primary w-full">تمام</button>
        </Modal>
      )}

      {activating && (
        <ActivatePlanModal teacher={activating} paperPack={settings?.paperPack} onClose={() => setActivating(null)} onActivated={handleActivated} />
      )}
      {reviewing && (
        <ReceiptModal
          payment={reviewing}
          title={reviewing.teacher?.name}
          description={`${subscriptionPaymentText(reviewing)}، ${reviewing.teacher?.phone}`}
          load={adminAPI.getReceipt}
          approveLabel={reviewing.periodMonths === -1 ? 'وصل، ضيف الورق' : 'وصل، فعّل الباقة'}
          onApprove={reviewing.status === 'PENDING' ? () => reviewPayment('APPROVED') : undefined}
          onReject={reviewing.status === 'PENDING' ? (reason) => reviewPayment('REJECTED', reason) : undefined}
          onClose={() => setReviewing(null)}
        />
      )}
    </div>
  );
}

function PaymentStatus({ status }) {
  if (status === 'APPROVED') return <span className="chip-grade">اتفعّل</span>;
  if (status === 'REJECTED') return <span className="chip-pen">مرفوض</span>;
  return <span className="chip-warn">مستني مراجعة</span>;
}
