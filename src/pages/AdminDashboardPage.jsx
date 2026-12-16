import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard } from 'lucide-react';
import AppShell from '../components/AppShell';
import AdminPortal from '../components/AdminPortal';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) {
      navigate('/admin/login');
      return;
    }
    try { setAdmin(JSON.parse(localStorage.getItem('admin_user') || 'null')); } catch (e) {}
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    navigate('/admin/login');
  };

  return (
    <AppShell
      badge="إدارة"
      nav={[{ id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard, active: true, onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }) }]}
      user={{ name: admin?.name || 'مسؤول المنصة', subtitle: admin?.email || 'حساب الإدارة' }}
      onLogout={handleLogout}
      onBrandClick={() => window.scrollTo({ top: 0 })}
    >
      <AdminPortal />
    </AppShell>
  );
}
