import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, BookOpen, Award, AlertCircle, CreditCard } from 'lucide-react';
import AppShell from '../components/AppShell';
import StudentDashboard from '../components/StudentDashboard';
import StudentAIChatModal from '../components/StudentAIChatModal';

export default function StudentDashboardPage() {
  const navigate = useNavigate();
  const [studentUser, setStudentUser] = useState(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatContextQuestion, setChatContextQuestion] = useState(null);
  const [activeTab, setActiveTab] = useState('available');

  useEffect(() => {
    const token = localStorage.getItem('student_token');
    if (!token) {
      navigate('/student/login');
      return;
    }
    const savedUser = localStorage.getItem('student_user');
    if (savedUser) {
      try {
        setStudentUser(JSON.parse(savedUser));
      } catch (e) {
        console.error('Failed to parse student_user', e);
      }
    }
  }, []);

  const handleStartExam = (code) => {
    navigate(`/student/exam/${code}`);
  };

  const handleLogout = () => {
    localStorage.removeItem('student_token');
    localStorage.removeItem('student_user');
    navigate('/student/login');
  };

  const openChat = (question = null) => {
    setChatContextQuestion(question);
    setIsChatOpen(true);
  };

  const goTo = (tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  const nav = [
    { id: 'available', label: 'امتحاناتي', icon: BookOpen, active: activeTab === 'available', onClick: () => goTo('available') },
    { id: 'completed', label: 'نتائجي وشهاداتي', shortLabel: 'نتائجي', icon: Award, active: activeTab === 'completed', onClick: () => goTo('completed') },
    { id: 'errors', label: 'بنك أخطائي', shortLabel: 'أخطائي', icon: AlertCircle, active: activeTab === 'errors', onClick: () => goTo('errors') },
    { id: 'payments', label: 'سداد المصاريف', shortLabel: 'المصاريف', icon: CreditCard, active: activeTab === 'payments', onClick: () => goTo('payments') },
  ];

  return (
    <AppShell
      nav={nav}
      badge="طالب"
      primaryAction={{ label: 'اسأل مستر كَنترول', shortLabel: 'اسأل', icon: Bot, onClick: () => openChat() }}
      user={{ name: studentUser?.name || 'الطالب', subtitle: 'حساب طالب' }}
      onLogout={handleLogout}
      onBrandClick={() => goTo('available')}
    >
      <StudentDashboard
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onStartExam={handleStartExam}
        onLogout={handleLogout}
        onOpenChatWithQuestion={(questionContext) => openChat(questionContext)}
      />

      <StudentAIChatModal
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        studentName={studentUser?.name || 'يا بطل'}
        contextQuestion={chatContextQuestion}
        onClearContext={() => setChatContextQuestion(null)}
      />
    </AppShell>
  );
}
