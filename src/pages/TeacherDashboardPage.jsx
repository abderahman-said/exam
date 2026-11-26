import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BookOpen, Users, CreditCard, LogOut, PlusCircle, 
  Sparkles, Building2, ChevronDown, CheckCircle2, ShieldCheck,
  Zap, Bell, ArrowLeft
} from 'lucide-react';
import Logo from '../components/Logo';
import ExamsDashboard from '../components/ExamsDashboard';
import ExamDetailsView from '../components/ExamDetailsView';
import GroupsManager from '../components/GroupsManager';
import TeacherSubscriptionView from '../components/TeacherSubscriptionView';
import AIEssayGraderModal from '../components/AIEssayGraderModal';
import { examsAPI, groupsAPI } from '../services/api';

export default function TeacherDashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('exams'); // 'exams' | 'groups' | 'subscription'
  const [teacher, setTeacher] = useState(null);
  const [exams, setExams] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [isAiGraderOpen, setIsAiGraderOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('teacher_token');
    const userStr = localStorage.getItem('teacher_user');

    if (!token) {
      navigate('/teacher/login');
      return;
    }

    if (userStr) {
      try { setTeacher(JSON.parse(userStr)); } catch (e) {}
    }

    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [examsRes, groupsRes] = await Promise.all([
        examsAPI.getAll(),
        groupsAPI.getAll()
      ]);
      setExams(examsRes.data.exams || []);
      setGroups(groupsRes.data.groups || []);
    } catch (err) {
      console.error(err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('teacher_token');
        navigate('/teacher/login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    if (window.confirm('هل تريد بالتأكيد تسجيل الخروج؟')) {
      localStorage.removeItem('teacher_token');
      localStorage.removeItem('teacher_user');
      navigate('/teacher/login');
    }
  };

  // إجمالي الطلاب في جميع المجموعات
  const totalStudents = groups.reduce((acc, g) => acc + (g._count?.students || 0), 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-cairo text-right selection:bg-[#02936C] selection:text-white">
      
      {/* ========================================================
          الهيدر العلوي الاحترافي الشامل (Universal Modern Header)
      ======================================================== */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-13 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* الجانب الأيمن: اللوجو + اسم المعلم/السنتر */}
          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <div 
              className="cursor-pointer transition-transform hover:scale-105 active:scale-95" 
              onClick={() => { setActiveTab('exams'); setSelectedExamId(null); }}
              title="لوحة تحكم كَنترول"
            >
              <Logo size="sm" />
            </div>

            {/* اسم المعلم / السنتر */}
            <div className="hidden sm:flex flex-col border-r border-slate-200 pr-3">
              <span className="text-xs font-black text-[#03243F] max-w-[150px] lg:max-w-[200px] truncate">
                {teacher?.name || 'أستاذ المادة'}
              </span>
              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                {teacher?.centerName ? (
                  <>
                    <Building2 className="w-3 h-3 text-[#02936C]" />
                    <span className="truncate max-w-[140px]">{teacher.centerName}</span>
                  </>
                ) : (
                  <span>منظومة الاختبارات الذكية</span>
                )}
              </span>
            </div>
          </div>

          {/* المنتصف: أزرار التبويبات المتوازنة (Desktop & Tablet Navigation - md and up) */}
          <nav className="hidden md:flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-2xl border border-slate-200/80 shadow-2xs">
            <button
              onClick={() => {
                setActiveTab('exams');
                setSelectedExamId(null);
              }}
              className={`flex items-center gap-2 px-3.5 lg:px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeTab === 'exams'
                  ? 'bg-white text-[#03243F] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#02936C]" />
              <span>الامتحانات</span>
              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                activeTab === 'exams' ? 'bg-[#03243F] text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {exams.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('groups');
                setSelectedExamId(null);
              }}
              className={`flex items-center gap-2 px-3.5 lg:px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeTab === 'groups'
                  ? 'bg-white text-[#03243F] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <Users className="w-4 h-4 text-blue-600" />
              <span>المجموعات والطلاب</span>
              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                activeTab === 'groups' ? 'bg-[#03243F] text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {groups.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('subscription');
                setSelectedExamId(null);
              }}
              className={`flex items-center gap-2 px-3.5 lg:px-4 py-2 rounded-xl text-xs font-black transition-all ${
                activeTab === 'subscription'
                  ? 'bg-white text-[#02936C] shadow-sm border border-emerald-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <CreditCard className="w-4 h-4 text-[#02936C]" />
              <span>الاشتراك والأكواد</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            </button>
          </nav>

          {/* الجانب الأيسر: الإجراءات السريعة + بروفايل المعلم + زر الخروج */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            
            {/* زر مصحح المقالي AI (شاشات الكمبيوتر والتابلت) */}
            <button
              onClick={() => setIsAiGraderOpen(true)}
              className="hidden lg:flex items-center gap-1.5 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 px-3 py-2 rounded-xl text-xs font-black transition shadow-2xs hover:scale-[1.02] active:scale-95"
              title="تصحيح المقالي بالذكاء الاصطناعي وقراءة خط اليد"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>مصحح المقالي AI</span>
            </button>

            {/* زر إنشاء امتحان جديد */}
            <button
              onClick={() => navigate('/teacher/exams/new')}
              className="bg-gradient-to-r from-[#02936C] to-[#027d5c] hover:from-[#027d5c] hover:to-[#01654a] text-white px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-black shadow-md shadow-[#02936C]/25 transition hover:scale-[1.02] active:scale-95 flex items-center gap-1.5 shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">امتحان جديد</span>
              <span className="xs:hidden">جديد</span>
            </button>

            {/* بروفايل المعلم السريع وزر تسجيل الخروج */}
            <div className="flex items-center gap-1 sm:gap-1.5 pr-1 border-r border-slate-200">
              <div 
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-tr from-[#03243F] to-[#063b63] text-white flex items-center justify-center font-black text-[11px] sm:text-xs shadow-xs"
                title={teacher?.name || 'حساب المعلم'}
              >
                {teacher?.name ? teacher.name.trim().charAt(0) : 'م'}
              </div>

              <button
                onClick={handleLogout}
                title="تسجيل الخروج"
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg sm:rounded-xl border border-transparent hover:border-rose-100 transition"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>

          </div>

        </div>
      </header>

      {/* ========================================================
          منطقة المحتوى الرئيسي للداشبورد (Main Workspace)
          ملاحظة: على الموبايل تم تزويد padding-bottom (pb-20) 
          حتى لا يُحجب المحتوى بواسطة شريط التنقل السفلي العائم
      ======================================================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3.5 sm:py-8 pb-20 md:pb-10">
        
        {activeTab === 'exams' && (
          selectedExamId ? (
            <ExamDetailsView
              examId={selectedExamId}
              onBack={() => {
                setSelectedExamId(null);
                loadData();
              }}
            />
          ) : (
            <ExamsDashboard
              exams={exams}
              groupsCount={groups.length}
              totalStudents={totalStudents}
              teacher={teacher}
              onSelectExam={(id) => setSelectedExamId(id)}
              onOpenNewExam={() => navigate('/teacher/exams/new')}
              onOpenAiGrader={() => setIsAiGraderOpen(true)}
              onRefresh={loadData}
            />
          )
        )}

        {activeTab === 'groups' && (
          <GroupsManager />
        )}

        {activeTab === 'subscription' && (
          <TeacherSubscriptionView
            onBack={() => setActiveTab('exams')}
          />
        )}

      </main>

      {/* ========================================================
          شريط التنقل السفلي الفاخر للموبايل والتابلت (Mobile Floating Bottom Nav)
          يظهر فقط في الشاشات الصغيرة (< md) بتصميم مدمج ومريح لليد
      ======================================================== */}
      <div className="md:hidden fixed bottom-2 inset-x-2.5 z-50">
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-xl rounded-2xl p-1 flex items-center justify-around gap-1">
          
          {/* تبويب الامتحانات */}
          <button
            onClick={() => {
              setActiveTab('exams');
              setSelectedExamId(null);
            }}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[9.5px] font-black transition-all ${
              activeTab === 'exams'
                ? 'bg-[#03243F] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <BookOpen className={`w-4 h-4 mb-0.5 ${activeTab === 'exams' ? 'text-emerald-400' : 'text-slate-400'}`} />
              {exams.length > 0 && (
                <span className={`absolute -top-1.5 -right-2 text-[8.5px] font-black px-1 rounded-full ${
                  activeTab === 'exams' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-200 text-slate-700'
                }`}>
                  {exams.length}
                </span>
              )}
            </div>
            <span>الامتحانات</span>
          </button>

          {/* تبويب المجموعات والطلاب */}
          <button
            onClick={() => {
              setActiveTab('groups');
              setSelectedExamId(null);
            }}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[9.5px] font-black transition-all ${
              activeTab === 'groups'
                ? 'bg-[#03243F] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <Users className={`w-4 h-4 mb-0.5 ${activeTab === 'groups' ? 'text-blue-400' : 'text-slate-400'}`} />
              {groups.length > 0 && (
                <span className={`absolute -top-1.5 -right-2 text-[8.5px] font-black px-1 rounded-full ${
                  activeTab === 'groups' ? 'bg-blue-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                }`}>
                  {groups.length}
                </span>
              )}
            </div>
            <span>المجموعات</span>
          </button>

          {/* زر تصحيح مقالي AI (سريع) */}
          <button
            onClick={() => setIsAiGraderOpen(true)}
            className="flex-1 flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[9.5px] font-black text-purple-700 hover:bg-purple-50 transition-all"
          >
            <Sparkles className="w-4 h-4 mb-0.5 text-purple-600" />
            <span>مصحح AI</span>
          </button>

          {/* تبويب الاشتراكات والأكواد */}
          <button
            onClick={() => {
              setActiveTab('subscription');
              setSelectedExamId(null);
            }}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[9.5px] font-black transition-all ${
              activeTab === 'subscription'
                ? 'bg-[#02936C] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <CreditCard className={`w-4 h-4 mb-0.5 ${activeTab === 'subscription' ? 'text-white' : 'text-slate-400'}`} />
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            </div>
            <span>الاشتراك</span>
          </button>

        </div>
      </div>

      {/* نافذة مصحح الأسئلة المقالية بالذكاء الاصطناعي وقراءة خط اليد */}
      <AIEssayGraderModal
        isOpen={isAiGraderOpen}
        onClose={() => setIsAiGraderOpen(false)}
      />

    </div>
  );
}
