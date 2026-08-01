import express from 'express';
import { registerFace, trainModel, recognizeFace } from '../controllers/faceController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', protect, authorize('admin', 'teacher'), registerFace);
router.post('/train', protect, authorize('admin', 'teacher'), trainModel);
router.post('/recognize', protect, recognizeFace);

export default router;
