import React from 'react';
import { useAuth } from '../context/AuthContext';
import AdminDashboard from './AdminDashboard';
import TeacherDashboard from './TeacherDashboard';
import StudentDashboard from './StudentDashboard';

const DashboardSwitcher = () => {
  const { user } = useAuth();

  if (!user) return null;

  if (user.role === 'admin') {
    return <AdminDashboard />;
  }
  if (user.role === 'teacher') {
    return <TeacherDashboard />;
  }
  if (user.role === 'student') {
    return <StudentDashboard />;
  }

  return (
    <div className="flex h-[50vh] items-center justify-center">
      <div className="text-center text-slate-400">
        <p className="text-lg">Unable to identify user role dashboard.</p>
        <p className="text-xs mt-1">Please contact the system administrator.</p>
      </div>
    </div>
  );
};

export default DashboardSwitcher;
