import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import FeedbackHost from './components/Feedback';
import { LogoMark } from './components/Logo';
import { PAGES } from './seo/pages';

const GUIDES = PAGES.filter((p) => p.path !== '/');

// تحميل كل بوابة عند الحاجة فقط لتقليل حجم التحميل الأول
const TeacherLoginPage = lazy(() => import('./pages/TeacherLoginPage'));
const TeacherDashboardPage = lazy(() => import('./pages/TeacherDashboardPage'));
const NewExamPage = lazy(() => import('./pages/NewExamPage'));
const StudentLoginPage = lazy(() => import('./pages/StudentLoginPage'));
const StudentDashboardPage = lazy(() => import('./pages/StudentDashboardPage'));
const StudentExamPage = lazy(() => import('./pages/StudentExamPage'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const ParentReportPage = lazy(() => import('./pages/ParentReportPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const GroupRegisterPage = lazy(() => import('./pages/GroupRegisterPage'));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper" role="status" aria-label="جارٍ التحميل">
      <LogoMark size={48} className="animate-pulse" />
    </div>
  );
}

export default function App() {
  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* 1. البوابة العامة */}
          <Route path="/" element={<LandingPage />} />
          {GUIDES.map(({ path }) => <Route key={path} path={path} element={<GuidePage path={path} />} />)}

          {/* 1.1 رابط انضمام الطلاب المباشر للمجموعة عبر الرابط أو QR كود */}
          <Route path="/join/group/:groupId" element={<GroupRegisterPage />} />

          {/* 2. بوابة المعلم والسنتر */}
          <Route path="/teacher/login" element={<TeacherLoginPage />} />
          <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
          {/* نفس المكوّن، فاللوحة بتفضل زي ما هي وراه والرجوع لنفس المكان */}
          <Route path="/teacher/essay" element={<TeacherDashboardPage />} />
          <Route path="/teacher/exams/new" element={<NewExamPage />} />

          {/* 3. بوابة الطالب */}
          <Route path="/student/login" element={<StudentLoginPage />} />
          <Route path="/student/dashboard" element={<StudentDashboardPage />} />
          <Route path="/student/exam/:code" element={<StudentExamPage />} />

          {/* 4. بوابة صاحب المشروع */}
          <Route path="/owner-portal" element={<AdminLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />

          {/* 5. تقرير ولي الأمر */}
          <Route path="/parent/report/:attemptId" element={<ParentReportPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <FeedbackHost />
    </>
  );
}
