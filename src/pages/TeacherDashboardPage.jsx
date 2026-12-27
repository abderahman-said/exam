import React, { Suspense, lazy, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Users, CreditCard, Plus, Sparkles, Wallet } from 'lucide-react';
import AppShell from '../components/AppShell';
import ExamsDashboard from '../components/ExamsDashboard';
import ExamDetailsView from '../components/ExamDetailsView';
import GroupsManager from '../components/GroupsManager';
import TeacherSubscriptionView from '../components/TeacherSubscriptionView';
import StudentFees from '../components/StudentFees';
import RenewalNotice from '../components/RenewalNotice';
import { confirmAction } from '../components/Feedback';
import { examsAPI, groupsAPI, studentFeesAPI } from '../services/api';

// النوافذ والشاشات التقيلة بتتحمّل لما المعلم يفتحها
const AIEssayGraderModal = lazy(() => import('../components/AIEssayGraderModal'));

export default function TeacherDashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('exams'); // 'exams' | 'groups' | 'fees' | 'subscription'
  const [teacher, setTeacher] = useState(null);
  const [exams, setExams] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [isAiGraderOpen, setIsAiGraderOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingFees, setPendingFees] = useState(0); // إيصالات طلاب مستنية المراجعة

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
    // رقم إضافي في القايمة: لو ماتحمّلش، اللوحة تفضل شغالة من غيره
    studentFeesAPI.getPendingCount().then((res) => setPendingFees(res.data.pending)).catch(() => {});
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

  const handleLogout = async () => {
    if (await confirmAction({ title: 'تسجّل خروج من حسابك؟', confirmLabel: 'تسجيل الخروج' })) {
      localStorage.removeItem('teacher_token');
      localStorage.removeItem('teacher_user');
      navigate('/teacher/login');
    }
  };

  const goTo = (tab) => {
    setActiveTab(tab);
    setSelectedExamId(null);
    window.scrollTo({ top: 0 });
  };

  const totalStudents = groups.reduce((acc, g) => acc + (g._count?.students || 0), 0);

  const nav = [
    { id: 'exams', label: 'الامتحانات', icon: BookOpen, count: exams.length, active: activeTab === 'exams', onClick: () => goTo('exams') },
    { id: 'groups', label: 'المجموعات والطلاب', shortLabel: 'المجموعات', icon: Users, count: groups.length, active: activeTab === 'groups', onClick: () => goTo('groups') },
    { id: 'fees', label: 'مصاريف الطلاب', shortLabel: 'المصاريف', icon: Wallet, count: pendingFees || undefined, dot: pendingFees > 0, active: activeTab === 'fees', onClick: () => goTo('fees') },
    { id: 'subscription', label: 'الاشتراك', icon: CreditCard, active: activeTab === 'subscription', onClick: () => goTo('subscription') },
  ];

  const tools = [
    { id: 'ai-grader', label: 'مصحح المقالي', shortLabel: 'المقالي', icon: Sparkles, onClick: () => setIsAiGraderOpen(true) },
  ];

  return (
    <AppShell
      nav={nav}
      tools={tools}
      primaryAction={{ label: 'امتحان جديد', shortLabel: 'جديد', icon: Plus, onClick: () => navigate('/teacher/exams/new') }}
      context={{ label: teacher?.centerName ? 'السنتر' : 'الحساب', value: teacher?.centerName || teacher?.name || 'حساب المعلم' }}
      user={{ name: teacher?.name || 'المعلم', subtitle: teacher?.phone || 'حساب معلم' }}
      onLogout={handleLogout}
      onBrandClick={() => goTo('exams')}
    >
      {activeTab !== 'subscription' && !selectedExamId && <RenewalNotice onRenew={() => goTo('subscription')} />}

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
            loading={loading}
            groupsCount={groups.length}
            totalStudents={totalStudents}
            teacher={teacher}
            onSelectExam={(id) => setSelectedExamId(id)}
            onOpenNewExam={() => navigate('/teacher/exams/new')}
            onOpenAiGrader={() => setIsAiGraderOpen(true)}
            onOpenGroups={() => goTo('groups')}
            onRefresh={loadData}
          />
        )
      )}

      {activeTab === 'groups' && <GroupsManager />}

      {activeTab === 'fees' && <StudentFees onPendingChange={setPendingFees} />}

      {activeTab === 'subscription' && (
        <TeacherSubscriptionView />
      )}

      {isAiGraderOpen && (
        <Suspense fallback={null}>
          <AIEssayGraderModal isOpen onClose={() => setIsAiGraderOpen(false)} />
        </Suspense>
      )}
    </AppShell>
  );
}
