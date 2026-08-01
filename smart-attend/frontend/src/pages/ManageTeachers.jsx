import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, X, AlertCircle, CheckCircle } from 'lucide-react';

const ManageTeachers = () => {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);

  // Form Field States
  const [formData, setFormData] = useState({
    teacherId: '',
    name: '',
    email: '',
    phone: '',
    department: 'Computer Science',
    password: ''
  });

  const fetchTeachers = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/teachers');
      setTeachers(response.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch teachers registry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  const openAddModal = () => {
    setEditMode(false);
    setSelectedTeacherId(null);
    setFormData({
      teacherId: '',
      name: '',
      email: '',
      phone: '',
      department: 'Computer Science',
      password: ''
    });
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const openEditModal = (teacher) => {
    setEditMode(true);
    setSelectedTeacherId(teacher._id);
    setFormData({
      teacherId: teacher.teacherId,
      name: teacher.name,
      email: teacher.email,
      phone: teacher.phone || '',
      department: teacher.department,
      password: ''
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

    if (!formData.teacherId || !formData.name || !formData.email || !formData.department) {
      setError('Please fill in all required fields.');
      return;
    }

    try {
      if (editMode) {
        await axios.put(`/teachers/${selectedTeacherId}`, formData);
        setSuccess('Teacher details updated successfully!');
      } else {
        await axios.post('/teachers', formData);
        setSuccess('Teacher registered and credentials generated successfully!');
      }

      setTimeout(() => {
        setModalOpen(false);
        fetchTeachers();
      }, 1000);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Server error saving teacher record.');
    }
  };

  const handleDeleteTeacher = async (teacherId, name) => {
    if (!window.confirm(`Are you sure you want to delete teacher ${name}? This will delete their teaching credentials and subjects allocations.`)) return;

    try {
      await axios.delete(`/teachers/${teacherId}`);
      fetchTeachers();
    } catch (err) {
      console.error(err);
      alert('Failed to delete teacher.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header toolbar */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Instructors Registry</h1>
          <p className="text-sm text-slate-400">Total registered college faculty: {teachers.length}</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
        >
          <Plus className="h-5 w-5" /> Add Faculty
        </button>
      </div>

      {/* Main Grid */}
      <div className="glass-card rounded-2xl overflow-hidden border border-slate-800">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
          </div>
        ) : teachers.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            No instructors registered in the college yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-900/30">
                  <th className="p-4">Faculty ID</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-sm">
                {teachers.map((teacher) => (
                  <tr key={teacher._id} className="hover:bg-slate-900/20">
                    <td className="p-4 font-mono font-semibold text-slate-350">{teacher.teacherId}</td>
                    <td className="p-4 font-semibold text-white">{teacher.name}</td>
                    <td className="p-4 font-mono text-slate-400">{teacher.email}</td>
                    <td className="p-4 text-slate-300">{teacher.department}</td>
                    <td className="p-4 font-mono text-slate-400">{teacher.phone || 'N/A'}</td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2.5">
                        <button
                          onClick={() => openEditModal(teacher)}
                          title="Edit Teacher"
                          className="p-1.5 rounded-lg border border-slate-800 hover:border-brand-500 text-slate-400 hover:text-brand-400"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteTeacher(teacher._id, teacher.name)}
                          title="Delete Teacher"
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
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-lg">
                {editMode ? 'Modify Faculty Record' : 'Register New Faculty'}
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
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Faculty ID *</label>
                <input
                  type="text"
                  name="teacherId"
                  value={formData.teacherId}
                  onChange={handleInputChange}
                  required
                  placeholder="e.g. T001"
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
                  placeholder="Dr. Alan Turing"
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Email Address *</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  placeholder="turing@college.edu"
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
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Phone</label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="9876543210"
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3.5 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Password</label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder={editMode ? 'Leave blank to keep current' : 'Default is teacher123'}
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
                  Save Faculty
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageTeachers;
