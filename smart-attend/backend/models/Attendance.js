import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  // session is optional to allow manual attendance entries outside of a specific QR session
  session: { type: mongoose.Schema.Types.ObjectId, ref: 'AttendanceSession' },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  date: { type: Date, required: true, default: Date.now },
  time: { type: String, required: true }, // e.g. "10:32 AM"
  status: { type: String, enum: ['present', 'absent'], required: true },
  markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  method: { type: String, enum: ['QR', 'MANUAL', 'FACE'], default: 'QR' },
  confidenceScore: { type: Number }
}, { timestamps: true });

// Compound index to prevent duplicate attendance marks for a student in a session
attendanceSchema.index({ student: 1, session: 1 }, { unique: true, partialFilterExpression: { session: { $exists: true } } });

export default mongoose.model('Attendance', attendanceSchema);
