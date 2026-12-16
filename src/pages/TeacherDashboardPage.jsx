import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Users, CreditCard, Plus, Sparkles } from 'lucide-react';
import AppShell from '../components/AppShell';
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
    if (window.confirm('هل تريد تسجيل الخروج من حساب المعلم؟')) {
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
    { id: 'subscription', label: 'الاشتراك والأكواد', shortLabel: 'الاشتراك', icon: CreditCard, active: activeTab === 'subscription', onClick: () => goTo('subscription') },
  ];

  const tools = [
    { id: 'ai-grader', label: 'مصحح المقالي AI', shortLabel: 'مصحح AI', icon: Sparkles, onClick: () => setIsAiGraderOpen(true) },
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
      contentClassName="teacher-readable"
    >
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

      {activeTab === 'subscription' && (
        <TeacherSubscriptionView onBack={() => goTo('exams')} />
      )}

      <AIEssayGraderModal
        isOpen={isAiGraderOpen}
        onClose={() => setIsAiGraderOpen(false)}
      />
    </AppShell>
  );
}
