import Teacher from '../models/Teacher.js';
import User from '../models/User.js';

// Get all teachers
export const getTeachers = async (req, res) => {
  try {
    const teachers = await Teacher.find().sort({ name: 1 });
    res.json(teachers);
  } catch (error) {
    console.error('getTeachers Error:', error);
    res.status(500).json({ message: 'Server error retrieving teachers', error: error.message });
  }
};

// Get single teacher details
export const getTeacherById = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }
    res.json(teacher);
  } catch (error) {
    console.error('getTeacherById Error:', error);
    res.status(500).json({ message: 'Server error retrieving teacher', error: error.message });
  }
};

// Create a new teacher (and their User auth account)
export const createTeacher = async (req, res) => {
  const teacherData = req.body;

  try {
    // Check if email or teacherId already exists
    const emailExists = await Teacher.findOne({ email: teacherData.email.toLowerCase() });
    if (emailExists) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const idExists = await Teacher.findOne({ teacherId: teacherData.teacherId.toUpperCase() });
    if (idExists) {
      return res.status(400).json({ message: 'Teacher ID already registered' });
    }

    // Save Teacher
    const teacher = new Teacher({
      ...teacherData,
      email: teacherData.email.toLowerCase(),
      teacherId: teacherData.teacherId.toUpperCase()
    });

    const savedTeacher = await teacher.save();

    // Create User account
    const defaultPassword = teacherData.password || teacherData.teacherId.toLowerCase() || 'teacher123';
    const user = new User({
      email: savedTeacher.email,
      password: defaultPassword,
      role: 'teacher',
      referenceId: savedTeacher._id,
      roleModel: 'Teacher'
    });
    await user.save();

    res.status(201).json(savedTeacher);
  } catch (error) {
    console.error('createTeacher Error:', error);
    res.status(500).json({ message: 'Server error creating teacher', error: error.message });
  }
};

// Update an existing teacher
export const updateTeacher = async (req, res) => {
  try {
    const teacherId = req.params.id;
    const oldTeacher = await Teacher.findById(teacherId);
    if (!oldTeacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Check duplicate email or teacher ID
    if (req.body.email && req.body.email.toLowerCase() !== oldTeacher.email) {
      const emailExists = await Teacher.findOne({ email: req.body.email.toLowerCase() });
      if (emailExists) return res.status(400).json({ message: 'Email already registered' });
    }
    if (req.body.teacherId && req.body.teacherId.toUpperCase() !== oldTeacher.teacherId) {
      const idExists = await Teacher.findOne({ teacherId: req.body.teacherId.toUpperCase() });
      if (idExists) return res.status(400).json({ message: 'Teacher ID already registered' });
    }

    const updatedTeacher = await Teacher.findByIdAndUpdate(
      teacherId,
      {
        ...req.body,
        email: req.body.email ? req.body.email.toLowerCase() : oldTeacher.email,
        teacherId: req.body.teacherId ? req.body.teacherId.toUpperCase() : oldTeacher.teacherId
      },
      { new: true }
    );

    // Sync Auth email if updated
    if (req.body.email && req.body.email.toLowerCase() !== oldTeacher.email) {
      await User.findOneAndUpdate(
        { referenceId: teacherId, roleModel: 'Teacher' },
        { email: req.body.email.toLowerCase() }
      );
    }

    // Update password if present
    if (req.body.password) {
      const userObj = await User.findOne({ referenceId: teacherId, roleModel: 'Teacher' });
      if (userObj) {
        userObj.password = req.body.password;
        await userObj.save();
      }
    }

    res.json(updatedTeacher);
  } catch (error) {
    console.error('updateTeacher Error:', error);
    res.status(500).json({ message: 'Server error updating teacher', error: error.message });
  }
};

// Delete teacher and their Auth credentials
export const deleteTeacher = async (req, res) => {
  try {
    const teacherId = req.params.id;
    const teacher = await Teacher.findByIdAndDelete(teacherId);
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Delete User login credential
    await User.findOneAndDelete({ referenceId: teacherId, roleModel: 'Teacher' });

    res.json({ message: 'Teacher and authentication credentials deleted successfully' });
  } catch (error) {
    console.error('deleteTeacher Error:', error);
    res.status(500).json({ message: 'Server error deleting teacher', error: error.message });
  }
};
