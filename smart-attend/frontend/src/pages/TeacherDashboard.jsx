import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { getCurrentLocation } from '../utils/getCurrentLocation';
import {
  Play,
  StopCircle,
  Users,
  CheckCircle,
  Clock,
  BookOpen,
  UserCheck,
  Calendar,
  AlertCircle,
  Camera,
  Scan,
  X
} from 'lucide-react';
import CameraCapture from '../components/CameraCapture';

const TeacherDashboard = () => {
  const { user } = useAuth();
  
  // Tab control: 'qr' or 'manual'
  const [activeTab, setActiveTab] = useState('qr');
  
  // Data lists
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  
  // QR session state
  const [sessionForm, setSessionForm] = useState({
    subjectId: '',
    class: '',
    section: '',
    duration: '5',
    mode: 'QR',
    allowedRadiusMeters: '50',
    qrRotationSeconds: '30'
  });
  const [activeSession, setActiveSession] = useState(null);
  const [presentStudents, setPresentStudents] = useState([]);
  const [timeLeft, setTimeLeft] = useState(0); // in seconds
  const [currentQrToken, setCurrentQrToken] = useState('');
  const [qrRefreshLeft, setQrRefreshLeft] = useState(0);
  const [teacherLocationStatus, setTeacherLocationStatus] = useState('');
  
  // Manual attendance state
  const [manualForm, setManualForm] = useState({
    subjectId: '',
    class: '',
    section: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [manualStudents, setManualStudents] = useState([]);
  const [manualMessage, setManualMessage] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  // Face Recognition tab states
  const [faceRecognizing, setFaceRecognizing] = useState(false);
  const [lastFaceMatch, setLastFaceMatch] = useState(null);
  const [faceScanStatus, setFaceScanStatus] = useState('Waiting for frames...');

  // Teacher-side QR Scanner states
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [qrScanError, setQrScanError] = useState('');
  const [qrScanSuccess, setQrScanSuccess] = useState('');
  const [qrScanning, setQrScanning] = useState(false);

  // Handle QR Camera scanning for student personal QRs
  useEffect(() => {
    let html5QrcodeScanner = null;
    
    if (qrScannerOpen && activeSession) {
      setTimeout(() => {
        const qrContainer = document.getElementById('teacher-qr-reader');
        if (qrContainer) {
          html5QrcodeScanner = new Html5QrcodeScanner(
            'teacher-qr-reader',
            { fps: 10, qrbox: { width: 250, height: 250 } },
            false
          );
          
          html5QrcodeScanner.render(
            async (decodedText) => {
              if (decodedText.startsWith('ST-TOKEN-')) {
                const studentId = decodedText.replace('ST-TOKEN-', '');
                html5QrcodeScanner.clear();
                submitStudentQRCheckin(studentId);
              } else {
                setQrScanError('Invalid student QR token format.');
              }
            },
            (err) => {
              // Ignore frame errors
            }
          );
        }
      }, 300);
    }

    return () => {
      if (html5QrcodeScanner) {
        try {
          html5QrcodeScanner.clear().catch(err => console.log('Scanner cleanup warning:', err));
        } catch (e) {
          console.log(e);
        }
      }
    };
  }, [qrScannerOpen, activeSession]);

  const submitStudentQRCheckin = async (studentId) => {
    setQrScanning(true);
    setQrScanError('');
    setQrScanSuccess('');
    try {
      const response = await axios.post('/attendance/face', {
        studentId,
        sessionId: activeSession._id,
        method: 'QR',
        confidenceScore: 100
      });
      setQrScanSuccess(`Successfully marked present: ${response.data.attendance?.student?.name || studentId}`);
    } catch (err) {
      console.error('Teacher QR scan checkin error:', err);
      setQrScanError(err.response?.data?.message || 'Failed to verify and check-in student.');
    } finally {
      setQrScanning(false);
    }
  };

  const socketRef = useRef(null);
  const timerRef = useRef(null);

  const handleFaceFrameScan = async (base64Frame) => {
    if (!activeSession || faceRecognizing) return;

    setFaceRecognizing(true);
    setFaceScanStatus('Analyzing frame...');
    try {
      const recogRes = await axios.post('/face/recognize', { image: base64Frame });
      
      if (recogRes.data.success && recogRes.data.recognized) {
        const { studentId, confidence } = recogRes.data;
        setFaceScanStatus(`Detected student ID: ${studentId} (${confidence.toFixed(1)}%)`);

        // Check if student is already in list
        if (presentStudents.some(att => att.student?.studentId === studentId)) {
          setFaceScanStatus(`Student ${studentId} is already marked present.`);
          setFaceRecognizing(false);
          return;
        }

        // Mark attendance under active session
        try {
          const markRes = await axios.post('/attendance/face', {
            studentId,
            sessionId: activeSession._id,
            confidenceScore: confidence
          });

          const markedName = markRes.data.attendance?.student?.name || studentId;
          setLastFaceMatch({
            studentId,
            name: markedName,
            confidence
          });
          setFaceScanStatus(`Successfully marked: ${markedName}`);
        } catch (markErr) {
          setFaceScanStatus(markErr.response?.data?.message || 'Error marking attendance record');
        }
      } else {
        setFaceScanStatus(recogRes.data.message || 'No registered face matched.');
      }
    } catch (err) {
      console.error('Face recognition error:', err);
      const errMsg = err.response?.data?.message || 'Scan failed (AI microservice offline)';
      setFaceScanStatus(errMsg);
    } finally {
      setTimeout(() => {
        setFaceRecognizing(false);
      }, 1000);
    }
  };

  // Initialize: Load teacher's subjects and available courses
  useEffect(() => {
    const initDashboard = async () => {
      if (!user?.referenceId?._id) return;
      setLoading(true);
      setError('');
      try {
        const response = await axios.get(`/subjects/teacher/${user.referenceId._id}`);
        setSubjects(response.data);
        if (response.data.length > 0) {
          setSessionForm(prev => ({ ...prev, subjectId: response.data[0]._id }));
          setManualForm(prev => ({ ...prev, subjectId: response.data[0]._id }));
        }

        // Check if there's already an active QR session for this teacher
        const activeRes = await axios.get('/attendance/active');
        const myActive = activeRes.data.find(s => s.teacher._id === user.referenceId._id);
        if (myActive) {
          setActiveSession(myActive);
          // Fetch already marked students
          const attRes = await axios.get(`/attendance/session/${myActive._id}/attendance`);
          setPresentStudents(attRes.data);
        }
      } catch (err) {
        console.error('Failed to load teacher dashboard:', err);
        setError('Failed to load classroom courses data.');
      } finally {
        setLoading(false);
      }
    };

    initDashboard();
  }, [user]);

  // Set up live Socket.IO listener for active session updates
  useEffect(() => {
    if (activeSession) {
      // Connect to Socket.IO Server
      const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
      socketRef.current = io(socketUrl, {
        withCredentials: true
      });

      socketRef.current.emit('joinSession', activeSession._id);

      socketRef.current.on('studentCheckedIn', (newAttendance) => {
        setPresentStudents((prev) => {
          // Avoid duplicate updates on socket latency
          if (prev.some((a) => a._id === newAttendance._id)) return prev;
          return [newAttendance, ...prev];
        });
      });
      socketRef.current.on('attendance:marked', (newAttendance) => {
        setPresentStudents((prev) => {
          if (prev.some((a) => a._id === newAttendance._id)) return prev;
          return [newAttendance, ...prev];
        });
      });

      // Expiry countdown timer math
      const expiry = new Date(activeSession.expiryTime).getTime();
      const interval = setInterval(() => {
        const now = new Date().getTime();
        const diff = Math.max(0, Math.round((expiry - now) / 1000));
        setTimeLeft(diff);
        
        if (diff <= 0) {
          clearInterval(interval);
          setActiveSession(prev => prev ? { ...prev, status: 'expired' } : null);
        }
      }, 1000);

      timerRef.current = interval;
    }

    return () => {
      if (socketRef.current) {
        if (activeSession) {
          socketRef.current.emit('leaveSession', activeSession._id);
        }
        socketRef.current.disconnect();
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [activeSession]);

  useEffect(() => {
    if (!activeSession) {
      setCurrentQrToken('');
      setQrRefreshLeft(0);
      return;
    }

    let cancelled = false;
    let interval = null;

    const refreshQr = async () => {
      try {
        const response = await axios.get(`/attendance/session/${activeSession._id}/qr-token`);
        if (cancelled) return;
        setCurrentQrToken(response.data.qrToken);
        const expiresAt = new Date(response.data.expiresAt).getTime();
        setQrRefreshLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
      } catch (err) {
        console.error('QR rotation failed:', err);
      }
    };

    refreshQr();
    interval = setInterval(() => {
      setQrRefreshLeft((left) => {
        if (left <= 1) {
          refreshQr();
          return 0;
        }
        return left - 1;
      });
    }, 1000);

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [activeSession]);

  // Handle Starting QR Session
  const handleStartQR = async (e) => {
    e.preventDefault();
    if (!sessionForm.subjectId || !sessionForm.class || !sessionForm.section) {
      setError('Please select all session settings.');
      return;
    }

    setActionLoading(true);
    setError('');
    try {
      setTeacherLocationStatus('Requesting precise classroom location...');
      const location = await getCurrentLocation();
      setTeacherLocationStatus(`Location captured with ${Math.round(location.accuracy)}m accuracy.`);
      const response = await axios.post('/attendance/session', {
        ...sessionForm,
        teacherLatitude: location.latitude,
        teacherLongitude: location.longitude,
        teacherAccuracy: location.accuracy
      });
      setActiveSession(response.data);
      setCurrentQrToken(response.data.qrToken);
      setPresentStudents([]);
      // Expiry calculation
      const exp = new Date(response.data.expiryTime).getTime();
      const now = new Date().getTime();
      setTimeLeft(Math.max(0, Math.round((exp - now) / 1000)));
    } catch (err) {
      console.error(err);
      setError(err.message || err.response?.data?.message || 'Failed to start session. Check parameters.');
    } finally {
      setActionLoading(false);
    }
  };

  // Close session manually
  const handleCloseSession = async () => {
    if (!activeSession) return;
    setActionLoading(true);
    try {
      await axios.put(`/attendance/session/${activeSession._id}/close`);
      setActiveSession(null);
      setPresentStudents([]);
    } catch (err) {
      setError('Failed to close session.');
    } finally {
      setActionLoading(false);
    }
  };

  // Manual Attendance: Query students by Class & Section
  const queryManualStudents = async () => {
    if (!manualForm.class || !manualForm.section) {
      setManualMessage('Select Class and Section to view students.');
      return;
    }
    setActionLoading(true);
    setManualMessage('');
    try {
      // Find all students matching course and section
      const res = await axios.get('/students', {
        params: {
          course: manualForm.class,
          section: manualForm.section,
          limit: 100
        }
      });
      
      if (res.data.students.length === 0) {
        setManualStudents([]);
        setManualMessage('No students found in this class.');
      } else {
        // Fetch any existing attendance logs for this subject & day to pre-populate checkbox values
        // If not found, defaults to present (checked)
        const day = new Date(manualForm.date);
        const start = new Date(day.setHours(0, 0, 0, 0));
        const end = new Date(day.setHours(23, 59, 59, 999));
        
        // Loop students and create default states
        const populatedList = res.data.students.map(std => ({
          studentId: std._id,
          name: std.name,
          rollNumber: std.rollNumber,
          status: 'present' // default to present
        }));

        setManualStudents(populatedList);
      }
    } catch (err) {
      console.error(err);
      setManualMessage('Error loading students list.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckboxChange = (studentId) => {
    setManualStudents((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, status: s.status === 'present' ? 'absent' : 'present' } : s))
    );
  };

  const setAllStatus = (statusValue) => {
    setManualStudents((prev) => prev.map((s) => ({ ...s, status: statusValue })));
  };

  // Save manual attendance list on backend
  const handleSaveManual = async () => {
    setActionLoading(true);
    setManualMessage('');
    try {
      await axios.post('/attendance/manual', {
        subjectId: manualForm.subjectId,
        class: manualForm.class,
        section: manualForm.section,
        date: manualForm.date,
        studentsList: manualStudents
      });
      setManualMessage('Attendance logs saved successfully!');
      setManualStudents([]);
    } catch (err) {
      console.error(err);
      setManualMessage('Failed to save manual attendance.');
    } finally {
      setActionLoading(false);
    }
  };

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Info */}
      <div>
        <h1 className="text-2xl font-bold text-white">Teacher Attendance Manager</h1>
        <p className="text-sm text-slate-400">
          Department: <span className="text-slate-300">{user.referenceId?.department}</span>
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab('qr')}
          className={`px-6 py-3 font-semibold text-sm transition-all border-b-2 ${
            activeTab === 'qr' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          QR Attendance Session
        </button>
        <button
          onClick={() => setActiveTab('face')}
          className={`px-6 py-3 font-semibold text-sm transition-all border-b-2 ${
            activeTab === 'face' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Face Recognition Scanner
        </button>
        <button
          onClick={() => setActiveTab('manual')}
          className={`px-6 py-3 font-semibold text-sm transition-all border-b-2 ${
            activeTab === 'manual' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Manual Register Marking
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-sm text-rose-400">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* --- TAB 1: QR ATTENDANCE SESSIONS --- */}
      {activeTab === 'qr' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
          {/* Create Session Form */}
          <div className="glow-card rounded-2xl p-6 lg:col-span-1">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Start New QR Session</h3>
            <form onSubmit={handleStartQR} className="space-y-5">
              {/* Select Subject */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Subject</label>
                <select
                  value={sessionForm.subjectId}
                  onChange={(e) => setSessionForm({ ...sessionForm, subjectId: e.target.value })}
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                >
                  {subjects.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      {sub.subjectCode} - {sub.subjectName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Course Class */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Class (e.g. B.Tech CSE)</label>
                <input
                  type="text"
                  placeholder="e.g. B.Tech CSE"
                  value={sessionForm.class}
                  onChange={(e) => setSessionForm({ ...sessionForm, class: e.target.value })}
                  required
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white placeholder-slate-600 sm:text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              {/* Section input */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Section</label>
                <input
                  type="text"
                  placeholder="e.g. A"
                  value={sessionForm.section}
                  onChange={(e) => setSessionForm({ ...sessionForm, section: e.target.value })}
                  required
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white placeholder-slate-600 sm:text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>

              {/* Attendance Mode Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Attendance Mode
                </label>
                <select
                  value={sessionForm.mode}
                  onChange={(e) => setSessionForm({ ...sessionForm, mode: e.target.value })}
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                >
                  <option value="QR">Normal Mode (QR Code scan)</option>
                  <option value="FACE">Biometric Mode (Face Recognition)</option>
                  <option value="FACE + QR">Secure Mode (Face + QR + Liveness)</option>
                  <option value="MANUAL">Manual Mode (Register Checklist)</option>
                </select>
              </div>

              {/* Duration Slider */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Session Expiration: {sessionForm.duration} mins
                </label>
                <select
                  value={sessionForm.duration}
                  onChange={(e) => setSessionForm({ ...sessionForm, duration: e.target.value })}
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                >
                  <option value="1">1 Minute (Testing)</option>
                  <option value="5">5 Minutes</option>
                  <option value="10">10 Minutes</option>
                  <option value="15">15 Minutes</option>
                  <option value="30">30 Minutes</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Radius: {sessionForm.allowedRadiusMeters}m
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="200"
                    step="10"
                    value={sessionForm.allowedRadiusMeters}
                    onChange={(e) => setSessionForm({ ...sessionForm, allowedRadiusMeters: e.target.value })}
                    className="w-full accent-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    QR TTL
                  </label>
                  <select
                    value={sessionForm.qrRotationSeconds}
                    onChange={(e) => setSessionForm({ ...sessionForm, qrRotationSeconds: e.target.value })}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 px-3 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  >
                    <option value="15">15 sec</option>
                    <option value="20">20 sec</option>
                    <option value="30">30 sec</option>
                  </select>
                </div>
              </div>

              {teacherLocationStatus && (
                <p className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-sky-300">
                  {teacherLocationStatus}
                </p>
              )}

              <button
                type="submit"
                disabled={actionLoading || activeSession}
                className="flex w-full justify-center items-center gap-2 rounded-xl bg-brand-600 py-3.5 px-4 text-sm font-semibold text-white shadow-lg shadow-brand-500/20 hover:bg-brand-500 transition-colors disabled:opacity-50"
              >
                <Play className="h-4 w-4" /> Start QR Session
              </button>
            </form>
          </div>

          {/* Active QR Code Display Panel */}
          <div className="glow-card rounded-2xl p-6 lg:col-span-2 space-y-6">
            {!activeSession ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-center">
                <Clock className="h-12 w-12 text-slate-700 mb-3 animate-pulse" />
                <p className="font-semibold text-slate-400">No active QR attendance session running</p>
                <p className="text-xs max-w-xs mt-1">Select a subject and class configurations to launch a new secure session.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* QR Display Column */}
                <div className="flex flex-col items-center justify-center text-center space-y-4">
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xl inline-block">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(currentQrToken || activeSession.qrToken)}`}
                      alt="Session QR Code"
                      className="h-48 w-48"
                    />
                  </div>
                  
                  {/* Countdown Timer */}
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500 uppercase tracking-widest">Session Countdown</p>
                    <p className={`text-4xl font-extrabold font-mono tracking-wider ${timeLeft < 30 ? 'text-rose-500 animate-pulse' : 'text-emerald-400'}`}>
                      {timeLeft > 0 ? formatTimer(timeLeft) : 'EXPIRED'}
                    </p>
                    <p className="text-xs font-mono text-sky-300">
                      QR refreshes in {qrRefreshLeft}s
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Radius {activeSession.allowedRadiusMeters || 50}m
                      {activeSession.location?.accuracy ? ` | GPS +/-${Math.round(activeSession.location.accuracy)}m` : ''}
                    </p>
                  </div>

                  <div className="flex gap-2 w-full max-w-[220px]">
                    <button
                      onClick={handleCloseSession}
                      disabled={actionLoading}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 py-2 px-3 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 hover:text-white transition-all active:scale-95"
                    >
                      <StopCircle className="h-4 w-4" /> End Session
                    </button>
                    <button
                      onClick={() => {
                        setQrScanError('');
                        setQrScanSuccess('');
                        setQrScannerOpen(true);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-brand-500/10 border border-brand-500/20 py-2 px-3 text-xs font-semibold text-brand-400 hover:bg-brand-500 hover:text-white transition-all active:scale-95"
                    >
                      <Scan className="h-4.5 w-4.5" /> Scan QR
                    </button>
                  </div>
                </div>

                {/* Live check-ins list column */}
                <div className="space-y-4 flex flex-col h-96">
                  {/* Summary labels */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h4 className="font-bold text-white text-base">{activeSession.subject?.subjectName}</h4>
                      <p className="text-xs text-slate-400">Class: {activeSession.class} ({activeSession.section})</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-500 uppercase">Present Count</p>
                      <p className="text-2xl font-black text-brand-400">{presentStudents.length}</p>
                    </div>
                  </div>

                  {/* Manual testing helper */}
                  <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800 text-[10px] space-y-1 font-mono text-slate-400">
                    <p className="text-slate-500 uppercase font-bold">Manual Testing Token Text:</p>
                    <textarea
                      readOnly
                      onClick={(e) => e.target.select()}
                      value={currentQrToken || activeSession.qrToken}
                      className="w-full bg-slate-900 border border-slate-800 text-white rounded p-1 h-12 text-[10px] select-all cursor-pointer font-mono outline-none resize-none"
                    />
                  </div>

                  {/* Checked-in Students Feed */}
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Recent Activity</p>
                    {presentStudents.length === 0 ? (
                      <div className="h-32 flex items-center justify-center text-xs text-slate-600 border border-dashed border-slate-800 rounded-xl">
                        Waiting for students to check in...
                      </div>
                    ) : (
                      presentStudents.map((att) => (
                        <div
                          key={att._id}
                          className="flex items-center justify-between px-4 py-2.5 bg-slate-900/60 border border-slate-850 rounded-xl text-xs hover:border-slate-800"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="h-6 w-6 rounded-full bg-brand-500/10 text-brand-400 flex items-center justify-center font-bold">
                              <UserCheck className="h-3.5 w-3.5" />
                            </div>
                            <div>
                              <p className="font-semibold text-white">{att.student?.name}</p>
                              <p className="text-[10px] text-slate-500 font-mono">{att.student?.rollNumber}</p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] font-mono text-slate-500">{att.time}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-1 ${
                              att.method === 'FACE' ? 'bg-emerald-500/10 text-emerald-450 border border-emerald-500/20' :
                              att.method === 'MANUAL' ? 'bg-amber-500/10 text-amber-450 border border-amber-500/20' :
                              'bg-sky-500/10 text-sky-450 border border-sky-500/20'
                            }`}>
                              {att.method} {att.confidenceScore ? `(${att.confidenceScore.toFixed(0)}%)` : ''}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB 1.5: FACE RECOGNITION ATTENDANCE SESSIONS --- */}
      {activeTab === 'face' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
          {/* Create Session Form */}
          <div className="glow-card rounded-2xl p-6 lg:col-span-1">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Start Face Recognition</h3>
            {!activeSession ? (
              <form onSubmit={handleStartQR} className="space-y-5">
                {/* Select Subject */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Subject</label>
                  <select
                    value={sessionForm.subjectId}
                    onChange={(e) => setSessionForm({ ...sessionForm, subjectId: e.target.value })}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  >
                    {subjects.map((sub) => (
                      <option key={sub._id} value={sub._id}>
                        {sub.subjectCode} - {sub.subjectName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Course Class */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Class (e.g. B.Tech CSE)</label>
                  <input
                    type="text"
                    placeholder="e.g. B.Tech CSE"
                    value={sessionForm.class}
                    onChange={(e) => setSessionForm({ ...sessionForm, class: e.target.value })}
                    required
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white placeholder-slate-600 sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>

                {/* Section input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Section</label>
                  <input
                    type="text"
                    placeholder="e.g. A"
                    value={sessionForm.section}
                    onChange={(e) => setSessionForm({ ...sessionForm, section: e.target.value })}
                    required
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white placeholder-slate-600 sm:text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>

                {/* Duration */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Session Expiration: {sessionForm.duration} mins
                  </label>
                  <select
                    value={sessionForm.duration}
                    onChange={(e) => setSessionForm({ ...sessionForm, duration: e.target.value })}
                    className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
                  >
                    <option value="1">1 Minute (Testing)</option>
                    <option value="5">5 Minutes</option>
                    <option value="10">10 Minutes</option>
                    <option value="15">15 Minutes</option>
                    <option value="30">30 Minutes</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex w-full justify-center items-center gap-2 rounded-xl bg-emerald-600 py-3.5 px-4 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-500 transition-colors disabled:opacity-50"
                >
                  <Camera className="h-4 w-4" /> Start Recognition Session
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Active Classroom Configurations</p>
                  <h4 className="font-bold text-white">{activeSession.subject?.subjectName}</h4>
                  <p className="text-xs text-slate-300 font-mono">Class: {activeSession.class} - Sec {activeSession.section}</p>
                </div>

                <div className="space-y-1 py-2 text-center bg-slate-950/20 border border-slate-850 rounded-xl">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider">Remaining Time</p>
                  <p className={`text-xl font-bold font-mono ${timeLeft < 30 ? 'text-rose-500 animate-pulse' : 'text-emerald-400'}`}>
                    {timeLeft > 0 ? formatTimer(timeLeft) : 'EXPIRED'}
                  </p>
                </div>

                <button
                  onClick={handleCloseSession}
                  disabled={actionLoading}
                  className="flex w-full justify-center items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 py-3 px-4 text-sm font-semibold text-rose-400 hover:bg-rose-500 hover:text-white transition-all"
                >
                  <StopCircle className="h-4 w-4" /> Close Session
                </button>
              </div>
            )}
          </div>

          {/* Active Camera Recognizer Display Panel */}
          <div className="glow-card rounded-2xl p-6 lg:col-span-2 space-y-6">
            {!activeSession ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-center">
                <Camera className="h-12 w-12 text-slate-700 mb-3 animate-pulse" />
                <p className="font-semibold text-slate-400">No active attendance session running</p>
                <p className="text-xs max-w-xs mt-1">Start a session using the settings on the left to activate the Face Recognition scanning video feed.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Camera feed column */}
                <div className="space-y-4">
                  <CameraCapture 
                    mode="scanner" 
                    intervalMs={1500} 
                    onScan={handleFaceFrameScan} 
                  />

                  {/* Status Indicator log */}
                  <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800 text-center font-mono space-y-1">
                    <p className="text-[9px] text-slate-500 uppercase tracking-wider">Live AI Feed Status</p>
                    <p className={`text-xs font-semibold ${
                      faceScanStatus.includes('Success') || faceScanStatus.includes('Marked') ? 'text-emerald-400' :
                      faceScanStatus.includes('offline') || faceScanStatus.includes('failed') ? 'text-rose-400' :
                      'text-sky-400'
                    }`}>
                      {faceScanStatus}
                    </p>
                  </div>

                  {/* Last Match preview card */}
                  {lastFaceMatch && (
                    <div className="bg-emerald-950/20 border border-emerald-900/40 rounded-xl p-4 flex items-center gap-3 animate-fade-in">
                      <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400">
                        <CheckCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest">Last Recognized Match</p>
                        <p className="font-bold text-white text-sm">{lastFaceMatch.name}</p>
                        <p className="text-xs text-slate-400 font-mono">ID: {lastFaceMatch.studentId} • Confidence: {lastFaceMatch.confidence.toFixed(1)}%</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Checked-in list column */}
                <div className="space-y-4 flex flex-col h-[400px]">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h4 className="font-bold text-white text-base">Live Activity logs</h4>
                      <p className="text-xs text-slate-400">Class: {activeSession.class} ({activeSession.section})</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-slate-500 uppercase">Present Count</p>
                      <p className="text-2xl font-black text-brand-400">{presentStudents.length}</p>
                    </div>
                  </div>

                  {/* Checked-in Feed */}
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {presentStudents.length === 0 ? (
                      <div className="h-32 flex items-center justify-center text-xs text-slate-600 border border-dashed border-slate-800 rounded-xl">
                        Waiting for students to check in...
                      </div>
                    ) : (
                      presentStudents.map((att) => (
                        <div
                          key={att._id}
                          className="flex items-center justify-between px-4 py-2.5 bg-slate-900/60 border border-slate-850 rounded-xl text-xs hover:border-slate-800"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="h-6 w-6 rounded-full bg-brand-500/10 text-brand-400 flex items-center justify-center font-bold">
                              <UserCheck className="h-3.5 w-3.5" />
                            </div>
                            <div>
                              <p className="font-semibold text-white">{att.student?.name}</p>
                              <p className="text-[10px] text-slate-500 font-mono">{att.student?.rollNumber}</p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] font-mono text-slate-500">{att.time}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-1 ${
                              att.method === 'FACE' ? 'bg-emerald-500/10 text-emerald-450 border border-emerald-500/20' :
                              att.method === 'MANUAL' ? 'bg-amber-500/10 text-amber-450 border border-amber-500/20' :
                              'bg-sky-500/10 text-sky-450 border border-sky-500/20'
                            }`}>
                              {att.method} {att.confidenceScore ? `(${att.confidenceScore.toFixed(0)}%)` : ''}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB 2: MANUAL REGISTER ATTENDANCE --- */}
      {activeTab === 'manual' && (
        <div className="glow-card rounded-2xl p-6 space-y-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Class Roll Register Call</h3>
          
          {/* Filters Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Subject</label>
              <select
                value={manualForm.subjectId}
                onChange={(e) => setManualForm({ ...manualForm, subjectId: e.target.value })}
                className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
              >
                {subjects.map((sub) => (
                  <option key={sub._id} value={sub._id}>
                    {sub.subjectCode} - {sub.subjectName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Class (e.g. B.Tech CSE)</label>
              <input
                type="text"
                placeholder="e.g. B.Tech CSE"
                value={manualForm.class}
                onChange={(e) => setManualForm({ ...manualForm, class: e.target.value })}
                className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white placeholder-slate-600 sm:text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Section</label>
              <input
                type="text"
                placeholder="e.g. A"
                value={manualForm.section}
                onChange={(e) => setManualForm({ ...manualForm, section: e.target.value })}
                className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3 px-4 text-white placeholder-slate-600 sm:text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="date"
                value={manualForm.date}
                onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                className="block flex-1 rounded-xl border border-slate-800 bg-slate-950 py-3 px-3 text-white sm:text-sm focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={queryManualStudents}
                disabled={actionLoading}
                className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-500 transition-colors shrink-0 disabled:opacity-50"
              >
                Load List
              </button>
            </div>
          </div>

          {manualMessage && (
            <div className="rounded-xl bg-slate-800/80 border border-slate-700/60 p-4 text-sm text-brand-300">
              {manualMessage}
            </div>
          )}

          {/* Student roll list sheet */}
          {manualStudents.length > 0 && (
            <div className="space-y-6">
              {/* Mark All presets toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="text-xs text-slate-400">
                  Loaded <span className="font-semibold text-white">{manualStudents.length}</span> students. Mark presence and click Save below.
                </div>
                <div className="flex gap-2 text-xs">
                  <button
                    onClick={() => setAllStatus('present')}
                    className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-emerald-400 hover:bg-emerald-500/5"
                  >
                    Mark All Present
                  </button>
                  <button
                    onClick={() => setAllStatus('absent')}
                    className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 text-rose-400 hover:bg-rose-500/5"
                  >
                    Mark All Absent
                  </button>
                </div>
              </div>

              {/* Grid or Table listing students */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-400">
                      <th className="pb-3">Present?</th>
                      <th className="pb-3">Student Name</th>
                      <th className="pb-3">Roll Number</th>
                      <th className="pb-3 text-right">Action State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-sm">
                    {manualStudents.map((student) => (
                      <tr
                        key={student.studentId}
                        onClick={() => handleCheckboxChange(student.studentId)}
                        className="group hover:bg-slate-900/35 transition-colors cursor-pointer select-none"
                      >
                        <td className="py-3">
                          <input
                            type="checkbox"
                            checked={student.status === 'present'}
                            onChange={() => {}} // handled by row onClick
                            className="h-4 w-4 rounded border-slate-800 text-brand-600 focus:ring-brand-500 focus:ring-offset-slate-900 bg-slate-950"
                          />
                        </td>
                        <td className="py-3 font-medium text-white">{student.name}</td>
                        <td className="py-3 text-slate-400 font-mono">{student.rollNumber}</td>
                        <td className="py-3 text-right">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold leading-5 ${
                              student.status === 'present'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            }`}
                          >
                            {student.status.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleSaveManual}
                  disabled={actionLoading}
                  className="rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500 transition-colors disabled:opacity-50"
                >
                  Save Attendance register
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Teacher-side Student QR Scanner Modal */}
      {qrScannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-brand-400">
                <Scan className="h-5 w-5" />
                <h3 className="font-bold text-white">Scan Student Personal QR</h3>
              </div>
              <button 
                onClick={() => setQrScannerOpen(false)} 
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {qrScanError && (
              <div className="flex items-start gap-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-sm text-rose-400">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{qrScanError}</span>
              </div>
            )}

            {qrScanSuccess && (
              <div className="flex items-start gap-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-sm text-emerald-400">
                <CheckCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{qrScanSuccess}</span>
              </div>
            )}

            <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center relative min-h-[250px]">
              {qrScanning && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/80">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
                </div>
              )}
              <div id="teacher-qr-reader" className="w-full"></div>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-4">
              <button
                onClick={() => setQrScannerOpen(false)}
                className="rounded-xl bg-slate-800 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
              >
                Close Scanner
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDashboard;
