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
  qrToken: { type: String, required: true, unique: true }
}, { timestamps: true });

export default mongoose.model('AttendanceSession', attendanceSessionSchema);
