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
  confidenceScore: { type: Number },
  verification: {
    qr: {
      verified: { type: Boolean, default: false },
      tokenIssuedAt: { type: Date },
      tokenExpiresAt: { type: Date }
    },
    geofence: {
      verified: { type: Boolean, default: false },
      accuracy: { type: Number },
      distanceMeters: { type: Number },
      riskScore: { type: Number, default: 0 }
    },
    face: {
      verified: { type: Boolean, default: false },
      score: { type: Number },
      modelVersion: { type: String }
    },
    liveness: {
      verified: { type: Boolean, default: false },
      challenge: { type: String }
    }
  },
  device: {
    userAgent: { type: String },
    platform: { type: String },
    ipHash: { type: String }
  },
  manualOverride: { type: Boolean, default: false },
  overrideBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  overrideReason: { type: String },
  overrideAt: { type: Date }
}, { timestamps: true });

// Compound index to prevent duplicate attendance marks for a student in a session
attendanceSchema.index({ student: 1, session: 1 }, { unique: true, partialFilterExpression: { session: { $exists: true } } });

export default mongoose.model('Attendance', attendanceSchema);
