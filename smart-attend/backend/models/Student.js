import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  studentId: { type: String, required: true, unique: true, uppercase: true, trim: true },
  rollNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  dateOfBirth: { type: Date },
  gender: { type: String, enum: ['Male', 'Female', 'Other'] },
  department: { type: String, required: true, trim: true },
  course: { type: String, required: true, trim: true },
  semester: { type: Number, required: true },
  section: { type: String, required: true, uppercase: true, trim: true },
  admissionYear: { type: Number },
  profilePhoto: { type: String, default: '' },
  guardianName: { type: String, trim: true },
  guardianPhone: { type: String, trim: true },
  address: { type: String },
  faceRegistered: { type: Boolean, default: false },
  faceSamplesCount: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' }
}, { timestamps: true });

export default mongoose.model('Student', studentSchema);
