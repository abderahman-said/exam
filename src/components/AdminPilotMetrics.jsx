import React, { useEffect, useState } from 'react';
import { answersLabel } from '../utils/arabicCount';
import { adminAPI } from '../services/api';

const percent = (v) => (v === null ? '-' : `${(v * 100).toFixed(1)}%`);
const money = (v) => (v === null ? '-' : v.toLocaleString('en', { maximumFractionDigits: 2 }));
const ratio = (part, whole) => (whole > 0 ? percent(part / whole) : '-');

/** أرقام التجربة: دقة القراءة، تكلفة الـ AI، والتجديد */
export default function AdminPilotMetrics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    adminAPI.getPilotMetrics(days)
      .then((res) => { if (current) { setData(res.data); setError(''); } })
      .catch((err) => { if (current) setError(err.response?.data?.error || 'أرقام التجربة ماتحملتش. جرّب تاني.'); });
    return () => { current = false; };
  }, [days]);

  const t = data?.totals;
  const cards = data && [
    {
      label: 'دقة القراءة',
      value: percent(t.accuracy),
      hint: t.reviewedPapers === 0
        ? 'شغّل وضع التجربة علشان تتقاس'
        : `إجابات اتقرت صح في ${t.reviewedPapers} ورقة راجعها المعلمين${data.pilotMode ? '' : ' (المشكوك فيها بس)'}`,
    },
    {
      label: 'دقة ورق خط الإيد',
      value: data.paperCheck?.answers > 0 ? percent(1 - data.paperCheck.changed / data.paperCheck.answers) : '-',
      hint: data.paperCheck?.answers > 0
        ? `درجات المدرسين اعتمدوها من غير تعديل، من ${answersLabel(data.paperCheck.answers)}. عدّلوا ${data.paperCheck.missed} من غير تنبيه`
        : 'هتظهر أول ما مدرس يسجّل ورق من «ورق الفصل»',
    },
    {
      label: 'ورق اتقرا من غير شك',
      value: percent(t.clearRate),
      hint: `من ${t.papers} ورقة، منهم ${t.failed} مااتقروش${t.serviceErrors ? `، و${t.serviceErrors} عطل في الخدمة` : ''}`,
    },
    {
      label: 'تكلفة الـ AI للطالب',
      value: money(t.aiCostPerStudentEGP),
      unit: 'ج.م',
      hint: `الإجمالي ${money(t.aiCostEGP)} ج.م: تصحيح ورق ${money(t.scanCostEGP)}، شات وشرح ${money(t.chatCostEGP)}`,
    },
    {
      label: 'تكلفة إجابة المقالي',
      value: t.essays > 0 ? money(t.essayCostEGP / t.essays) : '-',
      unit: 'ج.م',
      hint: t.essays > 0 ? `${answersLabel(t.essays)} اتصحّحت بـ ${money(t.essayCostEGP)} ج.م. على أساسها ظبّط حد كل باقة` : 'هتظهر أول ما تتصحّح إجابات مقالي',
    },
    {
      label: 'نسبة التجديد',
      value: ratio(data.renewal.renewed, data.renewal.due),
      hint: `${data.renewal.renewed} جددوا من ${data.renewal.due} جه ميعادهم. اشترك من اللي جرّبوا مجاناً ${data.trial.subscribed} من ${data.trial.ended}`,
    },
  ];

  return (
    <section className="sheet p-4 sm:p-6 space-y-4" aria-labelledby="pilot-title">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 id="pilot-title" className="text-base font-bold text-ink">أرقام التجربة</h2>
          <p className="text-sm text-ink-600">التكلفة تقديرية من عدد التوكنز. التجديد محسوب من بداية المنصة.</p>
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="الفترة" className="field w-auto">
          <option value={7}>آخر 7 أيام</option>
          <option value={30}>آخر 30 يوم</option>
          <option value={90}>آخر 90 يوم</option>
        </select>
      </div>

      {error && <p role="alert" className="note note-pen">{error}</p>}
      {!data && !error && <div role="status" aria-label="جارٍ تحميل الأرقام" className="skeleton h-24" />}

      {data && (
        <>
          <dl className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
            {cards.map((c) => (
              <div key={c.label} className="">
                <dt className="text-xs text-ink-500">{c.label}</dt>
                <dd className="font-bold text-xl text-ink tabular">
                  {c.value} {c.unit && c.value !== '-' && <span className="text-sm font-semibold text-ink-500">{c.unit}</span>}
                </dd>
                <dd className="mt-1 text-xs text-ink-500">{c.hint}</dd>
              </div>
            ))}
          </dl>

          {data.teachers.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="table min-w-[560px]">
                <thead>
                  <tr>
                    {['المعلم', 'الطلاب', 'ورق', 'دقة القراءة', 'من غير شك', 'AI للطالب', 'اشتراكات'].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular">
                  {data.teachers.map((r) => (
                    <tr key={r.id}>
                      <td className="font-semibold text-ink">{r.name}</td>
                      <td>{r.students}</td>
                      <td>{r.papers}</td>
                      <td>{percent(r.accuracy)}</td>
                      <td>{percent(r.clearRate)}</td>
                      <td>{money(r.aiCostPerStudentEGP)} ج.م</td>
                      <td>{r.subscriptions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-ink-500">لسه مفيش ورق اتمسح في الفترة دي.</p>
          )}
        </>
      )}
    </section>
  );
}
