import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['info', 'warning', 'success', 'danger'], default: 'info' },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  audience: { type: String, enum: ['student', 'parent', 'admin', 'teacher'], default: 'student' },
  relatedStudent: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
  parentContact: {
    name: { type: String },
    phone: { type: String }
  },
  channel: { type: String, enum: ['in_app', 'sms', 'email', 'phone'], default: 'in_app' },
  deliveryStatus: { type: String, enum: ['queued', 'sent', 'failed', 'not_configured'], default: 'sent' },
  alertKey: { type: String, unique: true, sparse: true },
  read: { type: Boolean, default: false }
}, { timestamps: true });

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ relatedStudent: 1, audience: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
