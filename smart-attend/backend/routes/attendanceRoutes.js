import express from 'express';
import {
  createSession,
  markAttendance,
  markManual,
  markFaceAttendance,
  getActiveSessions,
  getSessionAttendance,
  getSessionById,
  getSessionQrToken,
  closeSession,
  getStudentSummary,
  getStudentCalendar
} from '../controllers/attendanceController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/session', protect, authorize('teacher', 'admin'), createSession);
router.post('/mark', protect, authorize('student'), markAttendance);
router.post('/manual', protect, authorize('teacher', 'admin'), markManual);
router.post('/face', protect, authorize('teacher', 'admin'), markFaceAttendance);
router.get('/active', protect, getActiveSessions);
router.get('/session/:id/qr-token', protect, authorize('teacher', 'admin'), getSessionQrToken);
router.get('/session/:id', protect, getSessionById);
router.put('/session/:id/close', protect, authorize('teacher', 'admin'), closeSession);
router.get('/session/:sessionId/attendance', protect, getSessionAttendance);
router.get('/student/:studentId/summary', protect, getStudentSummary);
router.get('/student/:studentId/calendar', protect, getStudentCalendar);

export default router;
