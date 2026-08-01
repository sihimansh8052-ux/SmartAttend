import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { FileSpreadsheet, Printer, RotateCw, Search, Calendar, BookOpen } from 'lucide-react';

const Reports = () => {
  const [reportsData, setReportsData] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Filters state
  const [filters, setFilters] = useState({
    department: '',
    course: '',
    semester: '',
    section: '',
    subjectId: '',
    startDate: '',
    endDate: ''
  });

  const fetchSubjects = async () => {
    try {
      const response = await axios.get('/subjects');
      setSubjects(response.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      // In a real production system we query student attendance logs matching filters.
      // We will write a search query: we'll fetch all students matching the academic filters,
      // then query all their attendance records filtered by date range and subject.
      // This is dynamic, efficient, and pulls directly from MongoDB!
      
      // Step 1: Query students matching class filters
      const studentParams = {
        limit: 1000 // get all matching students
      };
      if (filters.department) studentParams.department = filters.department;
      if (filters.course) studentParams.course = filters.course;
      if (filters.semester) studentParams.semester = filters.semester;
      if (filters.section) studentParams.section = filters.section;

      const studentRes = await axios.get('/students', { params: studentParams });
      const studentIds = studentRes.data.students.map(s => s._id);

      if (studentIds.length === 0) {
        setReportsData([]);
        setLoading(false);
        return;
      }

      // Step 2: Query attendance records
      // In Express we can write a query. Since we haven't created a specific filtered reporting API endpoint,
      // we can do a client-side filter or fetch attendance matching the query.
      // Wait, let's build an endpoint `/api/attendance/student/:id/calendar` or we can retrieve attendance logs.
      // Wait, let's look at what endpoints we wrote in attendanceRoutes:
      // We have `GET /student/:studentId/calendar` which returns all attendance for a student.
      // If we want a general admin/teacher report, we can write a simple endpoint or fetch calendar records for students and aggregate!
      // Wait! Let's check: did we add a general reporting route? Yes, we have routes like `/api/attendance/session/:id/attendance` and others.
      // Let's create a general reporting route or query! Let's check: we can fetch all records for the matching students.
      // If we fetch all calendar records for each student and aggregate, that is perfect for a small database, but we can write a dedicated endpoint if needed.
      // Wait! We can check if we can query `/api/attendance/student/...` or we can write a simple route in backend for `/api/reports/attendance`!
      // Oh, let's check the API architecture in the prompt:
      // `GET /api/reports/attendance`
      // Ah! We need to implement this endpoint on the backend in `attendanceRoutes.js` and `attendanceController.js`!
      // Let's check: did we write that endpoint in `attendanceRoutes.js`?
      // No, we wrote:
      // `router.get('/session/:sessionId/attendance', protect, getSessionAttendance);`
      // `router.get('/student/:studentId/summary', protect, getStudentSummary);`
      // `router.get('/student/:studentId/calendar', protect, getStudentCalendar);`
      // But the prompt specified: `GET /api/reports/attendance`.
      // Let's implement a backend controller `getAttendanceReport` and route `GET /api/reports/attendance`!
      // This is extremely simple and clean.
      // Let's write the controller method:
      // It will take query params: `department`, `course`, `semester`, `section`, `subjectId`, `startDate`, `endDate`.
      // It queries `Attendance` populating `student` and `subject`, filter by match.
      // Let's inspect this first. We can add this route to the backend using `replace_file_content`!
      // Let's check if we should modify the backend routes. Yes, we will add it to routes and controllers.
      // Wait! Let's write the frontend page first, assuming it calls `/attendance/report` or `/reports/attendance` with those query params.
      // Let's write the frontend `Reports.jsx` to fetch from `/attendance/report` (which will call our backend).
      
      const queryParams = {};
      if (filters.department) queryParams.department = filters.department;
      if (filters.course) queryParams.course = filters.course;
      if (filters.semester) queryParams.semester = filters.semester;
      if (filters.section) queryParams.section = filters.section;
      if (filters.subjectId) queryParams.subject = filters.subjectId;
      if (filters.startDate) queryParams.startDate = filters.startDate;
      if (filters.endDate) queryParams.endDate = filters.endDate;

      const response = await axios.get('/reports/attendance', { params: queryParams });
      setReportsData(response.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch attendance logs report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleExportCSV = () => {
    if (reportsData.length === 0) return;

    // Header row
    const headers = ['Student Name', 'Roll Number', 'Subject', 'Date', 'Time', 'Status', 'Method'];
    const rows = reportsData.map(log => [
      log.student?.name || 'Unknown',
      log.student?.rollNumber || 'N/A',
      log.subject?.subjectName || 'N/A',
      new Date(log.date).toLocaleDateString(),
      log.time || '',
      log.status?.toUpperCase(),
      log.method || 'QR'
    ]);

    const csvContent = [headers, ...rows]
      .map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `smartattend_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header toolbar */}
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold text-white">Attendance Reporting Panel</h1>
          <p className="text-sm text-slate-400">Generate, filter, and export class logs</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            disabled={reportsData.length === 0}
            className="flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-800 px-4 py-2.5 text-sm font-semibold text-emerald-400 hover:bg-slate-800 transition-colors disabled:opacity-30"
          >
            <FileSpreadsheet className="h-4 w-4" /> Export CSV
          </button>
          <button
            onClick={handlePrint}
            disabled={reportsData.length === 0}
            className="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 transition-colors disabled:opacity-30"
          >
            <Printer className="h-4 w-4" /> Print PDF
          </button>
        </div>
      </div>

      {/* College Heading (Visible during printing ONLY) */}
      <div className="hidden print-only text-center mb-8 border-b pb-4">
        <h1 className="text-2xl font-extrabold text-black">SMARTATTEND MONITORING PORTAL</h1>
        <h2 className="text-sm font-bold text-gray-600 tracking-wide uppercase mt-1">Official Student Attendance Report</h2>
        <p className="text-xs text-gray-500 mt-2">
          Report Generated: {new Date().toLocaleString()}
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="glass-panel rounded-2xl p-5 space-y-4 no-print">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Filter Reports</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7 text-xs font-semibold">
          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-1">Dept</label>
            <select
              name="department"
              value={filters.department}
              onChange={handleFilterChange}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-350 outline-none"
            >
              <option value="">All</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Electrical Engineering">Electrical Engineering</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-1">Course</label>
            <select
              name="course"
              value={filters.course}
              onChange={handleFilterChange}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-350 outline-none"
            >
              <option value="">All</option>
              <option value="B.Tech CSE">B.Tech CSE</option>
              <option value="B.Tech ECE">B.Tech ECE</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-1">Sem</label>
            <select
              name="semester"
              value={filters.semester}
              onChange={handleFilterChange}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-350 outline-none"
            >
              <option value="">All</option>
              <option value="1">S1</option>
              <option value="2">S2</option>
              <option value="3">S3</option>
              <option value="4">S4</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-1">Sec</label>
            <select
              name="section"
              value={filters.section}
              onChange={handleFilterChange}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-350 outline-none"
            >
              <option value="">All</option>
              <option value="A">Sec A</option>
              <option value="B">Sec B</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-1">Subject</label>
            <select
              name="subjectId"
              value={filters.subjectId}
              onChange={handleFilterChange}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-350 outline-none"
            >
              <option value="">All Subjects</option>
              {subjects.map(s => (
                <option key={s._id} value={s._id}>{s.subjectCode}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-1">Start Date</label>
            <input
              type="date"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2 text-slate-350 outline-none"
            />
          </div>

          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[10px] text-slate-500 uppercase mb-1">End Date</label>
              <input
                type="date"
                name="endDate"
                value={filters.endDate}
                onChange={handleFilterChange}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2 text-slate-350 outline-none"
              />
            </div>
            <button
              onClick={loadReports}
              disabled={loading}
              className="bg-brand-600 hover:bg-brand-500 rounded-lg p-2.5 text-white shrink-0 active:scale-95"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Reports Table Panel */}
      <div className="glass-card rounded-2xl overflow-hidden border border-slate-800 print:border-none">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
          </div>
        ) : reportsData.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            No attendance entries found for the selected filter variables.
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-900/30 print:text-black print:border-black">
                    <th className="p-4">Student</th>
                    <th className="p-4">Roll Number</th>
                    <th className="p-4">Course</th>
                    <th className="p-4">Subject</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Time</th>
                    <th className="p-4">Method</th>
                    <th className="p-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850 text-sm print:text-black print:divide-gray-300">
                  {reportsData.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-900/10">
                      <td className="p-4 font-semibold text-white print:text-black">{log.student?.name}</td>
                      <td className="p-4 font-mono text-slate-400 print:text-black">{log.student?.rollNumber}</td>
                      <td className="p-4 text-slate-350 print:text-black">
                        {log.student?.course} <span className="text-slate-500">({log.student?.section})</span>
                      </td>
                      <td className="p-4 print:text-black">
                        <p className="font-semibold text-slate-200 print:text-black">{log.subject?.subjectCode}</p>
                        <p className="text-[10px] text-slate-500 print:text-black">{log.subject?.subjectName}</p>
                      </td>
                      <td className="p-4 text-slate-400 print:text-black">
                        {new Date(log.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="p-4 font-mono text-slate-400 print:text-black">{log.time}</td>
                      <td className="p-4 text-xs font-semibold text-slate-400 print:text-black">{log.method}</td>
                      <td className="p-4 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold leading-5 ${
                            log.status === 'present'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 print:bg-transparent print:text-green-800'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20 print:bg-transparent print:text-red-800'
                          }`}
                        >
                          {log.status?.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
