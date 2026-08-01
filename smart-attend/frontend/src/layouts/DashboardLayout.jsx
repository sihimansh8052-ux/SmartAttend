import React, { useState } from 'react';
import { Link, useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  FileSpreadsheet,
  LogOut,
  Menu,
  X,
  User,
  ScanLine,
  Bell
} from 'lucide-react';

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Define sidebar navigation items based on User role
  const getNavLinks = () => {
    const common = [
      { name: 'Dashboard', path: '/', icon: LayoutDashboard }
    ];

    const adminLinks = [
      { name: 'Students', path: '/students', icon: Users },
      { name: 'Teachers', path: '/teachers', icon: GraduationCap },
      { name: 'Subjects', path: '/subjects', icon: BookOpen },
      { name: 'Reports & Export', path: '/reports', icon: FileSpreadsheet }
    ];

    const teacherLinks = [
      { name: 'Students Directory', path: '/students', icon: Users },
      { name: 'Attendance Reports', path: '/reports', icon: FileSpreadsheet }
    ];

    const studentLinks = [
      { name: 'Attendance Calendar', path: '/calendar', icon: Calendar }
    ];

    if (user.role === 'admin') return [...common, ...adminLinks];
    if (user.role === 'teacher') return [...common, ...teacherLinks];
    if (user.role === 'student') return [...common, ...studentLinks];
    return common;
  };

  const navLinks = getNavLinks();

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Mobile Sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Component */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-900 border-r border-slate-800 transition-transform duration-300 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-800">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 shadow-lg shadow-brand-500/30">
              <ScanLine className="h-5 w-5 text-white" />
            </div>
            <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              SmartAttend
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Links Navigation */}
        <nav className="flex-1 space-y-1.5 px-4 py-6 overflow-y-auto">
          {navLinks.map((link) => {
            const isActive = location.pathname === link.path;
            const Icon = link.icon;
            return (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 group ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-lg shadow-brand-500/10'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-5 w-5 transition-transform duration-200 group-hover:scale-105 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-brand-400'}`} />
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer / User Info */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/20">
          <div className="flex items-center gap-3 px-2 py-3 rounded-lg mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-brand-400 border border-slate-700">
              <User className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">
                {user.referenceId?.name || 'Administrator'}
              </p>
              <p className="text-xs text-slate-500 capitalize">{user.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="h-5 w-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Pane */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar Header */}
        <header className="flex h-16 items-center justify-between px-6 lg:px-8 border-b border-slate-800 bg-slate-900/60 backdrop-blur">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* Title or Greeting */}
          <div className="hidden sm:block">
            <h2 className="text-lg font-bold text-slate-100">
              Welcome, {user.referenceId?.name || 'Admin'}!
            </h2>
            <p className="text-xs text-slate-400">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
          </div>

          {/* Quick actions (Notification, Profile) */}
          <div className="flex items-center gap-4">
            <button className="relative p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-brand-500 animate-ping"></span>
            </button>
            <div className="h-8 w-px bg-slate-800"></div>
            <div className="flex items-center gap-2">
              <div className="text-right hidden md:block">
                <p className="text-xs font-semibold text-slate-200">
                  {user.email}
                </p>
                <p className="text-[10px] text-slate-500 capitalize">
                  ID: {user.referenceId?.studentId || user.referenceId?.teacherId || 'SYS-ADMIN'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Inner Container */}
        <main className="flex-1 overflow-y-auto px-6 py-8 lg:px-8 bg-slate-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
