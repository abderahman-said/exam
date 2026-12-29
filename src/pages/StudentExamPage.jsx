import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import StudentExamPortal from '../components/StudentExamPortal';
import useTheme from '../components/useTheme';

export default function StudentExamPage() {
  useTheme();
  const { code } = useParams();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-paper">
      <StudentExamPortal
        initialCode={code || ''}
        onExit={() => navigate('/student/dashboard')}
      />
    </div>
  );
}
