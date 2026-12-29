import React, { useState, useEffect, useRef } from 'react';
import { groupsLabel, studentsLabel } from '../utils/arabicCount';
import {
  Camera, Check, Copy, FileSpreadsheet, KeyRound, MessageSquare, Pencil, Plus, QrCode, Search, Share2, Trash2, UserPlus, Users,
} from 'lucide-react';
import CredentialsModal from './CredentialsModal';
import EditStudentModal from './EditStudentModal';
import FileDrop from './FileDrop';
import { fileToJpeg } from '../utils/image';
import Modal, { ModalHeader } from './Modal';
import { confirmAction, notify } from './Feedback';
import { groupsAPI } from '../services/api';
import { whatsappPhone } from '../utils/whatsapp';
import { PageHeader } from './AppShell';

/** groups: قايمة المجموعات من لوحة المدرس، و null لو لسه بتتحمّل */
export default function GroupsManager({ kept, groups: loadedGroups, onGroupsChange, onOpenStudent }) {
  const [openId, setOpenId] = useState(null); // المجموعة المفتوحة، ومن غير اختيار: الأولى
  const [details, setDetails] = useState(kept.groupDetails || {}); // طلاب كل مجموعة اتفتحت، بالرقم
  const [failed, setFailed] = useState(false);
  const loading = !loadedGroups;
  const groups = loadedGroups || [];
  // بيانات المجموعة من القايمة بتظهر على طول، وطلابها أول ما يوصلوا
  const summary = groups.find((g) => g.id === openId) || groups[0] || null;
  const selectedGroup = summary && { ...summary, ...details[summary.id] };
  const studentsReady = Boolean(summary && details[summary.id]);
  const [credentials, setCredentials] = useState(null); // كلمات مرور جديدة، بتظهر مرة واحدة
  const [editingStudent, setEditingStudent] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [activeTab, setActiveTab] = useState('approved'); // 'approved' | 'pending'

  // Modal إنشاء مجموعة
  const [isAddGroupOpen, setIsAddGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupSubject, setNewGroupSubject] = useState('');

  // Modal رابط و QR كود المجموعة
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Modal إضافة واستيراد الطلاب
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [addMode, setAddMode] = useState('single'); // 'single' | 'excel' | 'batch' | 'ai_paper'
  
  const [saving, setSaving] = useState(false); // إضافة مجموعة أو طالب: ضغطة مرتين ماتضيفش مرتين

  // Single student fields
  const [studentName, setStudentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [studentPhone, setStudentPhone] = useState('');

  // Excel file import
  const [excelFile, setExcelFile] = useState(null);
  const [excelLoading, setExcelLoading] = useState(false);
  const excelInputRef = useRef(null);

  // Batch paste fields
  const [batchText, setBatchText] = useState('');
  const [batchLoading, setBatchLoading] = useState(false);

  // AI Paper Scanner
  const [paperImage, setPaperImage] = useState(null);
    const [aiScanning, setAiScanning] = useState(false);
  const [scannedStudents, setScannedStudents] = useState([]);
  const [savingScanned, setSavingScanned] = useState(false);
  const paperInputRef = useRef(null);

  // Approval actions loading
  const [approvingId, setApprovingId] = useState(null);
  const [approvingAll, setApprovingAll] = useState(false);

  useEffect(() => {
    reload();
  }, []);

  const showDetails = (group) => {
    kept.groupDetails = { ...kept.groupDetails, [group.id]: group };
    setDetails(kept.groupDetails);
    // لو فيه طلبات معلقة والطلاب المعتمدين فارغين، افتح تبويب المعلق تلقائياً
    if (group.students.length === 0 && group.pendingStudents.length > 0) setActiveTab('pending');
  };

  /** القايمة وطلاب المجموعة المفتوحة مع بعض، بعد أي تعديل */
  const reload = async (id = summary?.id) => {
    setFailed(false);
    try {
      const { data } = await groupsAPI.getAllWith(id);
      if (data.group) showDetails(data.group);
      onGroupsChange(data.groups);
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  };

  const openGroup = async (id) => {
    setOpenId(id);
    setFailed(false);
    try {
      showDetails((await groupsAPI.getById(id)).data.group);
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim() || saving) return;
    setSaving(true);
    try {
      const res = await groupsAPI.create({ 
        name: newGroupName.trim(), 
        subject: newGroupSubject.trim() || undefined 
      });
      setNewGroupName('');
      setNewGroupSubject('');
      setIsAddGroupOpen(false);
      await reload(res.data.group.id);
      setOpenId(res.data.group.id);
    } catch (err) {
      notify(err.response?.data?.error || 'فشل إنشاء المجموعة', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGroup = async (groupId, groupName) => {
    const ok = await confirmAction({
      title: `تحذف مجموعة ${groupName}؟`,
      body: 'كل بيانات الطلاب المسجلين فيها هتتحذف، وامتحاناتها المفتوحة هتتقفل، ومش هينفع ترجعها.',
      confirmLabel: 'احذف المجموعة',
      danger: true,
    });
    if (!ok) return;
    try {
      await groupsAPI.delete(groupId);
      await reload(null);
    } catch (err) {
      notify(err.response?.data?.error || 'فشل حذف المجموعة', 'error');
    }
  };

  const showCredentials = (list) => { if (list?.length > 0) setCredentials(list); };

  // اللي لسه على كلمة المرور الافتراضية القديمة: كل واحد ياخد كلمة خاصة بيه
  const handleReplaceDefaults = async () => {
    if (!(await confirmAction({
      title: 'تعمل كلمات مرور لكل اللي لسه على 123456؟',
      body: 'كل طالب هياخد كلمة خاصة بيه، و123456 مش هتنفع معاه تاني. اللي غيّر كلمته قبل كده مش هيتأثر.',
      confirmLabel: 'اعمل كلمات مرور',
    }))) return;
    setResetting(true);
    try {
      const { data } = await groupsAPI.resetPasswords(selectedGroup.id);
      if (data.credentials.length > 0) setCredentials(data.credentials);
      else notify('كل طلاب المجموعة عندهم كلمات مرور خاصة بيهم');
    } catch (err) {
      notify(err.response?.data?.error || 'كلمات المرور مااتغيّرتش. جرّب تاني.', 'error');
    } finally {
      setResetting(false);
    }
  };

  // 1. إضافة طالب مفرد
  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!studentName.trim() || !parentPhone.trim() || !selectedGroup || saving) return;
    setSaving(true);
    try {
      const { data } = await groupsAPI.addStudent(selectedGroup.id, {
        name: studentName.trim(),
        parentPhone: parentPhone.trim(),
        studentPhone: studentPhone.trim() || undefined
      });
      setStudentName('');
      setParentPhone('');
      setStudentPhone('');
      setIsAddStudentOpen(false);
      showCredentials(data.credentials);
      await reload();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل إضافة الطالب', 'error');
    } finally {
      setSaving(false);
    }
  };

  // 2. استيراد ملف إكسل
  const handleExcelImport = async (e) => {
    e.preventDefault();
    if (!excelFile || !selectedGroup) {
      notify('اختار ملف Excel الأول', 'error');
      return;
    }

    try {
      setExcelLoading(true);
      const formData = new FormData();
      formData.append('file', excelFile);
      const res = await groupsAPI.importExcel(selectedGroup.id, formData);
      notify(res.data.message || 'الطلاب اتضافوا');
      setExcelFile(null);
      setIsAddStudentOpen(false);
      showCredentials(res.data.credentials);
      await reload();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل استيراد ملف الإكسل', 'error');
    } finally {
      setExcelLoading(false);
    }
  };

  // 3. لصق سريع
  const handleBatchAdd = async (e) => {
    e.preventDefault();
    if (!batchText.trim() || !selectedGroup) return;

    const lines = batchText.split('\n');
    const students = [];

    for (let line of lines) {
      const parts = line.split(/[,،\t]+/).map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        students.push({
          name: parts[0],
          parentPhone: parts[1],
          studentPhone: parts[2] || ''
        });
      }
    }

    if (students.length === 0) {
      notify('مالقيناش طلاب. اكتب في كل سطر: اسم الطالب، رقم ولي الأمر', 'error');
      return;
    }

    try {
      setBatchLoading(true);
      const { data } = await groupsAPI.addStudentsBatch(selectedGroup.id, students);
      notify(data.message);
      setBatchText('');
      setIsAddStudentOpen(false);
      showCredentials(data.credentials);
      await reload();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل استيراد دفعة الطلاب', 'error');
    } finally {
      setBatchLoading(false);
    }
  };

  // 4. تصوير كشف ورقي واستخراج البيانات بالذكاء الاصطناعي
  const handleAiScanPaper = async (file) => {
    if (!file || !selectedGroup) return;
    const image = await fileToJpeg(file, { maxSide: 2400, maxBytes: 2 * 1024 * 1024 }).catch(() => null);
    if (!image) {
      notify('مقدرناش نفتح الصورة. جرّب صورة JPG أو PNG.', 'error');
      return;
    }
    setPaperImage(file);

    try {
      setAiScanning(true);
      setScannedStudents([]);
      const formData = new FormData();
      formData.append('paperImage', image);
      const res = await groupsAPI.aiExtractStudents(selectedGroup.id, formData);
      
      if (res.data.students && res.data.students.length > 0) {
        setScannedStudents(res.data.students);
      } else {
        notify('مقدرناش نقرا أسماء أو أرقام من الصورة. صوّرها تاني في إضاءة أحسن.', 'error');
      }
    } catch (err) {
      notify(err.response?.data?.error || 'فشل فحص الكشف بواسطة الذكاء الاصطناعي', 'error');
    } finally {
      setAiScanning(false);
    }
  };

  const handleUpdateScannedStudent = (index, field, value) => {
    setScannedStudents(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveScannedStudent = (index) => {
    setScannedStudents(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveScannedStudents = async () => {
    if (scannedStudents.length === 0 || !selectedGroup) return;
    try {
      setSavingScanned(true);
      const { data } = await groupsAPI.addStudentsBatch(selectedGroup.id, scannedStudents);
      showCredentials(data.credentials);
      notify(data.message);
      setScannedStudents([]);
      setPaperImage(null);
      setIsAddStudentOpen(false);
      await reload();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل حفظ الطلاب المستخرجين', 'error');
    } finally {
      setSavingScanned(false);
    }
  };

  // إجراءات اعتماد وقبول الطلاب المعلقين (Pending Approvals)
  const handleApproveStudent = async (studentId, studentName, confirmed = false) => {
    try {
      setApprovingId(studentId);
      await groupsAPI.approveStudent(selectedGroup.id, studentId, confirmed);
      await reload();
    } catch (err) {
      const { needsConfirmation, related, alreadyIn, error } = err.response?.data || {};
      if (needsConfirmation && !confirmed) {
        if (await confirmAction(sharedPhoneQuestion(studentName, related))) await handleApproveStudent(studentId, studentName, true);
        return;
      }
      if (alreadyIn) {
        const remove = await confirmAction({ title: `${studentName} متضاف في المجموعة دي`, body: error, confirmLabel: 'ارفض الطلب', danger: true });
        if (remove) await removeRequest(studentId);
        return;
      }
      notify(err.response?.data?.error || 'فشل قبول الطالب', 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveAllPending = async () => {
    const ok = await confirmAction({ title: `تقبل ${studentsLabel(pendingList.length)} مرة واحدة؟`, confirmLabel: 'اقبل الكل' });
    if (!ok) return;
    try {
      setApprovingAll(true);
      const res = await groupsAPI.approveAllPending(selectedGroup.id);
      notify(res.data.message || 'كل الطلاب اتقبلوا');
      await reload();
      if (!res.data.left) setActiveTab('approved'); // اللي محتاجين مراجعة بيفضلوا قدامه
    } catch (err) {
      notify(err.response?.data?.error || 'فشل اعتماد الطلاب', 'error');
    } finally {
      setApprovingAll(false);
    }
  };

  const handleRejectStudent = async (studentId) => {
    const ok = await confirmAction({ title: 'ترفض الطلب ده؟', body: 'الطلب هيتحذف، والطالب يقدر يسجل تاني من الرابط.', confirmLabel: 'ارفض الطلب', danger: true });
    if (ok) await removeRequest(studentId);
  };

  const removeRequest = async (studentId) => {
    try {
      await groupsAPI.rejectStudent(selectedGroup.id, studentId);
      await reload();
    } catch (err) {
      notify(err.response?.data?.error || 'فشل رفض الطلب', 'error');
    }
  };

  // إجمالي الطلاب في كل المجموعات
  const totalStudentsCount = groups.reduce((acc, g) => acc + (g._count?.students || 0), 0);

  // تصفية طلاب المجموعة المحددة بالبحث
  const approvedList = selectedGroup?.students || [];
  const pendingList = selectedGroup?.pendingStudents || [];

  const filteredApproved = approvedList.filter((st) => 
    st.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
    (st.parentPhone && st.parentPhone.includes(studentSearch)) ||
    (st.studentPhone && st.studentPhone.includes(studentSearch))
  );

  const filteredPending = pendingList.filter((st) => 
    st.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
    (st.parentPhone && st.parentPhone.includes(studentSearch)) ||
    (st.studentPhone && st.studentPhone.includes(studentSearch))
  );

  const joinGroupUrl = selectedGroup ? `${window.location.origin}/join/group/${selectedGroup.id}` : '';
  const qrImageUrl = selectedGroup ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(joinGroupUrl)}&color=03243F` : '';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(joinGroupUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareGroupWhatsApp = () => {
    if (!selectedGroup) return;
    const msg = `📢 *رابط التسجيل والانضمام لمجموعة: ${selectedGroup.name}* (${selectedGroup.subject || 'عام'})%0A` +
      `أعزائي الطلاب، يرجى الدخول على الرابط التالي وتسجيل أسمائكم ورقم ولي الأمر للبدء في حل الامتحانات واستلام الدرجات:%0A` +
      `${joinGroupUrl}%0A%0Aبالتوفيق للجميع! 🎯`;
    window.open(`https://wa.me/?text=${msg}`, '_blank');
  };

  const list = activeTab === 'approved' ? filteredApproved : filteredPending;
  const closeAdd = () => setIsAddStudentOpen(false);

  return (
    <div className="text-right">
      <PageHeader
        title="المجموعات والطلاب"
        description={loading ? (failed ? null : 'مجموعاتك بتتحمّل…') : groups.length ? `عندك ${groupsLabel(groups.length)} فيها ${studentsLabel(totalStudentsCount)}.` : 'اعمل مجموعة، وضيف طلابها أو ابعتلهم رابط يسجلوا نفسهم.'}
        actions={
          <button onClick={() => setIsAddGroupOpen(true)} className="btn-primary">
            <Plus className="w-4 h-4" />
            مجموعة جديدة
          </button>
        }
      />

      {loading && failed ? (
        <div className="sheet px-6 py-14 text-center">
          <h2 className="text-base font-bold text-ink">مجموعاتك ماظهرتش</h2>
          <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
          <button onClick={() => reload()} className="btn-primary mt-5">حاول تاني</button>
        </div>
      ) : loading ? (
        <GroupsSkeleton />
      ) : groups.length === 0 ? (
        <div className="sheet px-6 py-14 text-center">
          <Users className="w-8 h-8 mx-auto text-ink-400" strokeWidth={1.5} />
          <h2 className="mt-3 text-base font-bold text-ink">لسه مفيش مجموعات</h2>
          <p className="mt-1 text-sm text-ink-600">ابدأ بمجموعة واحدة، زي «السبت 5 مساءً».</p>
          <button onClick={() => setIsAddGroupOpen(true)} className="btn-primary mt-5">
            <Plus className="w-4 h-4" />
            أنشئ أول مجموعة
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-[240px_minmax(0,1fr)] gap-4 md:gap-6 items-start">

          {/* المجموعات: صف بيتسحب على الموبايل، وقايمة على الشاشة الكبيرة */}
          <nav aria-label="المجموعات" className="-mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 overflow-x-auto scrollbar-none">
            <ul className="flex md:flex-col gap-2 md:gap-1">
              {groups.map((g) => {
                const isSelected = selectedGroup?.id === g.id;
                return (
                  <li key={g.id} className="shrink-0">
                    <button
                      onClick={() => openGroup(g.id)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`w-full min-h-11 max-w-[220px] md:max-w-none text-right rounded-lg px-3.5 py-2 border transition-colors ${
                        isSelected ? 'bg-white border-ink' : 'bg-white md:bg-transparent border-rule md:border-transparent hover:bg-white'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-ink truncate">{g.name}</span>
                      <span className="block text-xs text-ink-500 tabular truncate">{g.subject || 'عام'}، {studentsLabel(g._count?.students || 0)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {selectedGroup && (
            <section className="sheet min-w-0" aria-labelledby="group-title">
              <div className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 id="group-title" className="text-lg font-bold text-ink">{selectedGroup.name}</h2>
                  <p className="text-sm text-ink-600">{selectedGroup.subject || 'من غير مادة'}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap xl:flex-nowrap">
                  <button onClick={() => setIsAddStudentOpen(true)} className="btn-primary flex-1 sm:flex-none">
                    <UserPlus className="w-4 h-4" />
                    أضف طلاب
                  </button>
                  <button onClick={() => setIsQrModalOpen(true)} className="btn-outline flex-1 sm:flex-none">
                    <QrCode className="w-4 h-4" />
                    رابط الانضمام
                  </button>
                  {approvedList.length > 0 && (
                    <button onClick={handleReplaceDefaults} disabled={resetting} className="btn-outline flex-1 sm:flex-none">
                      <KeyRound className="w-4 h-4" />
                      كلمات المرور
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteGroup(selectedGroup.id, selectedGroup.name)}
                    className="btn-icon hover:text-pen hover:bg-pen-100"
                    aria-label={`احذف مجموعة ${selectedGroup.name}`}
                    title="احذف المجموعة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="px-4 sm:px-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div role="tablist" aria-label="حالة الطلاب" className="segmented">
                  <button role="tab" aria-selected={activeTab === 'approved'} onClick={() => setActiveTab('approved')} className="grow">
                    الطلاب {studentsReady && <span className="tabular font-normal text-ink-500">{approvedList.length}</span>}
                  </button>
                  <button role="tab" aria-selected={activeTab === 'pending'} onClick={() => setActiveTab('pending')} className="grow">
                    طلبات الانضمام
                    {studentsReady && <span className={`tabular ${pendingList.length ? 'chip-warn h-5 px-1.5' : 'font-normal text-ink-500'}`}>{pendingList.length}</span>}
                  </button>
                </div>
                <div className="relative sm:w-64">
                  <label htmlFor="student-search" className="sr-only">ابحث في الطلاب</label>
                  <Search className="w-4 h-4 text-ink-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="student-search"
                    type="search"
                    placeholder="ابحث بالاسم أو الموبايل"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="field pr-10"
                  />
                </div>
              </div>

              {activeTab === 'pending' && pendingList.length > 1 && (
                <div className="px-4 sm:px-5 py-3 border-t border-rule flex items-center justify-between gap-3">
                  <p className="text-sm text-ink-600">{studentsLabel(pendingList.length)} سجلوا من الرابط ومستنيين موافقتك.</p>
                  <button onClick={handleApproveAllPending} disabled={approvingAll} className="btn-primary btn-sm">
                    {approvingAll ? 'بنقبلهم…' : 'اقبل الكل'}
                  </button>
                </div>
              )}

              {!studentsReady && failed ? (
                <div className="border-t border-rule px-6 py-12 text-center">
                  <h3 className="text-base font-bold text-ink">الطلاب ماظهروش</h3>
                  <p className="mt-1 text-sm text-ink-600">راجع اتصال الإنترنت وجرّب تاني.</p>
                  <button onClick={() => openGroup(selectedGroup.id)} className="btn-primary mt-5">حاول تاني</button>
                </div>
              ) : !studentsReady ? (
                <StudentRowsSkeleton count={summary._count?.students} />
              ) : list.length === 0 ? (
                <div className="border-t border-rule px-6 py-12 text-center">
                  {studentSearch ? (
                    <>
                      <h3 className="text-base font-bold text-ink">مفيش طالب بالاسم أو الرقم ده</h3>
                      <button onClick={() => setStudentSearch('')} className="btn-outline mt-4">امسح البحث</button>
                    </>
                  ) : activeTab === 'approved' ? (
                    <>
                      <h3 className="text-base font-bold text-ink">المجموعة لسه فاضية</h3>
                      <p className="mt-1 text-sm text-ink-600">ضيف الطلاب بنفسك، أو ابعتلهم الرابط يسجلوا نفسهم.</p>
                      <div className="mt-5 flex justify-center gap-2">
                        <button onClick={() => setIsAddStudentOpen(true)} className="btn-primary">أضف طلاب</button>
                        <button onClick={() => setIsQrModalOpen(true)} className="btn-outline">رابط الانضمام</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <h3 className="text-base font-bold text-ink">مفيش طلبات انضمام</h3>
                      <p className="mt-1 text-sm text-ink-600">أي طالب يسجل من رابط المجموعة هيظهر هنا علشان توافق عليه.</p>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <ul className="md:hidden border-t border-rule divide-y divide-rule">
                    {list.map((st) => (
                      <li key={st.id} className="px-4 py-3 flex flex-wrap items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <StudentName st={st} pending={activeTab === 'pending'} onOpen={onOpenStudent} />
                          <p className="text-xs text-ink-500 tabular">{st.parentPhone}</p>
                        </div>
                        <StudentActions st={st} pending={activeTab === 'pending'} busy={approvingId === st.id} onApprove={handleApproveStudent} onReject={handleRejectStudent} onEdit={setEditingStudent} />
                      </li>
                    ))}
                  </ul>
                  <div className="hidden md:block overflow-x-auto border-t border-rule">
                    <table className="table">
                      <thead>
                        <tr>
                          <th className="w-12">#</th>
                          <th>الطالب</th>
                          <th>ولي الأمر</th>
                          <th>موبايل الطالب</th>
                          <th><span className="sr-only">إجراءات</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((st, i) => (
                          <tr key={st.id}>
                            <td className="text-ink-500 tabular">{i + 1}</td>
                            <td><StudentName st={st} pending={activeTab === 'pending'} onOpen={onOpenStudent} /></td>
                            <td className="tabular text-ink-700">{st.parentPhone}</td>
                            <td className="tabular text-ink-500">{st.studentPhone || '-'}</td>
                            <td>
                              <div className="flex justify-end">
                                <StudentActions st={st} pending={activeTab === 'pending'} busy={approvingId === st.id} onApprove={handleApproveStudent} onReject={handleRejectStudent} onEdit={setEditingStudent} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      )}

      {/* ===== مجموعة جديدة ===== */}
      {isAddGroupOpen && (
        <Modal onClose={() => setIsAddGroupOpen(false)} label="مجموعة جديدة" className="sm:max-w-sm">
          <form onSubmit={handleCreateGroup} className="space-y-5">
            <ModalHeader title="مجموعة جديدة" onClose={() => setIsAddGroupOpen(false)} />
            <div>
              <label htmlFor="group-name" className="field-label">اسم المجموعة</label>
              <input id="group-name" type="text" placeholder="مثال: السبت 5 مساءً، 3 ثانوي" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} className="field" required autoFocus />
            </div>
            <div>
              <label htmlFor="group-subject" className="field-label">المادة (اختياري)</label>
              <input id="group-subject" type="text" placeholder="مثال: الفيزياء" value={newGroupSubject} onChange={(e) => setNewGroupSubject(e.target.value)} className="field" />
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'بننشئها…' : 'أنشئ المجموعة'}</button>
              <button type="button" onClick={() => setIsAddGroupOpen(false)} className="btn-outline">إلغاء</button>
            </div>
          </form>
        </Modal>
      )}

      {/* ===== رابط و QR الانضمام ===== */}
      {isQrModalOpen && selectedGroup && (
        <Modal onClose={() => setIsQrModalOpen(false)} label="رابط الانضمام" className="sm:max-w-sm space-y-5">
          <ModalHeader
            title="رابط الانضمام"
            description={`الطالب يفتح الرابط أو يصوّر الكود، يكتب اسمه، وانت توافق عليه في مجموعة ${selectedGroup.name}.`}
            onClose={() => setIsQrModalOpen(false)}
          />
          <img src={qrImageUrl} alt={`كود QR لمجموعة ${selectedGroup.name}`} width="192" height="192" className="w-48 h-48 mx-auto" />
          <div className="flex items-center gap-2 rounded-lg border border-rule pr-3 pl-1 h-11">
            <span className="flex-1 min-w-0 text-xs text-ink-600 truncate" dir="ltr">{joinGroupUrl}</span>
            <button onClick={handleCopyLink} className="btn-ghost btn-sm">
              {copiedLink ? <Check className="w-4 h-4 text-grade" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'اتنسخ' : 'انسخ'}
            </button>
          </div>
          <button onClick={handleShareGroupWhatsApp} className="btn-primary w-full">
            <Share2 className="w-4 h-4" />
            ابعت الرابط على واتساب
          </button>
        </Modal>
      )}

      {editingStudent && selectedGroup && (
        <EditStudentModal
          student={editingStudent}
          group={selectedGroup}
          groups={groups}
          onClose={() => setEditingStudent(null)}
          onChanged={() => reload()}
          onCredentials={setCredentials}
        />
      )}
      {credentials && <CredentialsModal credentials={credentials} onClose={() => setCredentials(null)} />}

      {/* ===== إضافة الطلاب ===== */}
      {isAddStudentOpen && (
        <Modal onClose={closeAdd} label="إضافة طلاب" className="sm:max-w-lg space-y-5">
          <ModalHeader title="أضف طلاب" description={selectedGroup?.name} onClose={closeAdd} />

          <div className="segmented w-full overflow-x-auto scrollbar-none" role="tablist" aria-label="طريقة الإضافة">
            {[['single', 'طالب واحد'], ['excel', 'ملف Excel'], ['batch', 'لصق قايمة'], ['ai_paper', 'تصوير كشف']].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={addMode === id} onClick={() => setAddMode(id)} className="flex-1 whitespace-nowrap px-2">
                {label}
              </button>
            ))}
          </div>

          {addMode === 'single' && (
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div>
                <label htmlFor="st-name" className="field-label">اسم الطالب</label>
                <input id="st-name" type="text" placeholder="حسام أحمد حسن" value={studentName} onChange={(e) => setStudentName(e.target.value)} className="field" required />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="st-parent" className="field-label">واتساب ولي الأمر</label>
                  <input id="st-parent" type="tel" placeholder="010XXXXXXXX" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} className="field text-left tabular" dir="ltr" required />
                </div>
                <div>
                  <label htmlFor="st-phone" className="field-label">موبايل الطالب (اختياري)</label>
                  <input id="st-phone" type="tel" placeholder="01XXXXXXXXX" value={studentPhone} onChange={(e) => setStudentPhone(e.target.value)} className="field text-left tabular" dir="ltr" />
                </div>
              </div>
              <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? 'بنضيفه…' : 'ضيف الطالب'}</button>
            </form>
          )}

          {addMode === 'excel' && (
            <form onSubmit={handleExcelImport} className="space-y-4">
              <p className="text-sm text-ink-600">الملف محتاج عمود لاسم الطالب وعمود لرقم ولي الأمر. بنتعرف عليهم لوحدنا، عربي أو إنجليزي.</p>
              <FileDrop
                icon={FileSpreadsheet}
                inputRef={excelInputRef}
                accept=".xlsx,.csv"
                title={excelFile ? excelFile.name : 'اختار ملف Excel من جهازك'}
                hint="xlsx أو csv"
                onFile={setExcelFile}
              />
              <button type="submit" disabled={!excelFile || excelLoading} className="btn-primary w-full">
                {excelLoading ? 'بنضيف الطلاب…' : 'ضيف طلاب الملف'}
              </button>
            </form>
          )}

          {addMode === 'batch' && (
            <form onSubmit={handleBatchAdd} className="space-y-4">
              <div>
                <label htmlFor="st-batch" className="field-label">كل طالب في سطر: الاسم، رقم ولي الأمر، رقم الطالب</label>
                <textarea
                  id="st-batch"
                  rows={6}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder={`حسام أحمد، 01011112222، 01022223333
محمد محمود، 01133334444`}
                  className="field tabular"
                  required
                />
              </div>
              <button type="submit" disabled={batchLoading} className="btn-primary w-full">
                {batchLoading ? 'بنضيف الطلاب…' : 'ضيف القايمة'}
              </button>
            </form>
          )}

          {addMode === 'ai_paper' && (
            <div className="space-y-4">
              <p className="text-sm text-ink-600">صوّر كشف الأسماء الورقي، مطبوع أو بخط الإيد، وراجع الأسماء قبل ما تتضاف.</p>
              <FileDrop
                icon={Camera}
                inputRef={paperInputRef}
                accept="image/*"
                title={paperImage ? paperImage.name : 'صوّر الكشف أو اختار صورته'}
                hint="JPG أو PNG"
                onFile={handleAiScanPaper}
              />

              {aiScanning && (
                <p role="status" className="note flex items-center gap-3">
                  <span className="spinner" aria-hidden="true" />
                  بنقرا الأسماء والأرقام…
                </p>
              )}

              {scannedStudents.length > 0 && (
                <>
                  <p className="text-sm font-semibold text-ink">لقينا {studentsLabel(scannedStudents.length)}. راجعهم وصلّح أي غلطة.</p>
                  <ul className="max-h-64 overflow-y-auto space-y-2 -mx-1 px-1 py-1">
                    {scannedStudents.map((st, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={st.name}
                          onChange={(e) => handleUpdateScannedStudent(idx, 'name', e.target.value)}
                          aria-label={`اسم الطالب ${idx + 1}`}
                          className="field flex-1 min-w-0"
                        />
                        <input
                          type="tel"
                          value={st.parentPhone}
                          onChange={(e) => handleUpdateScannedStudent(idx, 'parentPhone', e.target.value)}
                          aria-label={`رقم ولي الأمر ${idx + 1}`}
                          className="field w-36 px-2 tabular text-left"
                          dir="ltr"
                        />
                        <button type="button" onClick={() => handleRemoveScannedStudent(idx)} className="btn-icon hover:text-pen" aria-label={`شيل ${st.name}`} title="شيل الطالب ده">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={handleSaveScannedStudents} disabled={savingScanned} className="btn-primary w-full">
                    {savingScanned ? 'بنضيف الطلاب…' : `ضيف ${studentsLabel(scannedStudents.length)}`}
                  </button>
                </>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

/** اللي لسه مستني الموافقة مالوش ملف */
function StudentName({ st, pending, onOpen }) {
  if (pending) return <span className="text-sm font-semibold text-ink">{st.name}</span>;
  return (
    <button type="button" onClick={() => onOpen(st.id)} title="افتح ملف الطالب" className="min-h-9 text-right text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:text-brand-700 hover:decoration-brand">
      {st.name}
    </button>
  );
}

/** رقم الطلب متسجل لطالب تاني: المعلم يعرف هيشوف إيه قبل ما يقبله */
function sharedPhoneQuestion(name, related) {
  const names = (list) => [...new Set(list.map((r) => r.name))].join(' و');
  const alike = related.filter((r) => r.same);
  return {
    title: `رقم ${name} متسجل لطالب تاني عندك`,
    body: [
      related.map((r) => `${r.name} (${r.groupName})`).join('\n'),
      `لو قبلته هيشوف مصاريف ${names(related)}${alike.length > 0 ? `، ونتايج ${names(alike)} لأن الاسم زيه` : ''}.`,
      alike.some((r) => r.sameGroup) && 'ولو هو نفس الطالب ومتضاف خلاص في المجموعة دي، ارفض الطلب.',
      'اقبله لو تعرف إنه هو أو أخوه. لو مش متأكد، كلّم ولي الأمر الأول.',
    ].filter(Boolean).join('\n\n'),
    confirmLabel: 'اقبله',
  };
}

function StudentActions({ st, pending, busy, onApprove, onReject, onEdit }) {
  if (pending) {
    return (
      <div className="flex gap-2">
        <button onClick={() => onApprove(st.id, st.name)} disabled={busy} className="btn-primary btn-sm">{busy ? 'لحظة…' : 'اقبل'}</button>
        <button onClick={() => onReject(st.id)} className="btn-outline btn-sm">ارفض</button>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => onEdit(st)} className="btn-outline btn-sm" aria-label={`عدّل بيانات ${st.name}`}>
        <Pencil className="w-4 h-4" />
        عدّل
      </button>
      <a
        href={`https://wa.me/${whatsappPhone(st.parentPhone) || ''}`}
        target="_blank"
        rel="noreferrer"
        className="btn-outline btn-sm"
        aria-label={`راسل ولي أمر ${st.name} على واتساب`}
      >
        <MessageSquare className="w-4 h-4 text-grade" />
        واتساب
      </a>
    </div>
  );
}

/* نفس مقاس صف الطالب، فالصفحة مابتتحركش لما الأسماء توصل */
function StudentRowsSkeleton({ count = 5 }) {
  return (
    <ul role="status" aria-label="الطلاب بيتحمّلوا" className="border-t border-rule divide-y divide-rule">
      {Array.from({ length: Math.min(Math.max(count, 3), 8) }, (_, i) => (
        <li key={i} className="px-4 sm:px-5 h-[68px] md:h-14 flex items-center gap-4" aria-hidden="true">
          <div className="flex-1 space-y-2">
            <div className={`skeleton h-4 ${i % 2 ? 'w-2/5' : 'w-1/2'} max-w-52`} />
            <div className="skeleton h-3 w-24 md:hidden" />
          </div>
          <div className="skeleton hidden md:block h-4 w-28" />
          <div className="skeleton h-8 w-8" />
        </li>
      ))}
    </ul>
  );
}

function GroupsSkeleton() {
  return (
    <div role="status" aria-label="المجموعات بتتحمّل" className="grid md:grid-cols-[240px_minmax(0,1fr)] gap-4 md:gap-6 items-start">
      <div className="flex md:flex-col gap-2 overflow-hidden">
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-14 w-36 md:w-full shrink-0" />)}
      </div>
      <div className="sheet">
        <div className="p-4 sm:p-5 space-y-2.5">
          <div className="skeleton h-5 w-40" />
          <div className="skeleton h-4 w-24" />
        </div>
        <StudentRowsSkeleton />
      </div>
    </div>
  );
}
