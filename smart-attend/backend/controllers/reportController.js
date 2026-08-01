import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';

// Query historical attendance logs with filters for reports
export const getAttendanceReport = async (req, res) => {
  const { department, course, semester, section, subject, startDate, endDate } = req.query;

  try {
    // 1. Filter students based on class details
    const studentFilter = {};
    if (department) studentFilter.department = department;
    if (course) studentFilter.course = course;
    if (semester) studentFilter.semester = parseInt(semester);
    if (section) studentFilter.section = section.toUpperCase();

    const students = await Student.find(studentFilter);
    const studentIds = students.map(s => s._id);

    // 2. Build attendance filter
    const attendanceFilter = {
      student: { $in: studentIds }
    };

    if (subject) {
      attendanceFilter.subject = subject;
    }

    if (startDate || endDate) {
      attendanceFilter.date = {};
      if (startDate) {
        attendanceFilter.date.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        attendanceFilter.date.$lte = end;
      }
    }

    const records = await Attendance.find(attendanceFilter)
      .populate('student')
      .populate('subject')
      .sort({ date: -1, time: -1 });

    res.json(records);
  } catch (error) {
    console.error('getAttendanceReport Error:', error);
    res.status(500).json({ message: 'Server error generating report', error: error.message });
  }
};
