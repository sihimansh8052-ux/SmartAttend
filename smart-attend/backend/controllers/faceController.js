import Student from '../models/Student.js';
import ActivityLog from '../models/ActivityLog.js';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';

// Log user activity helper
const logActivity = async (userId, action, details, req) => {
  try {
    await ActivityLog.create({
      user: userId,
      action,
      details,
      ipAddress: req.ip || req.connection.remoteAddress || '',
      device: req.headers['user-agent'] || ''
    });
  } catch (err) {
    console.error('Failed to log activity:', err);
  }
};

// Forward base64 face samples to FastAPI for storage
export const registerFace = async (req, res) => {
  const { studentId, images } = req.body;

  if (!studentId || !images || images.length === 0) {
    return res.status(400).json({ message: 'Student ID and face sample images are required' });
  }

  try {
    const response = await fetch(`${AI_SERVICE_URL}/face/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, images })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ message: data.detail || 'Failed to register face in AI service' });
    }

    // Update Student record in MongoDB
    const student = await Student.findOneAndUpdate(
      { studentId },
      { faceRegistered: true, faceSamplesCount: data.samples_saved },
      { new: true }
    );

    if (student) {
      await logActivity(req.user._id, 'FACE_REGISTER', `Registered ${data.samples_saved} face samples for Student ${studentId}`, req);
    }

    return res.json({
      success: true,
      message: data.message,
      samples_saved: data.samples_saved
    });
  } catch (error) {
    console.error('Register Face Error:', error);
    return res.status(500).json({ message: 'AI Face Registration service unavailable', error: error.message });
  }
};

// Trigger model training in FastAPI service
export const trainModel = async (req, res) => {
  try {
    const response = await fetch(`${AI_SERVICE_URL}/face/train`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ message: data.detail || 'Failed to train AI model' });
    }

    await logActivity(req.user._id, 'FACE_TRAIN', 'Triggered AI Face Recognizer training session', req);

    return res.json({
      success: true,
      message: data.message
    });
  } catch (error) {
    console.error('Train Model Error:', error);
    return res.status(500).json({ message: 'AI training service unavailable', error: error.message });
  }
};

// Recognize face from image frame
export const recognizeFace = async (req, res) => {
  const { image } = req.body;

  if (!image) {
    return res.status(400).json({ message: 'Base64 image frame is required' });
  }

  try {
    const response = await fetch(`${AI_SERVICE_URL}/face/recognize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ message: data.detail || 'Failed to analyze face frame' });
    }

    return res.json(data);
  } catch (error) {
    console.error('Recognize Face Error:', error);
    return res.status(500).json({ message: 'AI Face Recognition service unavailable', error: error.message });
  }
};
