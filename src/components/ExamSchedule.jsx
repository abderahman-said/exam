import React, { useState } from 'react';
import { examsAPI } from '../services/api';
import { daysFromNow, endOfDayISO, formatDeadline, toDateTimeInput, toDayInput } from '../utils/examDates';
import { confirmAction, notify } from './Feedback';

/** موعد التسليم وظهور الإجابات للطلبة، من صفحة الامتحان عند المدرس */
export default function ExamSchedule({ exam, entered, visibility, onChange }) {
  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState('');
  const [start, setStart] = useState('');
  const [saving, setSaving] = useState(false);
  // كانت هتظهر لوحدها بعد الموعد والمدرس أظهرها بدري: لو رجع في كلامه ترجع زي ما كانت
  const [wasAutomatic, setWasAutomatic] = useState(false);
  const { startsAt, endsAt, showAnswers } = exam;
  const notOpenYet = Boolean(startsAt) && new Date(startsAt) > new Date();
  const closed = Boolean(endsAt) && new Date(endsAt) < new Date();
  // محدش دخل لسه: الفتح ينفع يتأجل أو يتقدّم
  const canDelay = !entered;
  const isManual = showAnswers === 'MANUAL' || showAnswers === 'MANUAL_SHOWN';

  const save = async (data, message) => {
    setSaving(true);
    try {
      const res = await examsAPI.updateSchedule(exam.id, data);
      onChange(res.data);
      setEditing(false);
      notify(message);
    } catch (err) {
      notify(err.response?.data?.error || 'التعديل مااتحفظش. جرّب تاني.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEditor = () => {
    setDay(toDayInput(endsAt && !closed ? endsAt : daysFromNow(1)));
    setStart(notOpenYet ? toDateTimeInput(startsAt) : '');
    setEditing(true);
  };

  const saveDay = async (e) => {
    e.preventDefault();
    if (visibility.visible && showAnswers === 'AFTER_DEADLINE' && exam.attempts?.length > 0) {
      const ok = await confirmAction({
        title: 'تغيّر الموعد؟',
        body: 'الإجابات الصح ظاهرة دلوقتي للي سلّموا. هتستخبى لحد الموعد الجديد، بس ممكن يكون فيه حد شافها.',
        confirmLabel: 'غيّر الموعد',
      });
      if (!ok) return;
    }
    const data = { endsAt: endOfDayISO(day) };
    if (canDelay) data.startsAt = start ? new Date(start).toISOString() : null;
    save(data, 'الموعد اتغيّر');
  };

  const showNow = async () => {
    const ok = await confirmAction({
      title: 'تظهر الإجابات للطلبة؟',
      body: closed
        ? 'كل اللي سلّموا هيشوفوا الإجابات الصح، هم وأولياء أمورهم.'
        : 'الامتحان لسه مفتوح. اللي سلّم هيشوف الإجابات الصح، وممكن يبعتها لحد لسه ماحلّش.',
      confirmLabel: 'اظهر الإجابات',
    });
    if (!ok) return;
    setWasAutomatic(showAnswers === 'AFTER_DEADLINE');
    save({ showAnswers: 'MANUAL_SHOWN' }, 'الإجابات بقت ظاهرة للطلبة');
  };

  const hideAgain = () => (wasAutomatic && !closed
    ? save({ showAnswers: 'AFTER_DEADLINE' }, 'الإجابات اتخفت، وهتظهر لوحدها بعد الموعد')
    : save({ showAnswers: 'MANUAL' }, 'الإجابات اتخفت عن الطلبة'));

  const answersText = () => {
    if (isManual) return visibility.visible ? 'ظاهرة للي سلّموا.' : 'مخفية لحد ما تظهرها.';
    if (!visibility.visible) return 'مخفية، وهتظهر لوحدها بعد الموعد.';
    if (showAnswers === 'AFTER_DEADLINE' && !endsAt) return 'بتظهر أول ما الطالب يسلّم، لأن الامتحان من غير موعد.';
    return showAnswers === 'INSTANT' ? 'بتظهر أول ما الطالب يسلّم.' : 'ظاهرة، لأن الموعد خلص.';
  };

  return (
    <section className="sheet grid sm:grid-cols-2" aria-label="الموعد والإجابات">
      <div className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">{notOpenYet || editing ? 'مواعيد الامتحان' : 'آخر موعد للتسليم'}</h2>
        {editing ? (
          <form onSubmit={saveDay} className="mt-2 space-y-2">
            {canDelay && (
              <>
                <label htmlFor="schedule-start" className="field-hint mt-0">يفتح للطلبة. سيبه فاضي لو عايزه مفتوح دلوقتي</label>
                <input id="schedule-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className="field px-2" />
              </>
            )}
            <label htmlFor="schedule-day" className="field-hint mt-0">الامتحان بيقفل 12 بالليل في آخر اليوم ده</label>
            <input id="schedule-day" type="date" min={toDayInput(new Date())} value={day} onChange={(e) => setDay(e.target.value)} className="field" required />
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving} className="btn-primary btn-sm">{saving ? 'بنحفظ…' : 'احفظ الموعد'}</button>
              <button type="button" onClick={() => setEditing(false)} className="btn-ghost btn-sm">إلغاء</button>
            </div>
          </form>
        ) : (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="text-sm text-ink-600">
              {notOpenYet && <span className="block font-semibold text-ink">هيفتح {formatDeadline(startsAt)}</span>}
              {!endsAt ? (notOpenYet ? 'من غير آخر موعد للتسليم.' : 'من غير موعد، الامتحان مفتوح.') : `${notOpenYet ? 'آخر موعد ' : ''}${formatDeadline(endsAt)}${closed ? '، وخلص' : ''}`}
            </p>
            <button type="button" onClick={openEditor} className="btn-outline btn-sm">{endsAt ? 'غيّر الموعد' : 'حدّد موعد'}</button>
          </div>
        )}
      </div>
      <div className="p-4 sm:p-5 border-t border-rule sm:border-t-0 sm:border-r">
        <h2 className="text-sm font-semibold text-ink">الإجابات الصح عند الطلبة</h2>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-sm text-ink-600">{answersText()}</p>
          {/* امتحان لسه مافتحش: محدش سلّم، فمفيش حد يشوفها */}
          {!visibility.visible && (isManual || !notOpenYet) && (
            <button type="button" disabled={saving} onClick={showNow} className="btn-primary btn-sm">اظهر الإجابات دلوقتي</button>
          )}
          {isManual && visibility.visible && (
            <button type="button" disabled={saving} onClick={hideAgain} className="btn-outline btn-sm">اخفيها تاني</button>
          )}
        </div>
      </div>
    </section>
  );
}
