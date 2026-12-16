import React, { useState, useEffect } from 'react';
import { 
  Copy, X, Check, Users, Clock, Calendar, 
  Sparkles, CheckCircle2, AlertCircle, Loader2, ArrowLeft, Layers
} from 'lucide-react';
import { examsAPI, groupsAPI } from '../services/api';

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
        setStartsAt(new Date(exam.startsAt).toISOString().slice(0, 16));
      }
      if (exam.endsAt) {
        setEndsAt(new Date(exam.endsAt).toISOString().slice(0, 16));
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
      setError('يرجى تحديد عنوان لنسخة الامتحان');
      return;
    }

    if (selectedGroupIds.length === 0) {
      setError('يرجى اختيار مجموعة واحدة على الأقل لإسناد الامتحان لها');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const res = await examsAPI.duplicate(exam.id, {
        title: title.trim(),
        groupIds: selectedGroupIds,
        durationMins: parseInt(durationMins) || 30,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      });

      setResultData(res.data);
      if (onSuccess) {
        onSuccess(res.data.exam);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'فشل تكرار الامتحان، يرجى المحاولة لاحقاً');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 backdrop-blur-sm p-3 sm:p-4 font-cairo text-right selection:bg-grade selection:text-white">
      <div className="bg-white rounded-sheet p-5 sm:p-7 max-w-lg w-full space-y-4 shadow-lift border border-rule animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-rule">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-grade-50 text-grade flex items-center justify-center border border-grade-200">
              <Copy className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-ink">
                تكرار الامتحان وإسناده لمجموعات
              </h3>
              <p className="text-[12px] text-ink-500 font-bold">
                نسخ كامل الأسئلة ونموذج الإجابة مع توليد كود دخول جديد
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-ink-500 hover:text-ink-600 rounded-xl hover:bg-ink-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {resultData ? (
          /* شاشة نجاح النسخ */
          <div className="text-center py-4 space-y-4 animate-in fade-in">
            <div className="w-14 h-14 rounded-sheet bg-grade-100 text-grade flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h4 className="text-base font-black text-ink">تم تكرار الامتحان بنجاح! 🎉</h4>
              <p className="text-xs text-ink-500 font-bold mt-1">
                تم نسخ جميع الأسئلة وإسنادها للمجموعات المختارة بمواعيدها الجديدة.
              </p>
            </div>

            <div className="bg-grade-50/80 border border-grade-200 rounded-xl p-4 text-center space-y-1">
              <span className="text-xs font-bold text-ink-600 block">كود الدخول الجديد للامتحان:</span>
              <span className="font-mono font-black text-xl text-grade tracking-wider block">
                {resultData.code}
              </span>
            </div>

            <button
              onClick={onClose}
              className="w-full bg-ink text-white py-3 rounded-xl text-sm font-black hover:bg-ink-800 transition shadow-xs"
            >
              تم وإغلاق النافذة
            </button>
          </div>
        ) : (
          /* نموذج التكرار */
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {error && (
              <div className="bg-pen-100 border border-pen/30 text-pen p-3 rounded-xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* عنوان النسخة الجديدة */}
            <div>
              <label className="block text-xs font-black text-ink-700 mb-1">
                عنوان النسخة الجديدة من الامتحان *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: امتحان فيزياء - مجموعة الأحد (نسخة)"
                className="w-full border border-rule rounded-xl p-2.5 text-xs font-bold focus:border-grade focus:ring-2 focus:ring-grade/20 focus:outline-none"
                required
              />
            </div>

            {/* اختيار المجموعات المسند إليها */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-black text-ink-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-grade" />
                  <span>المجموعات المسند إليها الامتحان *</span>
                </label>
                {groups.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAllGroups}
                    className="text-xs font-black text-grade hover:underline"
                  >
                    {selectedGroupIds.length === groups.length ? 'إلغاء تحديد الكل' : 'تحديد كل المجموعات'}
                  </button>
                )}
              </div>

              {loadingGroups ? (
                <div className="p-4 bg-paper rounded-xl text-center text-xs text-ink-500">
                  جاري تحميل المجموعات...
                </div>
              ) : groups.length === 0 ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  لا توجد مجموعات مسجلة بعد. يرجى إنشاء مجموعة أولاً.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1 border border-rule rounded-xl bg-paper/50">
                  {groups.map((g) => {
                    const isSelected = selectedGroupIds.includes(g.id);
                    return (
                      <div
                        key={g.id}
                        onClick={() => handleToggleGroup(g.id)}
                        className={`p-2.5 rounded-xl border cursor-pointer text-xs transition flex items-center justify-between ${
                          isSelected
                            ? 'bg-grade-50 border-grade text-ink font-black shadow-2xs'
                            : 'bg-white border-rule hover:border-rule-strong text-ink-600 font-bold'
                        }`}
                      >
                        <span className="truncate">{g.name}</span>
                        <div className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-grade border-grade text-white' : 'border-rule-strong bg-white'
                        }`}>
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* مدة الامتحان والمواعيد */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div>
                <label className="block text-xs font-black text-ink-700 mb-1">
                  المدة (دقائق)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="5"
                    max="300"
                    value={durationMins}
                    onChange={(e) => setDurationMins(e.target.value)}
                    className="w-full border border-rule rounded-xl p-2 pl-7 text-xs font-bold focus:border-grade focus:outline-none"
                    required
                  />
                  <Clock className="w-3.5 h-3.5 text-ink-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-ink-700 mb-1">
                  موعد الفتح (اختياري)
                </label>
                <input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="w-full border border-rule rounded-xl p-2 text-[12px] font-bold focus:border-grade focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-ink-700 mb-1">
                  آخر موعد للتسليم (اختياري)
                </label>
                <input
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="w-full border border-rule rounded-xl p-2 text-[12px] font-bold focus:border-grade focus:outline-none"
                />
              </div>
            </div>

            {/* تفاصيل الأسئلة المنسوخة تلقائياً */}
            <div className="bg-paper border border-rule rounded-xl p-3 flex items-center justify-between text-xs text-ink-600">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-grade" />
                <span className="font-bold">سيتم نسخ:</span>
              </div>
              <span className="font-black text-ink">
                {exam._count?.questions || exam.questions?.length || 0} أسئلة بنماذج إجابتها كاملة
              </span>
            </div>

            {/* أزرار الإجراءات */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-bold text-ink-600 hover:bg-ink-100 rounded-xl flex-1 transition"
              >
                إلغاء
              </button>
              
              <button
                type="submit"
                disabled={submitting}
                className="bg-grade hover:bg-grade-600 text-white px-5 py-2.5 rounded-xl text-sm font-black flex-1 shadow-xs transition disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري النسخ...</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>تأكيد النسخ وتوليد الكود</span>
                  </>
                )}
              </button>
            </div>

          </form>
        )}

      </div>
    </div>
  );
}
