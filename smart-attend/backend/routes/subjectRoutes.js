import express from 'express';
import {
  getSubjects,
  getTeacherSubjects,
  getSubjectById,
  createSubject,
  updateSubject,
  deleteSubject
} from '../controllers/subjectController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getSubjects)
  .post(protect, authorize('admin'), createSubject);

router.route('/teacher/:teacherId')
  .get(protect, getTeacherSubjects);

router.route('/:id')
  .get(protect, getSubjectById)
  .put(protect, authorize('admin'), updateSubject)
  .delete(protect, authorize('admin'), deleteSubject);

export default router;
