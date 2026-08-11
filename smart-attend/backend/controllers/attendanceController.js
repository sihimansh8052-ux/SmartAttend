import crypto from 'crypto';
import AttendanceSession from '../models/AttendanceSession.js';
import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import { createQrToken, verifyQrToken } from '../services/qrService.js';
import { validateLocationEvidence } from '../services/geofenceService.js';
import { verifyStudentFace } from '../services/faceService.js';
import { verifyLivenessEvidence } from '../services/livenessService.js';
import { isValidLatitude, isValidLongitude } from '../utils/haversine.js';

const hashIp = (ip = '') =>
  crypto.createHash('sha256').update(`${ip}:${process.env.JWT_SECRET || 'smartattend'}`).digest('hex');

const rejectAttendance = async (req, session, status, code, message, details = {}) => {
  if (session) {
    session.rejectedAttempts = (session.rejectedAttempts || 0) + 1;
    await session.save();
  }
  const io = req.app.get('socketio');
  if (io && session?._id) {
    io.to(session._id.toString()).emit('attendance:rejected', { code, message, details });
  }
  return req.res.status(status).json({ success: false, code, message, details });
};

// Create a new attendance session (Teacher starts session)
export const createSession = async (req, res) => {
  const {
    subjectId,
    class: className,
    section,
    duration,
    mode,
    teacherLatitude,
    teacherLongitude,
    teacherAccuracy,
    allowedRadiusMeters,
    qrRotationSeconds
  } = req.body;

  if (!subjectId || !className || !section || !duration) {
    return res.status(400).json({ message: 'Missing required session parameters' });
  }

  const parsedTeacherLatitude = Number(teacherLatitude);
  const parsedTeacherLongitude = Number(teacherLongitude);
  const parsedTeacherAccuracy = Number(teacherAccuracy);
  if (
    !isValidLatitude(parsedTeacherLatitude) ||
    !isValidLongitude(parsedTeacherLongitude) ||
    !Number.isFinite(parsedTeacherAccuracy) ||
    parsedTeacherAccuracy <= 0
  ) {
    return res.status(400).json({
      success: false,
      code: 'TEACHER_LOCATION_REQUIRED',
      message: 'Teacher location is required before starting a geofenced attendance session.'
    });
  }

  try {
    const startTime = new Date();
    const expiryTime = new Date(startTime.getTime() + parseInt(duration) * 60 * 1000);
    const rotationSeconds = Math.min(60, Math.max(15, Number(qrRotationSeconds || 30)));
    const radius = Math.min(200, Math.max(10, Number(allowedRadiusMeters || 50)));

    // Create a draft session to get an ID
    const session = new AttendanceSession({
      subject: subjectId,
      teacher: req.user.referenceId,
      class: className,
      section: section.toUpperCase(),
      startTime,
      expiryTime,
      status: 'active',
      mode: mode || 'QR',
      qrToken: `PENDING-${crypto.randomBytes(12).toString('hex')}`,
      qrRotationSeconds: rotationSeconds,
      allowedRadiusMeters: radius,
      location: {
        latitude: parsedTeacherLatitude,
        longitude: parsedTeacherLongitude,
        accuracy: parsedTeacherAccuracy
      },
      requiresQR: true,
      requiresFace: mode === 'FACE + QR',
      requiresGeofence: true,
      requiresLiveness: mode === 'FACE + QR'
    });

    await session.save();

    const token = createQrToken({
      sessionId: session._id,
      subjectId,
      teacherId: req.user.referenceId,
      ttlSeconds: rotationSeconds
    });

    session.qrToken = token;
    session.lastQrIssuedAt = new Date();
    session.lastQrExpiresAt = new Date(Date.now() + rotationSeconds * 1000);
    await session.save();

    const populatedSession = await AttendanceSession.findById(session._id)
      .populate('subject')
      .populate('teacher');

    res.status(201).json(populatedSession);
  } catch (error) {
    console.error('createSession Error:', error);
    res.status(500).json({ message: 'Server error starting attendance session', error: error.message });
  }
};

export const getSessionQrToken = async (req, res) => {
  try {
    const session = await AttendanceSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, code: 'SESSION_NOT_FOUND', message: 'Session not found' });
    }
    if (session.status !== 'active' || new Date() > session.expiryTime) {
      session.status = session.status === 'active' ? 'expired' : session.status;
      await session.save();
      return res.status(403).json({ success: false, code: 'SESSION_CLOSED', message: 'Attendance session is not active' });
    }
    if (req.user.role === 'teacher' && session.teacher.toString() !== req.user.referenceId.toString()) {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You can only rotate QR codes for your own session' });
    }

    const now = Date.now();
    if (!session.lastQrExpiresAt || now >= session.lastQrExpiresAt.getTime() - 1000) {
      session.qrToken = createQrToken({
        sessionId: session._id,
        subjectId: session.subject,
        teacherId: session.teacher,
        ttlSeconds: session.qrRotationSeconds
      });
      session.lastQrIssuedAt = new Date(now);
      session.lastQrExpiresAt = new Date(now + session.qrRotationSeconds * 1000);
      await session.save();
    }

    res.json({
      success: true,
      qrToken: session.qrToken,
      issuedAt: session.lastQrIssuedAt,
      expiresAt: session.lastQrExpiresAt,
      rotationSeconds: session.qrRotationSeconds
    });
  } catch (error) {
    console.error('getSessionQrToken Error:', error);
    res.status(500).json({ success: false, code: 'SERVER_ERROR', message: 'Server error rotating QR token' });
  }
};

// Mark attendance via QR scanning (Student marks attendance)
export const markAttendance = async (req, res) => {
  req.res = res;
  const {
    qrToken,
    latitude,
    longitude,
    locationAccuracy,
    locationTimestamp,
    image,
    livenessPayload
  } = req.body;

  if (!qrToken) {
    return res.status(400).json({ success: false, code: 'QR_REQUIRED', message: 'QR token is required' });
  }

  try {
    const qrResult = verifyQrToken(qrToken);
    if (!qrResult.ok) {
      return res.status(qrResult.code === 'QR_EXPIRED' ? 403 : 400).json({
        success: false,
        code: qrResult.code,
        message: qrResult.message
      });
    }

    const { sessionId } = qrResult.payload;

    // 2. Fetch session from database
    const session = await AttendanceSession.findById(sessionId).populate('subject');
    if (!session) {
      return res.status(404).json({ success: false, code: 'SESSION_NOT_FOUND', message: 'Attendance session not found' });
    }

    if (
      qrResult.payload.subjectId !== session.subject._id.toString() ||
      qrResult.payload.teacherId !== session.teacher.toString()
    ) {
      return rejectAttendance(req, session, 403, 'INVALID_QR', 'QR does not match this attendance session.');
    }

    // 3. Check session expiry & status
    if (session.status !== 'active') {
      return rejectAttendance(req, session, 403, 'SESSION_CLOSED', `Attendance session is ${session.status}`);
    }

    const now = new Date();
    if (now > session.expiryTime) {
      session.status = 'expired';
      await session.save();
      return res.status(403).json({ success: false, code: 'SESSION_CLOSED', message: 'Attendance session has expired' });
    }

    // 4. Validate Student
    const student = await Student.findById(req.user.referenceId);
    if (!student) {
      return res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Unauthorized student profile' });
    }

    // Verify student belongs to the session class and section
    if (student.course.toLowerCase() !== session.class.toLowerCase() || student.section.toUpperCase() !== session.section.toUpperCase()) {
      return rejectAttendance(req, session, 403, 'NOT_ENROLLED', 'You are not enrolled in this class');
    }

    const geofenceResult = validateLocationEvidence({
      session,
      latitude,
      longitude,
      accuracy: locationAccuracy,
      timestamp: locationTimestamp
    });
    if (!geofenceResult.ok) {
      return rejectAttendance(
        req,
        session,
        geofenceResult.status,
        geofenceResult.code,
        geofenceResult.message,
        geofenceResult.details
      );
    }

    // 5. Secure Mode verification (Face + QR check)
    let faceResult = { ok: false, score: 0, modelVersion: undefined };
    let livenessResult = { ok: false, challenge: undefined };
    if (session.mode === 'FACE + QR') {
      if (!student.faceRegistered) {
        return rejectAttendance(req, session, 403, 'FACE_NOT_ENROLLED', 'Face enrollment is required before secure attendance.');
      }

      try {
        livenessResult = verifyLivenessEvidence(livenessPayload);
        if (!livenessResult.ok) {
          return rejectAttendance(req, session, livenessResult.status, livenessResult.code, livenessResult.message);
        }
        faceResult = await verifyStudentFace({
          image,
          expectedStudentId: student.studentId
        });
        if (!faceResult.ok) {
          return rejectAttendance(req, session, faceResult.status, faceResult.code, faceResult.message);
        }
      } catch (err) {
        console.error('Secure mode face recognition failed:', err);
        return res.status(500).json({ success: false, code: 'FACE_SERVICE_UNAVAILABLE', message: 'Liveness face verification service offline.' });
      }
    }

    // 6. Prevent duplicate attendance
    const alreadyMarked = await Attendance.findOne({ student: student._id, session: session._id });
    if (alreadyMarked) {
      return res.status(409).json({ success: false, code: 'ALREADY_MARKED', message: 'Attendance already marked' });
    }

    // 7. Create attendance record
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const attendance = new Attendance({
      student: student._id,
      session: session._id,
      subject: session.subject._id,
      date: now,
      time: timeFormatted,
      status: 'present',
      markedBy: req.user._id,
      method: session.mode === 'FACE + QR' ? 'FACE' : 'QR',
      confidenceScore: faceResult.score,
      verification: {
        qr: {
          verified: true,
          tokenIssuedAt: new Date(qrResult.payload.issuedAt),
          tokenExpiresAt: new Date(qrResult.payload.expiresAt)
        },
        geofence: {
          verified: true,
          accuracy: geofenceResult.studentAccuracy,
          distanceMeters: geofenceResult.distanceMeters,
          riskScore: geofenceResult.locationRiskScore
        },
        face: {
          verified: session.mode === 'FACE + QR',
          score: faceResult.score,
          modelVersion: faceResult.modelVersion
        },
        liveness: {
          verified: session.mode === 'FACE + QR',
          challenge: livenessResult.challenge
        }
      },
      device: {
        userAgent: req.headers['user-agent'] || '',
        ipHash: hashIp(req.ip || req.connection.remoteAddress || '')
      }
    });

    const savedAttendance = await attendance.save();
    const populatedAttendance = await Attendance.findById(savedAttendance._id).populate('student');

    // 7. Emit Real-time Socket update
    const io = req.app.get('socketio');
    if (io) {
      io.to(sessionId.toString()).emit('studentCheckedIn', populatedAttendance);
      io.to(sessionId.toString()).emit('attendance:marked', populatedAttendance);
    }

    res.status(201).json({
      success: true,
      message: 'Attendance Marked Successfully',
      subject: session.subject.subjectName,
      date: now.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }),
      time: timeFormatted,
      status: 'PRESENT',
      verification: {
        qrVerified: true,
        geofenceVerified: true,
        faceVerified: session.mode === 'FACE + QR',
        livenessVerified: session.mode === 'FACE + QR',
        enrollmentVerified: true,
        duplicate: false,
        attendanceMarked: true,
        distanceMeters: geofenceResult.distanceMeters
      }
    });
  } catch (error) {
    console.error('markAttendance Error:', error);
    res.status(500).json({ message: 'Server error marking attendance', error: error.message });
  }
};

// Mark manual attendance (Teacher registers multiple students at once)
export const markManual = async (req, res) => {
  const { subjectId, class: className, section, date, studentsList, reason } = req.body;

  if (!subjectId || !className || !section || !date || !studentsList || !Array.isArray(studentsList)) {
    return res.status(400).json({ message: 'Missing fields for manual attendance' });
  }

  try {
    const records = [];
    const targetDate = new Date(date);
    const timeFormatted = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '12:00 PM';

    for (const item of studentsList) {
      const { studentId, status } = item; // status: 'present' | 'absent'

      // We use upsert: if attendance for this student on this day for this subject already exists, update it.
      // Else, create new manual record.
      // Since manual marks don't have a unique 'session', we search by student, subject, and date range (same calendar day).
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

      const filter = {
        student: studentId,
        subject: subjectId,
        date: { $gte: startOfDay, $lte: endOfDay }
      };

      const update = {
        status,
        time: timeFormatted,
        markedBy: req.user._id,
        method: 'MANUAL',
        date: new Date(date),
        manualOverride: true,
        overrideBy: req.user._id,
        overrideReason: reason || 'Teacher manual override',
        overrideAt: new Date()
      };

      const record = await Attendance.findOneAndUpdate(filter, update, {
        new: true,
        upsert: true
      });
      records.push(record);
    }

    res.json({ message: 'Manual attendance saved successfully', count: records.length });
  } catch (error) {
    console.error('markManual Error:', error);
    res.status(500).json({ message: 'Server error marking manual attendance', error: error.message });
  }
};

// Get active sessions for a class/section
export const getActiveSessions = async (req, res) => {
  try {
    const now = new Date();
    const sessions = await AttendanceSession.find({
      status: 'active',
      expiryTime: { $gt: now }
    }).populate('subject').populate('teacher');

    res.json(sessions);
  } catch (error) {
    console.error('getActiveSessions Error:', error);
    res.status(500).json({ message: 'Server error checking active sessions', error: error.message });
  }
};

// Get students marked present in a specific session
export const getSessionAttendance = async (req, res) => {
  try {
    const sessionId = req.params.sessionId;
    const records = await Attendance.find({ session: sessionId })
      .populate('student')
      .sort({ createdAt: -1 });

    res.json(records);
  } catch (error) {
    console.error('getSessionAttendance Error:', error);
    res.status(500).json({ message: 'Server error retrieving session attendance list', error: error.message });
  }
};

// Get single session details and update its expiry state dynamically
export const getSessionById = async (req, res) => {
  try {
    const session = await AttendanceSession.findById(req.params.id)
      .populate('subject')
      .populate('teacher');

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    // Dynamically update status if expired
    const now = new Date();
    if (session.status === 'active' && now > session.expiryTime) {
      session.status = 'expired';
      await session.save();
    }

    res.json(session);
  } catch (error) {
    console.error('getSessionById Error:', error);
    res.status(500).json({ message: 'Server error retrieving session details', error: error.message });
  }
};

// Close an active session manually
export const closeSession = async (req, res) => {
  try {
    const session = await AttendanceSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    session.status = 'closed';
    await session.save();
    const io = req.app.get('socketio');
    if (io) {
      io.to(session._id.toString()).emit('session:closed', session);
    }

    res.json({ message: 'Session closed successfully', session });
  } catch (error) {
    console.error('closeSession Error:', error);
    res.status(500).json({ message: 'Server error closing session', error: error.message });
  }
};

// Calculate student's dynamic attendance percentage and list subject-wise breakdown
export const getStudentSummary = async (req, res) => {
  const studentId = req.params.studentId;

  try {
    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // 1. Fetch all subjects of the student's current semester & department
    const subjects = await Subject.find({
      department: student.department,
      semester: student.semester
    });

    const summary = [];
    let totalPresent = 0;
    let totalClasses = 0;

    for (const sub of subjects) {
      // Total classes held for this subject is the sum of:
      // - QR sessions created for this subject/class/section
      // - manual attendance dates created for this subject/class/section (if they don't have sessions)
      
      const qrSessionsCount = await AttendanceSession.countDocuments({
        subject: sub._id,
        class: student.course,
        section: student.section
      });

      // Find any manual entries that did not have a session (grouped by date)
      const manualDistinctDates = await Attendance.distinct('date', {
        subject: sub._id,
        session: { $exists: false },
        // Since manual records are saved with the student reference, count records for this student
        student: student._id
      });

      const subTotalClasses = qrSessionsCount + manualDistinctDates.length;

      // Attended classes = 'present' records
      const presentCount = await Attendance.countDocuments({
        student: student._id,
        subject: sub._id,
        status: 'present'
      });

      const percentage = subTotalClasses > 0 
        ? Math.round((presentCount / subTotalClasses) * 100 * 10) / 10 
        : 100; // default 100 if no classes held

      summary.push({
        subjectId: sub._id,
        subjectCode: sub.subjectCode,
        subjectName: sub.subjectName,
        present: presentCount,
        absent: Math.max(0, subTotalClasses - presentCount),
        total: subTotalClasses,
        percentage
      });

      totalPresent += presentCount;
      totalClasses += subTotalClasses;
    }

    const overallPercentage = totalClasses > 0 
      ? Math.round((totalPresent / totalClasses) * 100 * 10) / 10 
      : 100;

    res.json({
      student: {
        _id: student._id,
        name: student.name,
        rollNumber: student.rollNumber,
        department: student.department,
        course: student.course,
        semester: student.semester,
        section: student.section
      },
      overall: {
        present: totalPresent,
        absent: Math.max(0, totalClasses - totalPresent),
        total: totalClasses,
        percentage: overallPercentage
      },
      subjects: summary
    });
  } catch (error) {
    console.error('getStudentSummary Error:', error);
    res.status(500).json({ message: 'Server error generating attendance summary', error: error.message });
  }
};

// Get attendance records for a student (for calendar visualizer)
export const getStudentCalendar = async (req, res) => {
  const studentId = req.params.studentId;

  try {
    const records = await Attendance.find({ student: studentId })
      .populate('subject')
      .sort({ date: 1 });

    res.json(records);
  } catch (error) {
    console.error('getStudentCalendar Error:', error);
    res.status(500).json({ message: 'Server error retrieving calendar data', error: error.message });
  }
};

// Mark attendance via Face Recognition
export const markFaceAttendance = async (req, res) => {
  const { studentId, sessionId, confidenceScore } = req.body;

  if (!studentId || !sessionId) {
    return res.status(400).json({ message: 'studentId and sessionId are required' });
  }

  try {
    // 1. Fetch student
    const student = await Student.findOne({ studentId });
    if (!student) {
      return res.status(404).json({ message: `Student profile not found for ID: ${studentId}` });
    }

    // 2. Fetch session
    const session = await AttendanceSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Attendance session not found' });
    }

    if (session.status !== 'active') {
      return res.status(400).json({ message: 'Attendance session is inactive' });
    }

    // Verify student belongs to session's class and section
    if (student.course.toLowerCase() !== session.class.toLowerCase() || student.section.toUpperCase() !== session.section.toUpperCase()) {
      return res.status(400).json({ 
        message: `Student belongs to class ${student.course}-${student.section}, but session is for ${session.class}-${session.section}` 
      });
    }

    // 3. Prevent duplicate attendance
    const alreadyMarked = await Attendance.findOne({ student: student._id, session: session._id });
    if (alreadyMarked) {
      return res.status(400).json({ message: `Attendance already marked for student ${student.name}` });
    }

    // 4. Mark attendance
    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const attendance = new Attendance({
      student: student._id,
      session: session._id,
      subject: session.subject,
      date: now,
      time: timeFormatted,
      status: 'present',
      markedBy: req.user._id,
      method: req.body.method || 'FACE',
      confidenceScore: confidenceScore || 100
    });

    const savedAttendance = await attendance.save();
    const populatedAttendance = await Attendance.findById(savedAttendance._id).populate('student');

    // 5. Emit Real-time Socket update
    const io = req.app.get('socketio');
    if (io) {
      io.to(sessionId.toString()).emit('studentCheckedIn', populatedAttendance);
    }

    res.status(201).json({
      message: 'Face Recognition Attendance Marked Successfully',
      attendance: populatedAttendance
    });
  } catch (error) {
    console.error('markFaceAttendance Error:', error);
    res.status(500).json({ message: 'Server error marking face attendance', error: error.message });
  }
};
