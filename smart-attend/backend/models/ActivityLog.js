import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  details: { type: String },
  ipAddress: { type: String, default: '' },
  device: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('ActivityLog', activityLogSchema);
