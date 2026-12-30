import React, { Suspense, lazy, useRef, useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Users, CreditCard, Plus, Sparkles, Wallet } from 'lucide-react';
import AppShell from '../components/AppShell';
import ExamsDashboard, { ExamsHero } from '../components/ExamsDashboard';
import ExamDetailsView from '../components/ExamDetailsView';
import GroupsManager from '../components/GroupsManager';
import TeacherSubscriptionView from '../components/TeacherSubscriptionView';
import StudentProfile from '../components/StudentProfile';
import StudentFees from '../components/StudentFees';
import RenewalNotice from '../components/RenewalNotice';
import { GuideVideoModal } from '../components/GuideVideo';
import useTheme from '../components/useTheme';
import { confirmAction } from '../components/Feedback';
import { examsAPI, groupsAPI, studentFeesAPI } from '../services/api';

// بتتحمّل لما المعلم يفتحها
const GraderPage = lazy(() => import('../components/GraderPage'));
const ESSAY_PATH = '/teacher/essay';

export default function TeacherDashboardPage() {
  useTheme();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('exams'); // 'exams' | 'groups' | 'fees' | 'subscription'
  const [teacher, setTeacher] = useState(null);
  // null: لسه بتتحمّل، علشان مانقولش «مفيش امتحانات» قبل ما نعرف
  const [exams, setExams] = useState(null);
  const [groups, setGroups] = useState(null);
  const [failed, setFailed] = useState(false);
  const [watchingGuide, setWatchingGuide] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState(null);
  // «مصحح الورق» صفحة ليها رابط. بعد أول فتحة بيفضل مكانه، فالسؤال المكتوب مايضيعش لو راح لصفحة تانية
  const location = useLocation();
  const essayOpen = location.pathname === ESSAY_PATH;
  const [essayUsed, setEssayUsed] = useState(essayOpen);
  if (essayOpen && !essayUsed) setEssayUsed(true);
  const essayFromExam = Boolean(essayOpen && location.state?.fromExam && selectedExamId);
  const openEssay = (from) => {
    navigate(ESSAY_PATH, { state: from });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  // ملف الطالب في الرابط، علشان زرار الرجوع في الموبايل يقفله
  const [params, setParams] = useSearchParams();
  const openStudentId = params.get('student');
  const openStudent = (id) => {
    setParams({ student: id });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const closeStudent = () => setParams({});
  // آخر بيانات اتعرضت في كل صفحة: بتظهر على طول لما يرجع لها، وتتحدّث وراها
  const kept = useRef({});
  const [feesVersion, setFeesVersion] = useState(0);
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
    setFailed(false);
    try {
      // كل جزء بيظهر أول ما يوصل
      await Promise.all([
        examsAPI.getAll().then((res) => setExams(res.data.exams || [])),
        groupsAPI.getAll().then((res) => setGroups(res.data.groups || [])),
      ]);
    } catch (err) {
      console.error(err);
      setFailed(true);
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('teacher_token');
        navigate('/teacher/login', { state: { reason: err.response.data?.error } });
      }
    }
  };

  const handleLogout = async () => {
    if (await confirmAction({ title: 'تسجّل خروج من حسابك؟', confirmLabel: 'تسجيل الخروج' })) {
      localStorage.removeItem('teacher_token');
      localStorage.removeItem('teacher_user');
      navigate('/teacher/login');
    }
  };

  const forgetWeakPassword = () => {
    if (!teacher?.weakPassword) return;
    const user = { ...teacher, weakPassword: false };
    setTeacher(user);
    localStorage.setItem('teacher_user', JSON.stringify(user));
  };

  const goTo = (tab) => {
    setActiveTab(tab);
    setSelectedExamId(null);
    if (essayOpen) navigate('/teacher/dashboard');
    else if (openStudentId) closeStudent();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const totalStudents = (groups || []).reduce((acc, g) => acc + (g._count?.students || 0), 0);

  const nav = [
    { id: 'exams', label: 'الامتحانات', icon: BookOpen, count: exams?.length, active: !essayOpen && activeTab === 'exams', onClick: () => goTo('exams') },
    { id: 'groups', label: 'المجموعات والطلاب', shortLabel: 'المجموعات', icon: Users, count: groups?.length, active: !essayOpen && activeTab === 'groups', onClick: () => goTo('groups') },
    { id: 'fees', label: 'مصاريف الطلاب', shortLabel: 'المصاريف', icon: Wallet, count: pendingFees || undefined, dot: pendingFees > 0, active: !essayOpen && activeTab === 'fees', onClick: () => goTo('fees') },
    { id: 'subscription', label: 'الاشتراك', icon: CreditCard, active: !essayOpen && activeTab === 'subscription', onClick: () => goTo('subscription') },
    { id: 'essay', label: 'مصحح الورق', icon: Sparkles, sideOnly: true, active: essayOpen, onClick: () => { if (!essayOpen) openEssay(); } },
  ];

  return (
    <AppShell
      nav={nav}
      primaryAction={{ label: 'امتحان جديد', shortLabel: 'جديد', icon: Plus, onClick: () => navigate('/teacher/exams/new') }}
      context={{ label: teacher?.centerName ? 'السنتر' : 'الحساب', value: teacher?.centerName || teacher?.name || 'حساب المعلم' }}
      user={{ name: teacher?.name || 'المعلم', subtitle: teacher?.phone || 'حساب معلم' }}
      onGuide={() => setWatchingGuide(true)}
      weakPassword={teacher?.weakPassword}
      onPasswordChanged={forgetWeakPassword}
      onLogout={handleLogout}
      onBrandClick={() => goTo('exams')}
      view={essayOpen ? 'essay' : `${activeTab} ${selectedExamId || ''} ${openStudentId || ''}`}
      hero={!essayOpen && activeTab === 'exams' && !selectedExamId && !openStudentId && (
        <ExamsHero
          exams={exams}
          groupsCount={groups ? groups.length : failed ? '-' : null}
          totalStudents={groups ? totalStudents : failed ? '-' : null}
          failed={failed}
          teacher={teacher}
          onOpenAiGrader={() => openEssay()}
        />
      )}
    >
      {watchingGuide && <GuideVideoModal onClose={() => setWatchingGuide(false)} />}
      {openStudentId && (
        <StudentProfile
          studentId={openStudentId}
          onBack={closeStudent}
          onOpenExam={(id) => {
            goTo('exams');
            setSelectedExamId(id);
          }}
          onFeesChange={() => setFeesVersion((v) => v + 1)}
        />
      )}
      {/* الصفحة اللي وراه بتفضل مكانها، فالرجوع لنفس المجموعة ونفس البحث */}
      <div hidden={Boolean(openStudentId) || essayOpen}>
      {activeTab !== 'subscription' && !selectedExamId && <RenewalNotice onRenew={() => goTo('subscription')} />}

      {activeTab === 'exams' && (
        selectedExamId ? (
          <ExamDetailsView
            key={selectedExamId}
            examId={selectedExamId}
            onOpenStudent={openStudent}
            onOpenEssayGrader={(subject) => openEssay({ subject, fromExam: true })}
            onBack={() => {
              setSelectedExamId(null);
              loadData();
            }}
          />
        ) : (
          <ExamsDashboard
            exams={exams}
            failed={failed}
            onSelectExam={(id) => {
              setSelectedExamId(id);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onWatchGuide={() => setWatchingGuide(true)}
            onOpenNewExam={() => navigate('/teacher/exams/new')}
            onRefresh={loadData}
          />
        )
      )}

      {activeTab === 'groups' && <GroupsManager kept={kept.current} groups={groups} onGroupsChange={setGroups} onOpenStudent={openStudent} />}

      {activeTab === 'fees' && <StudentFees key={feesVersion} kept={kept.current} onOpenStudent={openStudent} onPendingChange={setPendingFees} />}

      {activeTab === 'subscription' && (
        <TeacherSubscriptionView kept={kept.current} />
      )}
      </div>

      {essayUsed && (
        <div hidden={!essayOpen}>
          <Suspense fallback={<div role="status" aria-label="الصفحة بتتحمّل" className="grid lg:grid-cols-2 gap-5"><div className="skeleton h-96 rounded-sheet" /><div className="skeleton h-96 rounded-sheet" /></div>}>
            <GraderPage
              examSubject={essayOpen ? location.state?.subject : undefined}
              fromExam={essayFromExam}
              onSubscribe={() => goTo('subscription')}
              onBack={() => (essayFromExam ? navigate(-1) : goTo('exams'))}
            />
          </Suspense>
        </div>
      )}
    </AppShell>
  );
}
