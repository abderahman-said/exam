import React, { useState, useEffect } from 'react';
import { questionsLabel } from '../utils/arabicCount';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import Modal, { ModalHeader } from './Modal';
import { examsAPI, groupsAPI } from '../services/api';
import { toDateTimeInput } from '../utils/examDates';
import { forgetRequest, requestIdFor } from '../utils/requestId';

export default function DuplicateExamModal({ exam, onClose, onSuccess }) {
  const [title, setTitle] = useState('');
  const [durationMins, setDurationMins] = useState(30);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  
  // Groups selection
  const [groups, setGroups] = useState([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  
  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resultData, setResultData] = useState(null);

  useEffect(() => {
    if (exam) {
      setTitle(`${exam.title} (نسخة جديدة)`);
      setDurationMins(exam.durationMins || 30);
      if (exam.startsAt) {
        setStartsAt(toDateTimeInput(exam.startsAt));
      }
      // موعد خلص مايتنسخش، وإلا النسخة هتبدأ مقفولة
      if (exam.endsAt && new Date(exam.endsAt) > new Date()) {
        setEndsAt(toDateTimeInput(exam.endsAt));
      }
      
      // Default selected groups from original exam
      if (exam.groups && exam.groups.length > 0) {
        setSelectedGroupIds(exam.groups.map(g => g.groupId || g.group?.id).filter(Boolean));
      }
    }
    loadTeacherGroups();
  }, [exam]);

  const loadTeacherGroups = async () => {
    try {
      setLoadingGroups(true);
      const res = await groupsAPI.getAll();
      setGroups(res.data.groups || []);
    } catch (err) {
      console.error('Failed to load groups for duplicate modal:', err);
    } finally {
      setLoadingGroups(false);
    }
  };

  const handleToggleGroup = (groupId) => {
    setSelectedGroupIds(prev => {
      if (prev.includes(groupId)) {
        return prev.filter(id => id !== groupId);
      } else {
        return [...prev, groupId];
      }
    });
  };

  const handleSelectAllGroups = () => {
    if (selectedGroupIds.length === groups.length) {
      setSelectedGroupIds([]);
    } else {
      setSelectedGroupIds(groups.map(g => g.id));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('اكتب اسم للنسخة الجديدة');
      return;
    }

    if (selectedGroupIds.length === 0) {
      setError('اختار مجموعة واحدة على الأقل');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const copy = {
        title: title.trim(),
        groupIds: selectedGroupIds,
        durationMins: parseInt(durationMins) || 30,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      };
      const copyId = `copy:${exam.id}`;
      const res = await examsAPI.duplicate(exam.id, { ...copy, requestId: requestIdFor(copyId, JSON.stringify(copy)) });
      forgetRequest(copyId);

      setResultData(res.data);
      if (onSuccess) {
        onSuccess(res.data.exam);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'مقدرناش نكرّر الامتحان. جرّب تاني.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal onClose={onClose} label="تكرار الامتحان" className="sm:max-w-xl">
      {resultData ? (
        <div className="space-y-5 text-center" role="status">
          <CheckCircle2 className="w-10 h-10 text-grade mx-auto" strokeWidth={1.75} />
          <div>
            <h2 className="text-lg font-bold text-ink">الامتحان اتكرر</h2>
            <p className="mt-1 text-sm text-ink-600">نفس الأسئلة، بكود جديد للمجموعات اللي اخترتها.</p>
          </div>
          <p className="rounded-lg bg-paper py-4">
            <span className="block text-xs text-ink-500">كود الدخول الجديد</span>
            <bdi dir="ltr" className="text-2xl font-bold text-ink tracking-[0.12em] tabular">{resultData.code}</bdi>
          </p>
          <button onClick={onClose} className="btn-primary w-full">تمام</button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <ModalHeader
            title="كرّر الامتحان"
            description={`${questionsLabel(exam._count?.questions || exam.questions?.length || 0)} بمفتاح الإجابة، وكود دخول جديد.`}
            onClose={onClose}
          />

          {error && (
            <p role="alert" className="note note-pen flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-1" />
              {error}
            </p>
          )}

          <div>
            <label htmlFor="dup-title" className="field-label">اسم النسخة الجديدة</label>
            <input id="dup-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: امتحان فيزياء، مجموعة الأحد" className="field" required />
          </div>

          <fieldset>
            <div className="flex items-center justify-between gap-3">
              <legend className="field-label float-right">المجموعات</legend>
              {groups.length > 1 && (
                <button type="button" onClick={handleSelectAllGroups} className="btn-ghost btn-sm -ml-2">
                  {selectedGroupIds.length === groups.length ? 'شيل الكل' : 'اختار الكل'}
                </button>
              )}
            </div>

            {loadingGroups ? (
              <div className="skeleton h-24 w-full" role="status" aria-label="جارٍ تحميل المجموعات" />
            ) : groups.length === 0 ? (
              <p className="note note-warn">لسه مفيش مجموعات. اعمل مجموعة الأول من صفحة المجموعات.</p>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded-lg border border-rule divide-y divide-rule">
                {groups.map((g) => (
                  <label key={g.id} className="flex items-center gap-3 min-h-11 px-3 text-sm text-ink cursor-pointer hover:bg-paper">
                    <input
                      type="checkbox"
                      checked={selectedGroupIds.includes(g.id)}
                      onChange={() => handleToggleGroup(g.id)}
                      className="w-4 h-4"
                    />
                    <span className="truncate">{g.name}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {/* خانة التاريخ عرضها ثابت من المتصفح، فالميعادين في صف لوحدهم */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <div className="sm:col-span-2 sm:max-w-32">
              <label htmlFor="dup-mins" className="field-label">المدة (دقيقة)</label>
              <input id="dup-mins" type="number" min="5" max="300" value={durationMins} onChange={(e) => setDurationMins(e.target.value)} className="field" required />
            </div>
            <div className="min-w-0">
              <label htmlFor="dup-start" className="field-label">يفتح (اختياري)</label>
              <input id="dup-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="field px-2" />
            </div>
            <div className="min-w-0">
              <label htmlFor="dup-end" className="field-label">يقفل (اختياري)</label>
              <input id="dup-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="field px-2" />
            </div>
          </div>
          {exam.showAnswers === 'AFTER_DEADLINE' && !endsAt && (
            <p className="note note-warn">من غير وقت قفل، الإجابات الصح بتظهر للطالب أول ما يسلّم.</p>
          )}

          <div className="flex gap-2">
            <button type="submit" disabled={submitting} className="btn-primary flex-1">
              {submitting ? 'بنكرّر الامتحان…' : 'كرّر الامتحان'}
            </button>
            <button type="button" onClick={onClose} className="btn-outline">إلغاء</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
