import express from 'express';
import { getAdminOverview, getChartAnalytics } from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/overview', protect, authorize('admin', 'teacher'), getAdminOverview);
router.get('/charts', protect, authorize('admin', 'teacher'), getChartAnalytics);

export default router;
