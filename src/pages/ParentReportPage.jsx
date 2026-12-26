import React from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import ParentReportView from '../components/ParentReportView';

export default function ParentReportPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-paper p-4 sm:p-8">
      <ParentReportView
        attemptId={attemptId}
        onBack={() => navigate('/')}
      />
      <p className="mt-8 text-center text-sm text-ink-500">
        الامتحان ده اتصحّح بكَنترول. مدرس؟{' '}
        <Link to="/" className="font-semibold text-grade-700 underline underline-offset-4">صحّح ورق طلابك بموبايلك</Link>
      </p>
    </div>
  );
}
