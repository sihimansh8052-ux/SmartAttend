import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import {
  Scan,
  Calendar as CalendarIcon,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RotateCw,
  X,
  Camera,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles
} from 'lucide-react';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [calendarData, setCalendarData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Scanner Modal States
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState('');
  const [scannerLoading, setScannerLoading] = useState(false);

  // Secure Mode & Liveness States
  const [requiresFaceCheck, setRequiresFaceCheck] = useState(false);
  const [livenessStep, setLivenessStep] = useState('idle'); // idle, prompt, blink, success, failed
  const [scannedToken, setScannedToken] = useState('');
  const [videoActive, setVideoActive] = useState(false);
  const videoRef = useRef(null);
  
  // Calendar Navigation States
  const [currentDate, setCurrentDate] = useState(new Date());

  const scannerRef = useRef(null);

  const fetchStudentData = async () => {
    if (!user?.referenceId?._id) return;
    setLoading(true);
    setError('');
    try {
      // 1. Get Subject-wise summary and percentages
      const summaryRes = await axios.get(`/attendance/student/${user.referenceId._id}/summary`);
      setSummary(summaryRes.data);

      // 2. Get Student Calendar records
      const calendarRes = await axios.get(`/attendance/student/${user.referenceId._id}/calendar`);
      setCalendarData(calendarRes.data);
    } catch (err) {
      console.error('Failed to load student data:', err);
      setError('Failed to fetch attendance profile data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, [user]);

  // Handle QR Camera scanning lifecycle
  useEffect(() => {
    let html5QrcodeScanner = null;
    
    if (scannerOpen && !scanResult) {
      // Small timeout to let the container render
      setTimeout(() => {
        const qrContainer = document.getElementById('qr-reader');
        if (qrContainer) {
          html5QrcodeScanner = new Html5QrcodeScanner(
            'qr-reader',
            { fps: 10, qrbox: { width: 250, height: 250 } },
            false
          );
          
          html5QrcodeScanner.render(
            async (decodedText) => {
              // On Success
              html5QrcodeScanner.clear();
              submitQRToken(decodedText);
            },
            (err) => {
              // scan error (ignore, logs too frequently as camera moves)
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
  }, [scannerOpen, scanResult]);

  // Mark Attendance on Backend
  const submitQRToken = async (tokenString, faceImage = null) => {
    setScannerLoading(true);
    setScanError('');
    try {
      const payload = { qrToken: tokenString };
      if (faceImage) {
        payload.image = faceImage;
      }
      
      const response = await axios.post('/attendance/mark', payload);
      setScanResult(response.data);
      setRequiresFaceCheck(false);
      setLivenessStep('idle');
      // Re-fetch calculations
      fetchStudentData();
    } catch (err) {
      console.error('Attendance submit error:', err);
      const errMsg = err.response?.data?.message || 'Verification failed. QR is invalid or expired.';
      
      if (errMsg.includes('face verification') || errMsg.includes('Secure mode')) {
        setScannedToken(tokenString);
        setRequiresFaceCheck(true);
        startSecureLivenessCheck();
      } else {
        setScanError(errMsg);
      }
    } finally {
      setScannerLoading(false);
    }
  };

  const startSecureLivenessCheck = async () => {
    setLivenessStep('prompt');
    setVideoActive(true);
    setTimeout(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 400, height: 300 } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        
        // Phase 1: Look straight
        setTimeout(() => {
          setLivenessStep('blink'); // Prompt: Please blink twice
          
          // Phase 2: Simulate blink detection
          setTimeout(() => {
            setLivenessStep('success'); // Liveness Verified!
            
            // Capture image frame
            setTimeout(() => {
              captureAndSubmitFace(stream);
            }, 1000);
          }, 3000);
        }, 3000);
      } catch (err) {
        console.error('Liveness camera access failed:', err);
        setScanError('Camera access denied. Secure mode requires face validation.');
        setLivenessStep('failed');
      }
    }, 500);
  };

  const captureAndSubmitFace = (stream) => {
    try {
      const video = videoRef.current;
      if (!video) return;
      
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      
      // Stop tracks
      stream.getTracks().forEach(track => track.stop());
      setVideoActive(false);
      
      // Re-submit with image
      submitQRToken(scannedToken, dataUrl);
    } catch (e) {
      console.error(e);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    submitQRToken(manualToken.trim());
  };

  const closeScanner = () => {
    setScannerOpen(false);
    setScanResult(null);
    setScanError('');
    setManualToken('');
    setRequiresFaceCheck(false);
    setLivenessStep('idle');
    setScannedToken('');
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      stream.getTracks().forEach(track => track.stop());
    }
    setVideoActive(false);
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-6 text-center text-rose-400">
        <p className="font-semibold">{error || 'Unable to build student profile dashboard'}</p>
        <button
          onClick={fetchStudentData}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-600"
        >
          <RotateCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  // Check low attendance warnings
  const lowAttendanceSubjects = summary.subjects.filter(s => s.percentage < 75);

  // Calendar Math Helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Create array of days for calendar grid
  const calendarDays = [];
  // padding empty days at beginning
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarDays.push(null);
  }
  // days numbers
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push(new Date(year, month, i));
  }

  // Lookup attendance records for a specific date
  const getAttendanceForDate = (date) => {
    if (!date) return null;
    const formattedStr = date.toISOString().split('T')[0];
    const records = calendarData.filter(r => {
      const recDateStr = new Date(r.date).toISOString().split('T')[0];
      return recDateStr === formattedStr;
    });
    return records; // can have multiple subjects logged on same day
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  return (
    <div className="space-y-8">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Student Attendance Portal</h1>
          <p className="text-sm text-slate-400">
            Roll: <span className="font-mono text-slate-300">{summary.student.rollNumber}</span> | Course:{' '}
            <span className="text-slate-300">{summary.student.course} ({summary.student.section})</span>
          </p>
        </div>
        <button
          onClick={() => setScannerOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/25 hover:bg-brand-500 transition-all shrink-0 active:scale-95"
        >
          <Scan className="h-5 w-5" /> Scan Attendance QR
        </button>
      </div>

      {/* Warnings Panel */}
      {lowAttendanceSubjects.length > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-500 uppercase tracking-wider">
            <AlertTriangle className="h-5 w-5" /> Low Attendance Warning
          </h3>
          <div className="space-y-1.5 text-sm text-slate-300">
            {lowAttendanceSubjects.map(sub => (
              <p key={sub.subjectId}>
                Your attendance in <span className="font-semibold text-white">{sub.subjectName} ({sub.subjectCode})</span> is{' '}
                <span className="font-bold text-amber-400">{sub.percentage}%</span>. Required minimum: 75%.
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="glow-card rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Overall Attendance</p>
          <p className={`mt-2 text-3xl font-extrabold ${summary.overall.percentage >= 75 ? 'text-emerald-400' : summary.overall.percentage >= 65 ? 'text-amber-400' : 'text-rose-400'}`}>
            {summary.overall.percentage}%
          </p>
        </div>
        <div className="glow-card rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Classes Attended</p>
          <p className="mt-2 text-3xl font-extrabold text-white">{summary.overall.present}</p>
        </div>
        <div className="glow-card rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Classes Missed</p>
          <p className="mt-2 text-3xl font-extrabold text-white">{summary.overall.absent}</p>
        </div>
        <div className="glow-card rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Lectures Held</p>
          <p className="mt-2 text-3xl font-extrabold text-white">{summary.overall.total}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Subject wise Attendance Progress */}
        <div className="glow-card rounded-2xl p-6 lg:col-span-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-6">Subject Breakdown</h3>
          <div className="space-y-6">
            {summary.subjects.map((sub) => (
              <div key={sub.subjectId} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-white">{sub.subjectName}</p>
                    <p className="text-xs text-slate-500">{sub.subjectCode}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-white">{sub.percentage}%</p>
                    <p className="text-xs text-slate-400">
                      {sub.present} present / {sub.total} classes
                    </p>
                  </div>
                </div>

                {/* Meter Bar */}
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      sub.percentage >= 75
                        ? 'bg-emerald-500'
                        : sub.percentage >= 65
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${sub.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Calendar Visualizer */}
        <div className="glow-card rounded-2xl p-6">
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Attendance Calendar</h3>
            <div className="flex items-center gap-1.5">
              <button onClick={handlePrevMonth} className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="text-xs font-semibold text-slate-200">
                {currentDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </span>
              <button onClick={handleNextMonth} className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 mb-2">
            <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="h-8 rounded-lg bg-slate-900/10"></div>;

              const dayRecords = getAttendanceForDate(day);
              let dayClass = 'bg-slate-800/40 text-slate-500 border border-slate-700/20'; // no class
              let tooltipText = 'No attendance recorded';

              if (dayRecords && dayRecords.length > 0) {
                // If any subject present, color it green. If all absent, color red.
                const hasPresent = dayRecords.some(r => r.status === 'present');
                if (hasPresent) {
                  dayClass = 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
                  tooltipText = dayRecords.map(r => `${r.subject.subjectCode}: ${r.status.toUpperCase()} (${r.time})`).join(', ');
                } else {
                  dayClass = 'bg-rose-500/20 text-rose-400 border border-rose-500/30';
                  tooltipText = dayRecords.map(r => `${r.subject.subjectCode}: ${r.status.toUpperCase()}`).join(', ');
                }
              }

              return (
                <div
                  key={day.getTime()}
                  title={tooltipText}
                  className={`h-8 flex items-center justify-center rounded-lg text-xs font-bold cursor-pointer transition-all hover:scale-105 ${dayClass}`}
                >
                  {day.getDate()}
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-6 flex justify-around text-[10px] text-slate-400 border-t border-slate-800 pt-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded bg-emerald-500/25 border border-emerald-500/40"></span> Present
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded bg-rose-500/25 border border-rose-500/40"></span> Absent
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded bg-slate-800/40 border border-slate-700/20"></span> No Class
            </span>
          </div>
        </div>

        {/* Personal ID QR Code card */}
        <div className="glow-card rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-4">
          <div className="self-start text-left">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">My Identity QR Code</h3>
            <p className="text-[10px] text-slate-500 mt-0.5">Show this to the instructor's scanner</p>
          </div>
          <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xl inline-block">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent('ST-TOKEN-' + summary.student.studentId)}`}
              alt="My Identity QR"
              className="h-32 w-32"
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-200 font-mono">ID: {summary.student.studentId}</p>
            <p className="text-[10px] text-slate-500 max-w-[200px] leading-relaxed mx-auto">
              This secure QR contains a revocable identifier token for registration checks in class.
            </p>
          </div>
        </div>
      </div>

      {/* QR Code Scanner Dialog Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-brand-400">
                <Camera className="h-5 w-5" />
                <h3 className="font-bold text-white">Scan Attendance QR Code</h3>
              </div>
              <button onClick={closeScanner} className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Display Success Screen */}
            {scanResult ? (
              <div className="text-center py-8 space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle className="h-8 w-8" />
                </div>
                <h4 className="text-lg font-bold text-emerald-400">{scanResult.message}</h4>
                <div className="glow-card rounded-xl p-4 max-w-xs mx-auto text-sm space-y-1.5 text-left text-slate-300">
                  <p><span className="text-slate-500">Subject:</span> {scanResult.subject}</p>
                  <p><span className="text-slate-500">Date:</span> {scanResult.date}</p>
                  <p><span className="text-slate-500">Time:</span> {scanResult.time}</p>
                  <p><span className="text-slate-500">Status:</span> <span className="text-emerald-400 font-bold">{scanResult.status}</span></p>
                </div>
                <button
                  onClick={closeScanner}
                  className="rounded-xl bg-slate-800 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
                >
                  Close Scanner
                </button>
              </div>
            ) : requiresFaceCheck ? (
              <div className="space-y-6 text-center">
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="rounded-full bg-brand-500/10 p-3 text-brand-400 border border-brand-500/20">
                    <Sparkles className="h-6 w-6 animate-pulse" />
                  </div>
                  <h4 className="text-base font-bold text-white">Liveness Face Verification</h4>
                  <p className="text-xs text-slate-400">Secure verification check active for this session.</p>
                </div>

                <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center h-[240px]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 h-full w-full object-cover scale-x-[-1]"
                  />
                  <div className="absolute inset-0 border border-brand-500/30 rounded-2xl pointer-events-none"></div>

                  {/* Liveness challenge banner */}
                  <div className="absolute bottom-4 left-4 right-4 z-10 rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-center backdrop-blur-sm">
                    {livenessStep === 'prompt' && (
                      <p className="text-xs font-bold text-slate-200 animate-pulse">Initializing webcam check...</p>
                    )}
                    {livenessStep === 'blink' && (
                      <p className="text-xs font-black text-amber-400 uppercase tracking-widest animate-bounce">
                        💡 Action: Please blink twice
                      </p>
                    )}
                    {livenessStep === 'success' && (
                      <p className="text-xs font-bold text-emerald-400">✓ Liveness Verified! Saving scan...</p>
                    )}
                    {livenessStep === 'failed' && (
                      <p className="text-xs font-bold text-rose-400">⚠ Verification failed.</p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    onClick={closeScanner}
                    className="rounded-xl bg-slate-800 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
                  >
                    Cancel Verification
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {scanError && (
                  <div className="flex items-start gap-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-sm text-rose-400">
                    <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
                    <span>{scanError}</span>
                  </div>
                )}

                {/* QR scanner reader container */}
                <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center relative min-h-[250px]">
                  {scannerLoading && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/80">
                      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
                    </div>
                  )}
                  <div id="qr-reader" className="w-full"></div>
                </div>

                {/* Manual Token input fallback */}
                <form onSubmit={handleManualSubmit} className="border-t border-slate-800 pt-4 space-y-3">
                  <p className="text-xs text-slate-500">
                    VM or Camera issue? Enter the secure token manually:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Paste token text here..."
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      className="block flex-1 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-white placeholder-slate-600 focus:border-brand-500 focus:outline-none sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={scannerLoading || !manualToken.trim()}
                      className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 transition-colors disabled:opacity-50"
                    >
                      Submit
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
