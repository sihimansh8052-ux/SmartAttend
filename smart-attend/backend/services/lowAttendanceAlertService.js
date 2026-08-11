import Attendance from '../models/Attendance.js';
import AttendanceSession from '../models/AttendanceSession.js';
import Notification from '../models/Notification.js';
import Student from '../models/Student.js';
import User from '../models/User.js';

const LOW_ATTENDANCE_THRESHOLD = 75;

export const calculateStudentAttendancePercentage = async (student) => {
  const qrSessionsCount = await AttendanceSession.countDocuments({
    class: student.course,
    section: student.section
  });

  const manualDistinctDates = await Attendance.distinct('date', {
    student: student._id,
    session: { $exists: false }
  });

  const totalClasses = qrSessionsCount + manualDistinctDates.length;
  if (totalClasses === 0) return { percentage: 100, totalClasses, presentCount: 0 };

  const presentCount = await Attendance.countDocuments({
    student: student._id,
    status: 'present'
  });

  return {
    percentage: Math.round((presentCount / totalClasses) * 100 * 10) / 10,
    totalClasses,
    presentCount
  };
};

export const sendLowAttendanceAlerts = async ({ triggeredBy }) => {
  const students = await Student.find({ status: 'active' });
  const todayKey = new Date().toISOString().split('T')[0];
  const results = [];

  for (const student of students) {
    const stats = await calculateStudentAttendancePercentage(student);
    if (stats.percentage >= LOW_ATTENDANCE_THRESHOLD) continue;

    const studentUser = await User.findOne({ role: 'student', referenceId: student._id });
    const status = stats.percentage < 65 ? 'Critical' : 'Warning';
    const title = `${status}: Low Attendance Alert`;
    const message = `${student.name}'s attendance is ${stats.percentage}%, below the required ${LOW_ATTENDANCE_THRESHOLD}%. Present ${stats.presentCount}/${stats.totalClasses} classes.`;

    if (studentUser) {
      await Notification.findOneAndUpdate(
        { alertKey: `low-attendance:student:${student._id}:${todayKey}` },
        {
          title,
          message: `Your attendance is ${stats.percentage}%, below the required ${LOW_ATTENDANCE_THRESHOLD}%. Please attend upcoming classes or contact your teacher.`,
          type: stats.percentage < 65 ? 'danger' : 'warning',
          recipient: studentUser._id,
          audience: 'student',
          relatedStudent: student._id,
          channel: 'in_app',
          deliveryStatus: 'sent',
          read: false,
          alertKey: `low-attendance:student:${student._id}:${todayKey}`
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    await Notification.findOneAndUpdate(
      { alertKey: `low-attendance:parent:${student._id}:${todayKey}` },
      {
        title,
        message,
        type: stats.percentage < 65 ? 'danger' : 'warning',
        recipient: studentUser?._id,
        audience: 'parent',
        relatedStudent: student._id,
        parentContact: {
          name: student.guardianName,
          phone: student.guardianPhone
        },
        channel: 'sms',
        deliveryStatus: student.guardianPhone ? 'queued' : 'not_configured',
        read: false,
        alertKey: `low-attendance:parent:${student._id}:${todayKey}`
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    results.push({
      studentId: student.studentId,
      name: student.name,
      percentage: stats.percentage,
      status,
      studentAlert: Boolean(studentUser),
      parentAlert: Boolean(student.guardianPhone),
      parentPhone: student.guardianPhone || null
    });
  }

  return {
    threshold: LOW_ATTENDANCE_THRESHOLD,
    triggeredBy,
    totalAlerts: results.length,
    alerts: results
  };
};
