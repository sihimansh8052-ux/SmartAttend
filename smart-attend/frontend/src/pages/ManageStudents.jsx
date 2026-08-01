import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  AlertCircle,
  CheckCircle,
  Camera
} from 'lucide-react';
import CameraCapture from '../components/CameraCapture';

const ManageStudents = () => {
  const [students, setStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Filter & Search states
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [secFilter, setSecFilter] = useState('');

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);

  // Face Registration Modal States
  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [faceStudent, setFaceStudent] = useState(null);
  const [faceSubmitting, setFaceSubmitting] = useState(false);
  const [faceSuccess, setFaceSuccess] = useState('');
  const [faceError, setFaceError] = useState('');
  const [modelTraining, setModelTraining] = useState(false);

  const openFaceModal = (student) => {
    setFaceStudent(student);
    setFaceSuccess('');
    setFaceError('');
    setFaceModalOpen(true);
  };

  const handleFaceCaptureComplete = async (capturedImages) => {
    setFaceError('');
    setFaceSuccess('');
    setFaceSubmitting(true);
    try {
      const response = await axios.post('/face/register', {
        studentId: faceStudent.studentId,
        images: capturedImages
      });
      setFaceSuccess(response.data.message || 'Face samples uploaded successfully!');
      
      // Update local state to show registered status
      setStudents(students.map(s => 
        s._id === faceStudent._id 
          ? { ...s, faceRegistered: true, faceSamplesCount: response.data.samples_saved } 
          : s
      ));
    } catch (err) {
      console.error(err);
      setFaceError(err.response?.data?.message || 'Failed to upload face samples. Ensure a face is clearly visible.');
    } finally {
      setFaceSubmitting(false);
    }
  };

  const handleTrainModel = async () => {
    setFaceError('');
    setFaceSuccess('');
    setModelTraining(true);
    try {
      const response = await axios.post('/face/train');
      setFaceSuccess(response.data.message || 'Model trained successfully!');
    } catch (err) {
      console.error(err);
      setFaceError(err.response?.data?.message || 'Failed to trigger training session on the AI microservice.');
    } finally {
      setModelTraining(false);
    }
  };

  // Form Fields
  const [formData, setFormData] = useState({
    studentId: '',
    rollNumber: '',
    name: '',
    email: '',
    phone: '',
    gender: 'Male',
    dateOfBirth: '',
    department: '',
    course: '',
    semester: '1',
    section: 'A',
    guardianName: '',
    guardianPhone: '',
    address: '',
    password: ''
  });

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/students', {
        params: {
          page,
          limit: 8,
          search,
          department: deptFilter,
          course: courseFilter,
          semester: semFilter,
          section: secFilter
        }
      });
      setStudents(response.data.students);
      setPages(response.data.pages);
      setTotal(response.data.total);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch students database list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [page, deptFilter, courseFilter, semFilter, secFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchStudents();
  };

  const openAddModal = () => {
    setEditMode(false);
    setSelectedStudentId(null);
    setFormData({
      studentId: '',
      rollNumber: '',
      name: '',
      email: '',
      phone: '',
      gender: 'Male',
      dateOfBirth: '',
      department: 'Computer Science',
      course: 'B.Tech CSE',
      semester: '1',
      section: 'A',
      guardianName: '',
      guardianPhone: '',
      address: '',
      password: ''
    });
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const openEditModal = (student) => {
    setEditMode(true);
    setSelectedStudentId(student._id);
    setFormData({
      studentId: student.studentId,
      rollNumber: student.rollNumber,
      name: student.name,
      email: student.email,
      phone: student.phone || '',
      gender: student.gender || 'Male',
      dateOfBirth: student.dateOfBirth ? student.dateOfBirth.split('T')[0] : '',
      department: student.department,
      course: student.course,
      semester: student.semester.toString(),
      section: student.section,
      guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '',
      address: student.address || '',
      password: '' // empty by default, change if admin wants to reset
    });
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Pre-validations
    if (!formData.studentId || !formData.rollNumber || !formData.name || !formData.email || !formData.department || !formData.course) {
      setError('Please fill in all required academic fields.');
      return;
    }

    try {
      if (editMode) {
        // Edit request
        await axios.put(`/students/${selectedStudentId}`, formData);
        setSuccess('Student profile updated successfully!');
      } else {
        // Add request
        await axios.post('/students', formData);
        setSuccess('Student profile and authentication account created successfully!');
      }
      
      // Delay modal close to show success checkmark
      setTimeout(() => {
        setModalOpen(false);
        fetchStudents();
      }, 1000);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Server error occurred during operations.');
    }
  };

  const handleDeleteStudent = async (studentId, name) => {
    if (!window.confirm(`Are you absolutely sure you want to delete student ${name}? This will remove all their attendance records and login profile.`)) return;

    try {
      await axios.delete(`/students/${studentId}`);
      fetchStudents();
    } catch (err) {
      console.error(err);
      alert('Failed to delete student.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Student Database Registry</h1>
          <p className="text-sm text-slate-400">Total registered college students: {total}</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-500 transition-colors shrink-0"
        >
          <Plus className="h-5 w-5" /> Add Student
        </button>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search by Name, Student ID, Roll Number, or Email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm text-white focus:outline-none focus:border-brand-500 placeholder-slate-600"
            />
          </div>
          <button
            type="submit"
            className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-3 hover:bg-slate-800 text-sm font-medium text-slate-300"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs font-medium">
          <div>
            <select
              value={deptFilter}
              onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-300 outline-none"
            >
              <option value="">All Departments</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Electrical Engineering">Electrical Engineering</option>
            </select>
          </div>
          <div>
            <select
              value={courseFilter}
              onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-300 outline-none"
            >
              <option value="">All Courses</option>
              <option value="B.Tech CSE">B.Tech CSE</option>
              <option value="B.Tech ECE">B.Tech ECE</option>
            </select>
          </div>
          <div>
            <select
              value={semFilter}
              onChange={(e) => { setSemFilter(e.target.value); setPage(1); }}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-300 outline-none"
            >
              <option value="">All Semesters</option>
              <option value="1">Semester 1</option>
              <option value="2">Semester 2</option>
              <option value="3">Semester 3</option>
              <option value="4">Semester 4</option>
            </select>
          </div>
          <div>
            <select
              value={secFilter}
              onChange={(e) => { setSecFilter(e.target.value); setPage(1); }}
              className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-slate-300 outline-none"
            >
              <option value="">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Database Table Grid */}
      <div className="glass-card rounded-2xl overflow-hidden border border-slate-800">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
          </div>
        ) : students.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            No students found matching your queries.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-900/30">
                  <th className="p-4">Student ID</th>
                  <th className="p-4">Name & Email</th>
                  <th className="p-4">Department & Course</th>
                  <th className="p-4">Sem/Sec</th>
                  <th className="p-4">Guardian Contact</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-sm">
                {students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-900/20">
                    <td className="p-4 font-mono font-semibold text-slate-350">{student.studentId}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-white">{student.name}</p>
                        {student.faceRegistered ? (
                          <span className="text-[10px] font-medium bg-emerald-950/80 border border-emerald-900/50 text-emerald-400 px-1.5 py-0.5 rounded-full">
                            Face Active
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium bg-slate-950/85 border border-slate-900/50 text-slate-500 px-1.5 py-0.5 rounded-full">
                            No Face
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono">{student.email}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-slate-300">{student.department}</p>
                      <p className="text-xs text-slate-500">{student.course}</p>
                    </td>
                    <td className="p-4 font-medium text-slate-350">
                      S{student.semester} - {student.section}
                    </td>
                    <td className="p-4 text-xs text-slate-400">
                      <p>{student.guardianName || 'N/A'}</p>
                      <p className="font-mono text-[10px] text-slate-500">{student.guardianPhone}</p>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2.5">
                        <button
                          onClick={() => openFaceModal(student)}
                          title="Register Face Biometrics"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-emerald-500 text-slate-400 hover:text-emerald-400"
                        >
                          <Camera className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(student)}
                          title="Edit Student Profile"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-brand-500 text-slate-400 hover:text-brand-400"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteStudent(student._id, student.name)}
                          title="Delete Student"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-rose-500 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Toolbar */}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-800 px-6 py-4 bg-slate-900/10">
            <span className="text-xs text-slate-500">
              Page {page} of {pages} ({total} entries)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
                className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-white disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CRUD Form Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 overflow-y-auto backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-lg">
                {editMode ? 'Modify Student Profile' : 'Enroll New Student'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-sm text-rose-400">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-sm text-emerald-400">
                <CheckCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-6">
              {/* Primary Identity Section */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Student ID *</label>
                  <input
                    type="text"
                    name="studentId"
                    value={formData.studentId}
                    onChange={handleInputChange}
                    required
                    placeholder="e.g. S26CSE01"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Roll Number *</label>
                  <input
                    type="text"
                    name="rollNumber"
                    value={formData.rollNumber}
                    onChange={handleInputChange}
                    required
                    placeholder="e.g. 26CSE01"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Full Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    placeholder="John Doe"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Contact and Bio Section */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    placeholder="student@college.edu"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Phone Number</label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="9876543210"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Password</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder={editMode ? 'Leave blank to keep current' : 'Default is student123'}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Date of Birth</label>
                  <input
                    type="date"
                    name="dateOfBirth"
                    value={formData.dateOfBirth}
                    onChange={handleInputChange}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Gender</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Department *</label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleInputChange}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  >
                    <option value="Computer Science">Computer Science</option>
                    <option value="Electrical Engineering">Electrical Engineering</option>
                  </select>
                </div>
              </div>

              {/* Academic Enrollment details */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Course Name *</label>
                  <input
                    type="text"
                    name="course"
                    value={formData.course}
                    onChange={handleInputChange}
                    required
                    placeholder="e.g. B.Tech CSE"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Semester *</label>
                  <select
                    name="semester"
                    value={formData.semester}
                    onChange={handleInputChange}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  >
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="3">3</option>
                    <option value="4">4</option>
                    <option value="5">5</option>
                    <option value="6">6</option>
                    <option value="7">7</option>
                    <option value="8">8</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Section *</label>
                  <input
                    type="text"
                    name="section"
                    value={formData.section}
                    onChange={handleInputChange}
                    required
                    placeholder="e.g. A"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Parents Guardian */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Parent/Guardian Name</label>
                  <input
                    type="text"
                    name="guardianName"
                    value={formData.guardianName}
                    onChange={handleInputChange}
                    placeholder="Guardian Name"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Parent/Guardian Phone</label>
                  <input
                    type="text"
                    name="guardianPhone"
                    value={formData.guardianPhone}
                    onChange={handleInputChange}
                    placeholder="Phone number"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Residential Address</label>
                <textarea
                  name="address"
                  rows={2}
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="Street details..."
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-800 bg-slate-950 px-5 py-3 text-sm font-semibold text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Face Biometric Registration Modal */}
      {faceModalOpen && faceStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 overflow-y-auto backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-white text-lg">Biometric Face Registration</h3>
                <p className="text-xs text-slate-400 mt-0.5">Registering face for: <span className="font-semibold text-white">{faceStudent.name}</span> ({faceStudent.studentId})</p>
              </div>
              <button onClick={() => setFaceModalOpen(false)} className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {faceError && (
              <div className="flex items-start gap-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-xs text-rose-400">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{faceError}</span>
              </div>
            )}

            {faceSuccess && (
              <div className="flex items-start gap-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-xs text-emerald-400">
                <CheckCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{faceSuccess}</span>
              </div>
            )}

            {faceSubmitting ? (
              <div className="py-12 flex flex-col justify-center items-center gap-3 text-slate-400 text-sm">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent"></div>
                <p>Registering biometric details on database...</p>
              </div>
            ) : modelTraining ? (
              <div className="py-12 flex flex-col justify-center items-center gap-3 text-slate-400 text-sm">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-500 border-t-transparent"></div>
                <p>Retraining AI Model on microservice...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <CameraCapture 
                  mode="registration" 
                  targetCount={10} 
                  onComplete={handleFaceCaptureComplete} 
                />

                <div className="flex gap-3 justify-end pt-4 border-t border-slate-800">
                  <button
                    onClick={handleTrainModel}
                    className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white transition"
                  >
                    Retrain Recognition Model
                  </button>
                  <button
                    onClick={() => setFaceModalOpen(false)}
                    className="rounded-xl bg-slate-800 px-5 py-2.5 text-xs font-semibold text-slate-350 hover:text-white transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageStudents;
