import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, X, AlertCircle, CheckCircle } from 'lucide-react';

const ManageSubjects = () => {
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);

  // Form Field States
  const [formData, setFormData] = useState({
    subjectCode: '',
    subjectName: '',
    department: 'Computer Science',
    semester: '1',
    teacher: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const subRes = await axios.get('/subjects');
      setSubjects(subRes.data);

      const teachRes = await axios.get('/teachers');
      setTeachers(teachRes.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch subjects and teacher lists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openAddModal = () => {
    setEditMode(false);
    setSelectedSubjectId(null);
    setFormData({
      subjectCode: '',
      subjectName: '',
      department: 'Computer Science',
      semester: '1',
      teacher: ''
    });
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const openEditModal = (sub) => {
    setEditMode(true);
    setSelectedSubjectId(sub._id);
    setFormData({
      subjectCode: sub.subjectCode,
      subjectName: sub.subjectName,
      department: sub.department,
      semester: sub.semester.toString(),
      teacher: sub.teacher?._id || ''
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

    if (!formData.subjectCode || !formData.subjectName || !formData.department || !formData.semester) {
      setError('Please fill in all required fields.');
      return;
    }

    try {
      if (editMode) {
        await axios.put(`/subjects/${selectedSubjectId}`, formData);
        setSuccess('Subject settings updated successfully!');
      } else {
        await axios.post('/subjects', formData);
        setSuccess('Subject created successfully!');
      }

      setTimeout(() => {
        setModalOpen(false);
        fetchData();
      }, 1000);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Server error saving subject configurations.');
    }
  };

  const handleDeleteSubject = async (subjectId, name) => {
    if (!window.confirm(`Are you sure you want to delete subject ${name}? This will invalidate any related active attendance sessions.`)) return;

    try {
      await axios.delete(`/subjects/${subjectId}`);
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Failed to delete subject.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header toolbar */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Subjects Registry</h1>
          <p className="text-sm text-slate-400">Total course subjects configured: {subjects.length}</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
        >
          <Plus className="h-5 w-5" /> Add Subject
        </button>
      </div>

      {/* Main Grid */}
      <div className="glass-card rounded-2xl overflow-hidden border border-slate-800">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
          </div>
        ) : subjects.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            No subjects configured in the catalog yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-900/30">
                  <th className="p-4">Subject Code</th>
                  <th className="p-4">Subject Name</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Semester</th>
                  <th className="p-4">Assigned Instructor</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-sm">
                {subjects.map((sub) => (
                  <tr key={sub._id} className="hover:bg-slate-900/20">
                    <td className="p-4 font-mono font-semibold text-slate-350">{sub.subjectCode}</td>
                    <td className="p-4 font-semibold text-white">{sub.subjectName}</td>
                    <td className="p-4 text-slate-300">{sub.department}</td>
                    <td className="p-4 font-medium text-slate-350">Semester {sub.semester}</td>
                    <td className="p-4 font-medium text-slate-400">
                      {sub.teacher ? (
                        <span className="text-slate-200">{sub.teacher.name}</span>
                      ) : (
                        <span className="text-amber-500/80 italic text-xs">Unassigned</span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2.5">
                        <button
                          onClick={() => openEditModal(sub)}
                          title="Edit Subject"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-brand-500 text-slate-400 hover:text-brand-400"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteSubject(sub._id, sub.subjectName)}
                          title="Delete Subject"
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
      </div>

      {/* CRUD Form Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-lg">
                {editMode ? 'Modify Subject Config' : 'Configure New Subject'}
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

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Subject Code *</label>
                <input
                  type="text"
                  name="subjectCode"
                  value={formData.subjectCode}
                  onChange={handleInputChange}
                  required
                  placeholder="e.g. CS301"
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Subject Name *</label>
                <input
                  type="text"
                  name="subjectName"
                  value={formData.subjectName}
                  onChange={handleInputChange}
                  required
                  placeholder="Data Structures"
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Assign Instructor</label>
                <select
                  name="teacher"
                  value={formData.teacher}
                  onChange={handleInputChange}
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                >
                  <option value="">-- Leave Unassigned --</option>
                  {teachers.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} ({t.teacherId})
                    </option>
                  ))}
                </select>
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
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageSubjects;
