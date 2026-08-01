import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { ChevronLeft, ChevronRight, RotateCw, Calendar as CalendarIcon, CheckCircle2, XCircle } from 'lucide-react';

const CalendarPage = () => {
  const { user } = useAuth();
  const [calendarData, setCalendarData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentDate, setCurrentDate] = useState(new Date());

  const fetchCalendar = async () => {
    if (!user?.referenceId?._id) return;
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`/attendance/student/${user.referenceId._id}/calendar`);
      setCalendarData(response.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load student attendance logs calendar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendar();
  }, [user]);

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
          onClick={fetchCalendar}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-600"
        >
          <RotateCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarDays = [];
  for (let i = 0; i < firstDay; i++) {
    calendarDays.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push(new Date(year, month, i));
  }

  const getDayRecords = (date) => {
    if (!date) return [];
    const formatted = date.toISOString().split('T')[0];
    return calendarData.filter(r => {
      const recDate = new Date(r.date).toISOString().split('T')[0];
      return recDate === formatted;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Attendance Calendar</h1>
          <p className="text-sm text-slate-400">Review your daily class logs and presence details</p>
        </div>
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
          <button
            onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-200">
            {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button
            onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4 items-start">
        {/* Calendar Grid card */}
        <div className="glass-card rounded-2xl p-6 lg:col-span-3 space-y-4">
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold uppercase tracking-wider text-slate-500">
            <div>Sunday</div>
            <div>Monday</div>
            <div>Tuesday</div>
            <div>Wednesday</div>
            <div>Thursday</div>
            <div>Friday</div>
            <div>Saturday</div>
          </div>

          <div className="grid grid-cols-7 gap-2 min-h-[350px]">
            {calendarDays.map((day, idx) => {
              if (!day) {
                return (
                  <div key={`empty-${idx}`} className="bg-slate-950/20 rounded-xl border border-slate-900/50 min-h-[70px]"></div>
                );
              }

              const records = getDayRecords(day);
              let dayClass = 'bg-slate-900/40 text-slate-500 border border-slate-850';
              let isPresent = false;
              let hasClass = false;

              if (records.length > 0) {
                hasClass = true;
                isPresent = records.some(r => r.status === 'present');
                if (isPresent) {
                  dayClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20';
                } else {
                  dayClass = 'bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20';
                }
              }

              return (
                <div
                  key={day.getTime()}
                  className={`rounded-xl p-3 flex flex-col justify-between transition-all min-h-[70px] cursor-pointer ${dayClass}`}
                >
                  <span className="text-xs font-bold">{day.getDate()}</span>
                  {hasClass && (
                    <div className="text-[10px] text-right font-semibold">
                      {isPresent ? 'Present' : 'Absent'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend / Detail Card */}
        <div className="space-y-5 lg:col-span-1">
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">Calendar Guides</h3>
            <div className="space-y-3.5 text-xs">
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-md bg-emerald-500/25 border border-emerald-500/40 shrink-0"></span>
                <div>
                  <p className="font-semibold text-white">Present</p>
                  <p className="text-[10px] text-slate-500">You successfully scanned the QR or were manually checked in.</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-md bg-rose-500/25 border border-rose-500/40 shrink-0"></span>
                <div>
                  <p className="font-semibold text-white">Absent</p>
                  <p className="text-[10px] text-slate-500">Lectures were taken but your presence was not logged.</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="h-4 w-4 rounded-md bg-slate-900 border border-slate-850 shrink-0"></span>
                <div>
                  <p className="font-semibold text-white">No Lectures</p>
                  <p className="text-[10px] text-slate-500">No attendance sessions were recorded on this day.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">Enrolled Syllabus</h3>
            <div className="space-y-2 text-xs text-slate-350">
              <p>Verify that your classes are listed on the dashboard page. For any registry issues, contact the Academic Office.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalendarPage;
