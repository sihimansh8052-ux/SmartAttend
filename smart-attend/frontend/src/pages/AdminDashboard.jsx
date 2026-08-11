import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Users,
  GraduationCap,
  BookOpen,
  Clock,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  RotateCw
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

const COLORS = ['#10b981', '#f43f5e']; // Green for Present, Red for Absent

const AdminDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [lowAttendance, setLowAttendance] = useState([]);
  const [charts, setCharts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alertSending, setAlertSending] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const overviewRes = await axios.get('/analytics/overview');
      setMetrics(overviewRes.data.metrics);
      setLowAttendance(overviewRes.data.lowAttendanceStudents);

      const chartsRes = await axios.get('/analytics/charts');
      setCharts(chartsRes.data);
    } catch (err) {
      console.error('Failed to load admin dashboard analytics:', err);
      setError('Failed to load dashboard analytics data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const sendLowAttendanceAlerts = async () => {
    setAlertSending(true);
    setAlertMessage('');
    try {
      const response = await axios.post('/analytics/low-attendance/alerts');
      setAlertMessage(response.data.message || 'Low attendance alerts sent.');
    } catch (err) {
      console.error('Failed to send low attendance alerts:', err);
      setAlertMessage(err.response?.data?.message || 'Failed to send low attendance alerts.');
    } finally {
      setAlertSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-6 text-center text-rose-400">
        <p className="font-semibold">{error}</p>
        <button
          onClick={fetchData}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-600"
        >
          <RotateCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">College Analytics Dashboard</h1>
          <p className="text-sm text-slate-400">Overall academic records and attendance monitoring logs</p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          <RotateCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Metric 1: Students */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Students</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{metrics.totalStudents}</p>
          </div>
          <div className="rounded-xl bg-slate-800/80 p-3.5 text-brand-400 border border-slate-700/60">
            <Users className="h-6 w-6" />
          </div>
        </div>

        {/* Metric 2: Teachers */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Instructors</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{metrics.totalTeachers}</p>
          </div>
          <div className="rounded-xl bg-slate-800/80 p-3.5 text-brand-400 border border-slate-700/60">
            <GraduationCap className="h-6 w-6" />
          </div>
        </div>

        {/* Metric 3: Courses & Subjects */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Courses & Subjects</p>
            <p className="mt-2 text-2xl font-extrabold text-white">
              {metrics.totalCourses} <span className="text-sm font-medium text-slate-500">Crs</span> / {metrics.totalSubjects} <span className="text-sm font-medium text-slate-500">Sub</span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/80 p-3.5 text-brand-400 border border-slate-700/60">
            <BookOpen className="h-6 w-6" />
          </div>
        </div>

        {/* Metric 4: Active Sessions */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active QR Sessions</p>
            <p className="mt-2 text-3xl font-extrabold text-emerald-400">{metrics.activeSessions}</p>
          </div>
          <div className="rounded-xl bg-emerald-500/10 p-3.5 text-emerald-400 border border-emerald-500/20">
            <Clock className="h-6 w-6" />
          </div>
        </div>

        {/* Metric 5: Today's Checkins */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Today's Checkins</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{metrics.todayAttendance}</p>
          </div>
          <div className="rounded-xl bg-slate-800/80 p-3.5 text-brand-400 border border-slate-700/60">
            <CheckCircle className="h-6 w-6" />
          </div>
        </div>

        {/* Metric 6: Avg Attendance */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Average Attendance</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{metrics.averageAttendance}%</p>
          </div>
          <div className="rounded-xl bg-slate-800/80 p-3.5 text-brand-400 border border-slate-700/60">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>

        {/* Metric 7: Critical Students */}
        <div className="glow-card rounded-2xl p-6 flex items-center justify-between col-span-1 sm:col-span-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Students Below 75% Required</p>
            <p className="mt-2 text-3xl font-extrabold text-amber-500">{metrics.studentsBelow75}</p>
          </div>
          <div className="rounded-xl bg-amber-500/10 p-3.5 text-amber-500 border border-amber-500/20">
            <AlertTriangle className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Recharts Graphical Visuals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart 1: Attendance Trend */}
        <div className="glow-card rounded-2xl p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Attendance Trend (Daily Presents)</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f8fafc' }} />
                <Line type="monotone" dataKey="present" stroke="#0e90e9" strokeWidth={2.5} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Subject-wise Attendance */}
        <div className="glow-card rounded-2xl p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Subject-wise Average Attendance</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.subjectWise}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} domain={[0, 100]} />
                <Tooltip
                  formatter={(value, name, props) => [`${value}%`, `Avg: ${props.payload.fullName}`]}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f8fafc' }}
                />
                <Bar dataKey="percentage" fill="#0e90e9" radius={[4, 4, 0, 0]}>
                  {charts.subjectWise.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.percentage >= 75 ? '#10b981' : entry.percentage >= 65 ? '#f59e0b' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Department-wise Average */}
        <div className="glow-card rounded-2xl p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Department-wise Average</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.departmentWise} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" stroke="#64748b" fontSize={11} domain={[0, 100]} />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={10} width={120} />
                <Tooltip formatter={(value) => [`${value}%`]} contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f8fafc' }} />
                <Bar dataKey="percentage" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Present vs Absent ratio */}
        <div className="glow-card rounded-2xl p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Overall Checkin Ratio</h3>
          <div className="h-80 w-full flex items-center justify-center">
            <div className="h-64 w-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.ratio}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {charts.ratio.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#f8fafc' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Critical Students Alert List */}
      <div className="glow-card rounded-2xl p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Low Attendance Students (&lt; 75%)</h3>
            {alertMessage && <p className="mt-1 text-xs text-sky-300">{alertMessage}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={sendLowAttendanceAlerts}
              disabled={alertSending || lowAttendance.length === 0}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {alertSending ? 'Sending...' : 'Send Student + Parent Alerts'}
            </button>
            <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-500 border border-amber-500/20">
              Action Required
            </span>
          </div>
        </div>

        {lowAttendance.length === 0 ? (
          <div className="py-8 text-center text-slate-500">
            All students are above the 75% attendance threshold. Perfect!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3">Student Name</th>
                  <th className="pb-3">Roll Number</th>
                  <th className="pb-3">Department & Course</th>
                  <th className="pb-3 text-center">Attendance %</th>
                  <th className="pb-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {lowAttendance.map((student) => (
                  <tr key={student._id} className="group hover:bg-slate-900/35 transition-colors">
                    <td className="py-4 font-medium text-white">{student.name}</td>
                    <td className="py-4 text-slate-400 font-mono">{student.rollNumber}</td>
                    <td className="py-4 text-slate-400">
                      {student.department} <span className="text-slate-600">({student.course})</span>
                    </td>
                    <td className="py-4 text-center font-bold">
                      <span className={student.percentage < 65 ? 'text-rose-400' : 'text-amber-400'}>
                        {student.percentage}%
                      </span>
                    </td>
                    <td className="py-4 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ${
                          student.status === 'Critical'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {student.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
