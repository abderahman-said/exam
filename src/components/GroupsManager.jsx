import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, Plus, UserPlus, Trash2, Phone, GraduationCap, 
  CheckCircle, Search, MessageSquare, Sparkles, Building2, BookOpen,
  X, AlertTriangle, Layers, ArrowLeft, QrCode, Share2, Copy, Check,
  FileSpreadsheet, Camera, Upload, Loader2, CheckCircle2, UserCheck,
  Clock, ExternalLink, RefreshCw
} from 'lucide-react';
import { groupsAPI } from '../services/api';

export default function GroupsManager() {
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [loading, setLoading] = useState(true);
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
  const [paperImagePreview, setPaperImagePreview] = useState(null);
  const [aiScanning, setAiScanning] = useState(false);
  const [scannedStudents, setScannedStudents] = useState([]);
  const [savingScanned, setSavingScanned] = useState(false);
  const paperInputRef = useRef(null);

  // Approval actions loading
  const [approvingId, setApprovingId] = useState(null);
  const [approvingAll, setApprovingAll] = useState(false);

  useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const res = await groupsAPI.getAll();
      const groupList = res.data.groups || [];
      setGroups(groupList);
      if (groupList.length > 0) {
        const toSelect = selectedGroup ? groupList.find(g => g.id === selectedGroup.id) || groupList[0] : groupList[0];
        loadGroupDetails(toSelect.id);
      } else {
        setSelectedGroup(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadGroupDetails = async (id) => {
    try {
      const res = await groupsAPI.getById(id);
      setSelectedGroup(res.data.group);
      // لو فيه طلبات معلقة والطلاب المعتمدين فارغين، افتح تبويب المعلق تلقائياً
      if ((!res.data.group.students || res.data.group.students.length === 0) && res.data.group.pendingStudents?.length > 0) {
        setActiveTab('pending');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      const res = await groupsAPI.create({ 
        name: newGroupName.trim(), 
        subject: newGroupSubject.trim() || undefined 
      });
      setNewGroupName('');
      setNewGroupSubject('');
      setIsAddGroupOpen(false);
      await loadGroups();
      if (res.data?.group?.id) {
        await loadGroupDetails(res.data.group.id);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'فشل إنشاء المجموعة');
    }
  };

  const handleDeleteGroup = async (groupId, groupName) => {
    if (!window.confirm(`هل أنت متأكد من حذف مجموعة "${groupName}" بالكامل؟ سيتم حذف جميع بيانات الطلاب المسجلين بها.`)) {
      return;
    }
    try {
      await groupsAPI.delete(groupId);
      setSelectedGroup(null);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل حذف المجموعة');
    }
  };

  // 1. إضافة طالب مفرد
  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!studentName.trim() || !parentPhone.trim() || !selectedGroup) return;
    try {
      await groupsAPI.addStudent(selectedGroup.id, {
        name: studentName.trim(),
        parentPhone: parentPhone.trim(),
        studentPhone: studentPhone.trim() || undefined
      });
      setStudentName('');
      setParentPhone('');
      setStudentPhone('');
      setIsAddStudentOpen(false);
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل إضافة الطالب');
    }
  };

  // 2. استيراد ملف إكسل
  const handleExcelImport = async (e) => {
    e.preventDefault();
    if (!excelFile || !selectedGroup) {
      alert('يرجى اختيار ملف Excel (.xlsx أو .csv)');
      return;
    }

    try {
      setExcelLoading(true);
      const formData = new FormData();
      formData.append('file', excelFile);
      const res = await groupsAPI.importExcel(selectedGroup.id, formData);
      alert(res.data.message || 'تم استيراد الطلاب بنجاح!');
      setExcelFile(null);
      setIsAddStudentOpen(false);
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل استيراد ملف الإكسل');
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
      alert('لم يتم العثور على بيانات صالحة. يرجى كتابة: اسم الطالب، رقم ولي الأمر في كل سطر');
      return;
    }

    try {
      setBatchLoading(true);
      await groupsAPI.addStudentsBatch(selectedGroup.id, students);
      setBatchText('');
      setIsAddStudentOpen(false);
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل استيراد دفعة الطلاب');
    } finally {
      setBatchLoading(false);
    }
  };

  // 4. تصوير كشف ورقي واستخراج البيانات بالذكاء الاصطناعي
  const handleAiScanPaper = async (file) => {
    if (!file || !selectedGroup) return;
    setPaperImage(file);
    setPaperImagePreview(URL.createObjectURL(file));

    try {
      setAiScanning(true);
      setScannedStudents([]);
      const formData = new FormData();
      formData.append('paperImage', file);
      const res = await groupsAPI.aiExtractStudents(selectedGroup.id, formData);
      
      if (res.data.students && res.data.students.length > 0) {
        setScannedStudents(res.data.students);
      } else {
        alert('لم يتمكن الذكاء الاصطناعي من استخراج أسماء أو أرقام هواتف واضحة من الصورة. يرجى التأكد من وضوح الصورة وإضاءتها.');
      }
    } catch (err) {
      alert(err.response?.data?.error || 'فشل فحص الكشف بواسطة الذكاء الاصطناعي');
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
      await groupsAPI.addStudentsBatch(selectedGroup.id, scannedStudents);
      alert(`تمت إضافة ${scannedStudents.length} طالب إلى المجموعة بنجاح! 🎉`);
      setScannedStudents([]);
      setPaperImage(null);
      setPaperImagePreview(null);
      setIsAddStudentOpen(false);
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل حفظ الطلاب المستخرجين');
    } finally {
      setSavingScanned(false);
    }
  };

  // إجراءات اعتماد وقبول الطلاب المعلقين (Pending Approvals)
  const handleApproveStudent = async (studentId, studentName) => {
    try {
      setApprovingId(studentId);
      const res = await groupsAPI.approveStudent(selectedGroup.id, studentId);
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل قبول الطالب');
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveAllPending = async () => {
    if (!window.confirm('هل تريد اعتماد وقبول جميع الطلاب في قائمة الانتظار بضغطة واحدة؟')) return;
    try {
      setApprovingAll(true);
      const res = await groupsAPI.approveAllPending(selectedGroup.id);
      alert(res.data.message || 'تم اعتماد جميع الطلاب بنجاح! 🎉');
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
      setActiveTab('approved');
    } catch (err) {
      alert(err.response?.data?.error || 'فشل اعتماد الطلاب');
    } finally {
      setApprovingAll(false);
    }
  };

  const handleRejectStudent = async (studentId) => {
    if (!window.confirm('هل أنت متأكد من رفض وحذف هذا الطلب؟')) return;
    try {
      await groupsAPI.rejectStudent(selectedGroup.id, studentId);
      await loadGroupDetails(selectedGroup.id);
      await loadGroups();
    } catch (err) {
      alert(err.response?.data?.error || 'فشل رفض الطلب');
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

  return (
    <div className="space-y-4 sm:space-y-6 text-right font-cairo selection:bg-[#02936C] selection:text-white">
      
      {/* 1. الهيدر الإداري للمجموعات والسناتر */}
      <div className="bg-white p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] sm:text-xs font-bold text-slate-400">إدارة السجلات وقوائم الطلاب</span>
            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
            <span className="text-[10px] sm:text-xs font-black text-[#02936C] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              {groups.length} فصول ومجموعات
            </span>
          </div>
          <h1 className="text-base sm:text-2xl font-black text-[#03243F]">
            المجموعات والسناتر والقبول الذكي
          </h1>
          <p className="text-[11px] sm:text-sm text-slate-500 font-bold mt-0.5 leading-relaxed">
            استيراد الطلاب من ملف Excel، لصق القوائم، أو تصوير الكشوف بالـ AI، مع رابط و QR كود لكل مجموعة لتسجيل الطالب وموافقة المدرس بضغطة زر
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 flex-wrap">
          <div className="hidden lg:flex items-center gap-2 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-2xl text-xs font-black text-slate-700">
            <Users className="w-4 h-4 text-[#02936C]" />
            <span>{totalStudentsCount} طالب مسجل</span>
          </div>

          <button
            onClick={() => setIsAddGroupOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-[#02936C] hover:bg-[#027d5c] text-white px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-black shadow-md shadow-[#02936C]/20 transition hover:scale-105 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>+ مجموعة جديدة</span>
          </button>
        </div>
      </div>

      {/* شريط اختيار المجموعات السريع للموبايل */}
      {groups.length > 0 && (
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {groups.map((g) => {
            const isSelected = selectedGroup?.id === g.id;
            return (
              <button
                key={g.id}
                onClick={() => loadGroupDetails(g.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#03243F] text-white shadow-xs font-black'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{g.name}</span>
                <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full ${
                  isSelected ? 'bg-[#02936C] text-white font-black' : 'bg-slate-100 text-slate-600'
                }`}>
                  {g._count?.students || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. العرض الرئيسي: قائمة المجموعات يمين + تفاصيل الطلاب وإدارتها يسار */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-start">
        
        {/* قائمة المجموعات الجانبية */}
        <div className="hidden md:block md:col-span-4 bg-white rounded-3xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-xs font-black text-[#03243F]">مجموعاتك وسناترك</span>
            <span className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-black">
              {groups.length}
            </span>
          </div>

          {groups.length === 0 ? (
            <div className="text-center py-10 text-slate-400 space-y-2">
              <Users className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-xs font-bold">لا توجد مجموعات بعد</p>
              <button
                onClick={() => setIsAddGroupOpen(true)}
                className="text-xs text-[#02936C] font-black hover:underline"
              >
                + إنشاء أول مجموعة الآن
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {groups.map((g) => {
                const isSelected = selectedGroup?.id === g.id;
                return (
                  <div
                    key={g.id}
                    onClick={() => loadGroupDetails(g.id)}
                    className={`p-3.5 rounded-2xl cursor-pointer border transition text-right relative group ${
                      isSelected
                        ? 'border-[#02936C] bg-emerald-50/50 text-[#03243F] shadow-xs'
                        : 'border-slate-100 hover:border-slate-200 text-slate-700 bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                        isSelected 
                          ? 'bg-[#02936C] text-white' 
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {g._count?.students || 0} طالب
                      </span>
                      <p className="text-xs font-black truncate max-w-[170px]">{g.name}</p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 font-bold">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteGroup(g.id, g.name);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-600 transition"
                        title="حذف المجموعة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center gap-1 text-[#02936C]">
                        <BookOpen className="w-3 h-3" />
                        <span>{g.subject || 'عام'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* مساحة عمل المجموعة المحددة */}
        <div className="md:col-span-8 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-3.5 sm:p-6 shadow-xs space-y-3 sm:space-y-4">
          {selectedGroup ? (
            <div>
              
              {/* ترويسة المجموعة وأزرار الإجراءات */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-slate-100 mb-3 sm:mb-4">
                <div>
                  <h2 className="text-sm sm:text-base font-black text-[#03243F] flex items-center gap-2 flex-wrap">
                    <span>{selectedGroup.name}</span>
                    <span className="text-[10px] sm:text-xs font-bold text-[#02936C] bg-emerald-50 border border-emerald-200 px-2 sm:px-2.5 py-0.5 rounded-full">
                      {selectedGroup.subject || 'المادة الدراسية'}
                    </span>
                  </h2>
                  <p className="text-[10.5px] sm:text-xs text-slate-400 font-bold mt-0.5">
                    {approvedList.length} طالب معتمد • {pendingList.length} في قائمة الانتظار
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* زر رابط و QR الانضمام للمجموعة */}
                  <button
                    onClick={() => setIsQrModalOpen(true)}
                    className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#02936C] border border-emerald-200 px-3 py-2 rounded-xl text-xs font-black transition shadow-2xs"
                    title="رابط و QR كود المجموعة"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>رابط و QR الانضمام</span>
                  </button>

                  {/* زر إضافة واستيراد طلاب */}
                  <button
                    onClick={() => setIsAddStudentOpen(true)}
                    className="flex items-center gap-1.5 bg-[#03243F] hover:bg-[#063154] text-white px-3.5 py-2 rounded-xl text-xs font-black transition shadow-xs"
                  >
                    <UserPlus className="w-4 h-4 text-[#02936C]" />
                    <span>استيراد وإضافة طلاب</span>
                  </button>
                </div>
              </div>

              {/* تبويبات: الطلاب المعتمدون vs طلبات الانضمام المعلقة */}
              <div className="flex items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-black">
                  <button
                    onClick={() => setActiveTab('approved')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition ${
                      activeTab === 'approved'
                        ? 'bg-white text-[#03243F] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[#02936C]" />
                    <span>الطلاب المعتمدون ({approvedList.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('pending')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition relative ${
                      activeTab === 'pending'
                        ? 'bg-white text-[#03243F] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span>طلبات الانتظار ({pendingList.length})</span>
                    {pendingList.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                    )}
                  </button>
                </div>

                {/* بحث سريع */}
                <div className="relative w-40 sm:w-52">
                  <input
                    type="text"
                    placeholder="بحث بالاسم أو الهاتف..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 rounded-xl border border-slate-200 text-[11px] font-bold focus:outline-none focus:border-[#02936C]"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* محتوى التبويب: 1. الطلاب المعتمدون */}
              {activeTab === 'approved' && (
                filteredApproved.length === 0 ? (
                  <div className="text-center py-10 sm:py-14 text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-[#02936C]">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-black text-[#03243F]">لا يوجد طلاب معتمدون بعد</p>
                      <p className="text-[11px] text-slate-400 mt-1 max-w-sm mx-auto">
                        يمكنك إضافة طلاب من زر "استيراد وإضافة طلاب" أو مشاركة رابط و QR المجموعة ليسجل الطلاب أنفسهم.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        onClick={() => setIsQrModalOpen(true)}
                        className="bg-emerald-50 text-[#02936C] border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-emerald-100 transition"
                      >
                        مشاركة رابط المجموعة
                      </button>
                      <button
                        onClick={() => setIsAddStudentOpen(true)}
                        className="bg-[#02936C] text-white px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-[#027d5c] transition"
                      >
                        + استيراد طلاب الآن
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-100">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-black border-b border-slate-200">
                        <tr>
                          <th className="p-3">#</th>
                          <th className="p-3">اسم الطالب</th>
                          <th className="p-3">رقم ولي الأمر (واتساب)</th>
                          <th className="p-3">هاتف الطالب</th>
                          <th className="p-3 text-center">مراسلة واتساب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredApproved.map((st, i) => (
                          <tr key={st.id} className="hover:bg-slate-50/70 transition">
                            <td className="p-3 font-bold text-slate-400">{i + 1}</td>
                            <td className="p-3 font-bold text-[#03243F] flex items-center gap-2">
                              <span className="w-7 h-7 rounded-lg bg-slate-100 text-[#03243F] font-black text-[11px] flex items-center justify-center shrink-0 border border-slate-200">
                                {st.name.charAt(0)}
                              </span>
                              <span className="font-black">{st.name}</span>
                            </td>
                            <td className="p-3 text-[#02936C] font-mono font-black tracking-wider">
                              {st.parentPhone}
                            </td>
                            <td className="p-3 text-slate-400 font-mono">
                              {st.studentPhone || '—'}
                            </td>
                            <td className="p-3 text-center">
                              <a
                                href={`https://wa.me/2${st.parentPhone.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#02936C] hover:bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200 transition"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>واتساب</span>
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}

              {/* محتوى التبويب: 2. طلبات الانضمام المعلقة (Pending Students) */}
              {activeTab === 'pending' && (
                <div className="space-y-3">
                  {/* شريط الإجراء السريع: قبول الكل بضغطة زر */}
                  <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="text-xs font-black text-amber-900">
                        لديك {pendingList.length} طالب في قائمة الانتظار سجلوا عبر رابط أو QR المجموعة
                      </span>
                    </div>

                    {pendingList.length > 0 && (
                      <button
                        onClick={handleApproveAllPending}
                        disabled={approvingAll}
                        className="bg-[#02936C] hover:bg-[#027d5c] text-white px-3.5 py-1.5 rounded-xl text-xs font-black transition shadow-xs flex items-center justify-center gap-1.5 shrink-0"
                      >
                        {approvingAll ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>جاري الاعتماد...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>قبول الكل بضغطة واحدة ✓</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {filteredPending.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 space-y-2">
                      <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400" />
                      <p className="text-xs font-bold text-slate-600">لا توجد طلبات انضمام معلقة حالياً</p>
                      <p className="text-[11px] text-slate-400">أي طالب يسجل عبر رابط أو كود QR المجموعة سيظهر هنا فوراً لاعتماده بضغطة زر.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-100">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-black border-b border-slate-200">
                          <tr>
                            <th className="p-3">#</th>
                            <th className="p-3">اسم الطالب</th>
                            <th className="p-3">رقم ولي الأمر (واتساب)</th>
                            <th className="p-3">هاتف الطالب</th>
                            <th className="p-3 text-center">إجراء المعلم</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredPending.map((st, i) => (
                            <tr key={st.id} className="hover:bg-slate-50/70 transition">
                              <td className="p-3 font-bold text-slate-400">{i + 1}</td>
                              <td className="p-3 font-bold text-[#03243F]">{st.name}</td>
                              <td className="p-3 text-[#02936C] font-mono font-black">{st.parentPhone}</td>
                              <td className="p-3 text-slate-400 font-mono">{st.studentPhone || '—'}</td>
                              <td className="p-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => handleApproveStudent(st.id, st.name)}
                                    disabled={approvingId === st.id}
                                    className="bg-emerald-500 hover:bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-black transition flex items-center gap-1 shadow-2xs"
                                    title="قبول الطالب"
                                  >
                                    {approvingId === st.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                    <span>قبول</span>
                                  </button>
                                  <button
                                    onClick={() => handleRejectStudent(st.id)}
                                    className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-2 py-1 rounded-lg text-[11px] font-bold transition"
                                    title="رفض وحذف الطلب"
                                  >
                                    رفض
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

            </div>
          ) : (
            <div className="text-center py-16 text-slate-400 space-y-2">
              <Building2 className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-[#03243F]">اختر مجموعة من القائمة الجانبية</p>
              <p className="text-xs text-slate-400">ستظهر هنا تفاصيل الطلاب ورابط الانضمام الخاص بالمجموعة.</p>
            </div>
          )}
        </div>

      </div>

      {/* ========================================================
          3. Modal إنشاء مجموعة جديدة
      ======================================================== */}
      {isAddGroupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
            <h3 className="text-base font-black text-[#03243F]">إنشاء مجموعة أو سنتر جديد</h3>
            
            <form onSubmit={handleCreateGroup} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم المجموعة *</label>
                <input
                  type="text"
                  placeholder="مثال: سنتر الأوائل - فيزياء 3 ث"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">المادة الدراسية</label>
                <input
                  type="text"
                  placeholder="مثال: الفيزياء"
                  value={newGroupSubject}
                  onChange={(e) => setNewGroupSubject(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddGroupOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl flex-1 transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-[#02936C] hover:bg-[#027d5c] text-white px-4 py-2.5 rounded-xl text-xs font-black flex-1 shadow-md shadow-[#02936C]/20 transition"
                >
                  إنشاء المجموعة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          4. Modal رابط و QR كود المجموعة (Shareable QR & Link)
      ======================================================== */}
      {isQrModalOpen && selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-3xl p-5 sm:p-7 max-w-sm w-full space-y-4 shadow-2xl border border-slate-100 text-center animate-in fade-in zoom-in-95">
            
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#02936C]" />
                <h3 className="text-sm font-black text-[#03243F]">
                  رابط و QR كود: {selectedGroup.name}
                </h3>
              </div>
              <button
                onClick={() => setIsQrModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[11.5px] text-slate-500 font-bold leading-relaxed">
              اطلب من طلابك مسح رمز الـ QR أو إرسال الرابط لهم. سيقوم الطالب بإدخال اسمه ورقم ولي أمره وتوافق عليه أنت بضغطة زر واحدة.
            </p>

            {/* صورة الـ QR Code العالية الجودة */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 inline-block shadow-inner mx-auto">
              <img
                src={qrImageUrl}
                alt="Group QR Code"
                className="w-48 h-48 rounded-xl mx-auto shadow-xs"
              />
            </div>

            {/* صندوق الرابط مع النسخ المباشر */}
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs">
              <span className="font-mono text-[11px] text-slate-600 truncate max-w-[200px]" dir="ltr">
                {joinGroupUrl}
              </span>
              <button
                onClick={handleCopyLink}
                className="bg-white hover:bg-slate-100 text-[#02936C] border border-slate-200 px-3 py-1.5 rounded-lg font-black transition flex items-center gap-1 shadow-2xs shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'تم النسخ!' : 'نسخ'}</span>
              </button>
            </div>

            {/* زر المشاركة عبر واتساب */}
            <button
              onClick={handleShareGroupWhatsApp}
              className="w-full bg-[#02936C] hover:bg-[#027d5c] text-white py-2.5 rounded-xl text-xs font-black shadow-md shadow-[#02936C]/20 transition flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              <span>مشاركة الرابط للطلاب على واتساب</span>
            </button>

          </div>
        </div>
      )}

      {/* ========================================================
          5. Modal إضافة واستيراد الطلاب (طالب مفرد / إكسل / لصق / AI Scanner)
      ======================================================== */}
      {isAddStudentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm sm:text-base font-black text-[#03243F]">
                استيراد وإضافة طلاب إلى {selectedGroup?.name}
              </h3>
              <button
                onClick={() => setIsAddStudentOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* تبديل أوضاع الإضافة الأربعة */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 p-1.5 rounded-2xl text-[11px] font-black">
              <button
                type="button"
                onClick={() => setAddMode('single')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  addMode === 'single' ? 'bg-white shadow-xs text-[#02936C]' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>طالب واحد</span>
              </button>

              <button
                type="button"
                onClick={() => setAddMode('excel')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  addMode === 'excel' ? 'bg-white shadow-xs text-[#02936C]' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>ملف Excel</span>
              </button>

              <button
                type="button"
                onClick={() => setAddMode('batch')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  addMode === 'batch' ? 'bg-white shadow-xs text-[#02936C]' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>لصق سريع</span>
              </button>

              <button
                type="button"
                onClick={() => setAddMode('ai_paper')}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1 ${
                  addMode === 'ai_paper' ? 'bg-white shadow-xs text-purple-700' : 'text-purple-600 hover:text-purple-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>تصوير كشف (AI)</span>
              </button>
            </div>

            {/* النمط 1: طالب واحد */}
            {addMode === 'single' && (
              <form onSubmit={handleAddStudent} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم الطالب *</label>
                  <input
                    type="text"
                    placeholder="مثال: حسام أحمد حسن"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم ولي الأمر (واتساب) *</label>
                  <input
                    type="tel"
                    placeholder="010XXXXXXXX"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none text-left font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الطالب الشخصي (اختياري)</label>
                  <input
                    type="tel"
                    placeholder="01XXXXXXXXX"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none text-left font-mono"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddStudentOpen(false)}
                    className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl flex-1 transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="bg-[#02936C] hover:bg-[#027d5c] text-white px-4 py-2.5 rounded-xl text-xs font-black flex-1 shadow-md shadow-[#02936C]/20 transition"
                  >
                    حفظ الطالب
                  </button>
                </div>
              </form>
            )}

            {/* النمط 2: استيراد ملف Excel */}
            {addMode === 'excel' && (
              <form onSubmit={handleExcelImport} className="space-y-4">
                <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3.5 space-y-1.5 text-xs text-slate-600">
                  <p className="font-black text-[#02936C]">شروط ملف الإكسل المدعوم (.xlsx أو .csv):</p>
                  <p className="text-[11px] leading-relaxed">
                    يجب أن يحتوي الملف على عمود باسم الطالب، وعمود برقم هاتف ولي الأمر (أو رقم الطالب). النظام يتعرف على الأعمدة تلقائياً سواء بالعربية أو الإنجليزية.
                  </p>
                </div>

                <div 
                  onClick={() => excelInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-[#02936C] rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-emerald-50/30 space-y-2"
                >
                  <FileSpreadsheet className="w-10 h-10 text-[#02936C] mx-auto" />
                  <div>
                    <p className="text-xs font-black text-slate-700">
                      {excelFile ? excelFile.name : 'اضغط لاختيار ملف Excel من جهازك'}
                    </p>
                    <p className="text-[10.5px] text-slate-400 font-bold mt-0.5">
                      يدعم صيغ .xlsx أو .xls أو .csv
                    </p>
                  </div>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setExcelFile(e.target.files[0]);
                      }
                    }}
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddStudentOpen(false)}
                    className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl flex-1 transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={!excelFile || excelLoading}
                    className="bg-[#02936C] hover:bg-[#027d5c] text-white px-4 py-2.5 rounded-xl text-xs font-black flex-1 shadow-md shadow-[#02936C]/20 transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {excelLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري المعالجة والاستيراد...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>استيراد ملف الإكسل فوراً</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* النمط 3: لصق سريع من أي جدول */}
            {addMode === 'batch' && (
              <form onSubmit={handleBatchAdd} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    انسخ وألصق قائمة الطلاب (سطر لكل طالب من إكسل أو الواتساب)
                  </label>
                  <p className="text-[11px] text-slate-400 mb-2">
                    الصيغة: <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-[#03243F]">اسم الطالب، رقم ولي الأمر، رقم الطالب</span>
                  </p>
                  <textarea
                    rows={6}
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    placeholder={`حسام أحمد، 01011112222، 01022223333
محمد محمود، 01133334444
علي إبراهيم، 01244445555`}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs font-mono focus:border-[#02936C] focus:ring-2 focus:ring-[#02936C]/20 focus:outline-none leading-relaxed text-right"
                    required
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddStudentOpen(false)}
                    className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl flex-1 transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={batchLoading}
                    className="bg-[#02936C] hover:bg-[#027d5c] text-white px-4 py-2.5 rounded-xl text-xs font-black flex-1 shadow-md shadow-[#02936C]/20 transition disabled:opacity-50"
                  >
                    {batchLoading ? 'جاري الاستيراد...' : 'استيراد الدفعة فوراً'}
                  </button>
                </div>
              </form>
            )}

            {/* النمط 4: تصوير كشف ورقي واستخراج الأسئلة بالذكاء الاصطناعي (AI OCR) */}
            {addMode === 'ai_paper' && (
              <div className="space-y-4">
                <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3.5 text-xs text-purple-900 space-y-1">
                  <p className="font-black flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span>فاحص الكشوف الورقية بالذكاء الاصطناعي (Gemini Vision):</span>
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    التقط صورة بكاميرا هاتفك أو ارفع صورة كشف الحضور الورقي (مكتوب بخط اليد أو مطبوع)، وسيقوم الذكاء الاصطناعي باستخراج الأسماء والأرقام خلال ثوانٍ لمراجعتها واعتمادها.
                  </p>
                </div>

                {/* منطقة رفع وتصوير الكشف */}
                <div 
                  onClick={() => paperInputRef.current?.click()}
                  className="border-2 border-dashed border-purple-200 hover:border-purple-400 rounded-2xl p-5 text-center cursor-pointer transition bg-purple-50/30 hover:bg-purple-50/60 space-y-2"
                >
                  <Camera className="w-8 h-8 text-purple-600 mx-auto" />
                  <div>
                    <p className="text-xs font-black text-slate-700">
                      {paperImage ? paperImage.name : 'اضغط لالتقاط أو اختيار صورة الكشف الورقي'}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold">PNG, JPG, JPEG</p>
                  </div>
                  <input
                    ref={paperInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleAiScanPaper(e.target.files[0]);
                      }
                    }}
                  />
                </div>

                {/* مؤشر الفحص بالذكاء الاصطناعي */}
                {aiScanning && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-2">
                    <Loader2 className="w-6 h-6 text-purple-600 animate-spin mx-auto" />
                    <p className="text-xs font-black text-slate-700">جاري قراءة خط اليد واستخراج الأسماء والأرقام بالـ AI...</p>
                  </div>
                )}

                {/* معاينة وتعديل الأسماء المستخرجة قبل الحفظ */}
                {scannedStudents.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-black text-[#03243F]">
                      <span>الطلاب المستخرجون ({scannedStudents.length} طالب):</span>
                      <span className="text-[10.5px] text-slate-400 font-bold">يمكنك مراجعة وتعديل أي رقم أو اسم</span>
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-2 p-1 border border-slate-200 rounded-2xl bg-slate-50">
                      {scannedStudents.map((st, idx) => (
                        <div key={idx} className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center gap-2 text-xs">
                          <span className="w-5 h-5 rounded-md bg-purple-100 text-purple-800 font-black text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={st.name}
                            onChange={(e) => handleUpdateScannedStudent(idx, 'name', e.target.value)}
                            placeholder="اسم الطالب"
                            className="flex-1 border border-slate-200 rounded-lg p-1.5 text-xs font-bold focus:border-[#02936C] focus:outline-none"
                          />
                          <input
                            type="tel"
                            value={st.parentPhone}
                            onChange={(e) => handleUpdateScannedStudent(idx, 'parentPhone', e.target.value)}
                            placeholder="رقم ولي الأمر"
                            className="w-32 border border-slate-200 rounded-lg p-1.5 text-xs font-mono font-bold focus:border-[#02936C] focus:outline-none text-left"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveScannedStudent(idx)}
                            className="p-1 text-slate-400 hover:text-red-600 transition"
                            title="حذف هذا الطالب"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddStudentOpen(false)}
                        className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl flex-1 transition"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveScannedStudents}
                        disabled={savingScanned}
                        className="bg-[#02936C] hover:bg-[#027d5c] text-white px-5 py-2.5 rounded-xl text-xs font-black flex-1 shadow-md shadow-[#02936C]/20 transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        {savingScanned ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>جاري الحفظ...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>اعتماد وإضافة الطلاب للمجموعة</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
