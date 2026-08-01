import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import DashboardSwitcher from './pages/DashboardSwitcher';
import ManageStudents from './pages/ManageStudents';
import ManageTeachers from './pages/ManageTeachers';
import ManageSubjects from './pages/ManageSubjects';
import Reports from './pages/Reports';
import CalendarPage from './pages/CalendarPage';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Dashboard Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/* Dynamic Dashboard Switcher based on Role */}
            <Route index element={<DashboardSwitcher />} />
            
            {/* Admin & Teacher access */}
            <Route
              path="students"
              element={
                <ProtectedRoute allowedRoles={['admin', 'teacher']}>
                  <ManageStudents />
                </ProtectedRoute>
              }
            />
            
            <Route
              path="reports"
              element={
                <ProtectedRoute allowedRoles={['admin', 'teacher']}>
                  <Reports />
                </ProtectedRoute>
              }
            />

            {/* Admin Only access */}
            <Route
              path="teachers"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageTeachers />
                </ProtectedRoute>
              }
            />
            
            <Route
              path="subjects"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ManageSubjects />
                </ProtectedRoute>
              }
            />

            {/* Student Only access */}
            <Route
              path="calendar"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <CalendarPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Fallback Catch-all Route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
