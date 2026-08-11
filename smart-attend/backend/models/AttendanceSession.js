import mongoose from 'mongoose';

const attendanceSessionSchema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
  class: { type: String, required: true, trim: true }, // e.g. "B.Tech CSE"
  section: { type: String, required: true, uppercase: true, trim: true }, // e.g. "A"
  startTime: { type: Date, default: Date.now },
  expiryTime: { type: Date, required: true },
  status: { type: String, enum: ['active', 'expired', 'closed'], default: 'active' },
  mode: { type: String, enum: ['FACE', 'QR', 'FACE + QR', 'MANUAL'], default: 'QR' },
  qrToken: { type: String, required: true, unique: true },
  qrRotationSeconds: { type: Number, default: 30, min: 15, max: 60 },
  lastQrIssuedAt: { type: Date },
  lastQrExpiresAt: { type: Date },
  location: {
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number }
  },
  allowedRadiusMeters: { type: Number, default: 50, min: 10, max: 200 },
  requiresQR: { type: Boolean, default: true },
  requiresFace: { type: Boolean, default: false },
  requiresGeofence: { type: Boolean, default: true },
  requiresLiveness: { type: Boolean, default: false },
  rejectedAttempts: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('AttendanceSession', attendanceSessionSchema);
