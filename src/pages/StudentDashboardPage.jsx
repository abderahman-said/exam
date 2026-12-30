import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bot, BookOpen, Award, AlertCircle, CreditCard } from 'lucide-react';
import AppShell from '../components/AppShell';
import StudentDashboard, { StudentHero } from '../components/StudentDashboard';
import { GuideVideoModal } from '../components/GuideVideo';
import useTheme from '../components/useTheme';
import { hasDueFees } from '../components/StudentPayments';
import StudentAIChatModal from '../components/StudentAIChatModal';
import { studentAPI } from '../services/api';
import { forgetTutorChat } from '../services/tutorChat';
import { paymentsNotReady } from '../utils/payments';

export default function StudentDashboardPage() {
  useTheme();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [studentUser, setStudentUser] = useState(null);
  const [watchingGuide, setWatchingGuide] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatContextQuestion, setChatContextQuestion] = useState(null);
  const [activeTab, setActiveTab] = useState(params.has('result') ? 'completed' : 'available');
  const [dashboard, setDashboard] = useState(null); // null: بيتحمّل، false: ماتحمّلش
  const [fees, setFees] = useState(null); // مصاريف الشهر عند كل معلم

  useEffect(() => {
    const token = localStorage.getItem('student_token');
    if (!token) {
      navigate('/student/login');
      return;
    }
    loadFees();
    const savedUser = localStorage.getItem('student_user');
    if (savedUser) {
      try {
        setStudentUser(JSON.parse(savedUser));
      } catch (e) {
        console.error('Failed to parse student_user', e);
      }
    }
  }, []);

  const loadFees = async () => {
    try {
      setFees((await studentAPI.getPayments()).data);
    } catch (err) {
      setFees(paymentsNotReady(err) ? { notReady: true } : { failed: true });
    }
  };

  const handleStartExam = (code) => {
    navigate(`/student/exam/${code}`);
  };

  // reason: السيرفر قفل الجلسة، وصفحة الدخول بتقول ليه
  const leave = (reason) => {
    localStorage.removeItem('student_token');
    localStorage.removeItem('student_user');
    forgetTutorChat();
    navigate('/student/login', reason ? { state: { reason } } : undefined);
  };
  const handleLogout = () => leave();

  const openChat = (question = null) => {
    setChatContextQuestion(question);
    setIsChatOpen(true);
  };

  const goTo = (tab) => {
    setActiveTab(tab);
    if (params.has('result')) setParams({}); // نتيجة مفتوحة: نقفلها ونروح للقسم
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const nav = [
    { id: 'available', label: 'امتحاناتي', icon: BookOpen, active: activeTab === 'available', onClick: () => goTo('available') },
    { id: 'completed', label: 'نتائجي وشهاداتي', shortLabel: 'نتائجي', icon: Award, active: activeTab === 'completed', onClick: () => goTo('completed') },
    { id: 'errors', label: 'بنك أخطائي', shortLabel: 'أخطائي', icon: AlertCircle, active: activeTab === 'errors', onClick: () => goTo('errors') },
    { id: 'payments', label: 'سداد المصاريف', shortLabel: 'المصاريف', icon: CreditCard, dot: hasDueFees(fees), active: activeTab === 'payments', onClick: () => goTo('payments') },
  ];

  return (
    <AppShell
      nav={nav}
      badge="طالب"
      primaryAction={{ label: 'اسأل مستر كَنترول', shortLabel: 'اسأل', icon: Bot, onClick: () => openChat() }}
      user={{ name: studentUser?.name || 'الطالب', subtitle: 'حساب طالب' }}
      onGuide={() => setWatchingGuide(true)}
      onLogout={handleLogout}
      onBrandClick={() => goTo('available')}
      view={`${activeTab} ${params.get('result') || ''}`}
      hero={activeTab === 'available' && !params.has('result') && (
        <StudentHero data={dashboard} name={studentUser?.name} onStartExam={handleStartExam} />
      )}
    >
      <StudentDashboard
        data={dashboard}
        onData={setDashboard}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        fees={fees}
        onFeesReload={loadFees}
        onStartExam={handleStartExam}
        onExpired={leave}
        onOpenChatWithQuestion={(questionContext) => openChat(questionContext)}
      />

      {watchingGuide && <GuideVideoModal student onClose={() => setWatchingGuide(false)} />}
      <StudentAIChatModal
        key={studentUser?.id || ''}
        studentId={studentUser?.id || ''}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        studentName={studentUser?.name || ''}
        contextQuestion={chatContextQuestion}
        onClearContext={() => setChatContextQuestion(null)}
      />
    </AppShell>
  );
}
