import express from 'express';
import { getAdminOverview, getChartAnalytics, triggerLowAttendanceAlerts } from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/overview', protect, authorize('admin', 'teacher'), getAdminOverview);
router.get('/charts', protect, authorize('admin', 'teacher'), getChartAnalytics);
router.post('/low-attendance/alerts', protect, authorize('admin', 'teacher'), triggerLowAttendanceAlerts);

export default router;
