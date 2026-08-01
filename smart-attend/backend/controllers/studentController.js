import Student from '../models/Student.js';
import User from '../models/User.js';

// Get all students with pagination, search, and filters
export const getStudents = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const department = req.query.department || '';
    const course = req.query.course || '';
    const semester = req.query.semester || '';
    const section = req.query.section || '';

    const query = {};

    // Apply filters
    if (department) query.department = department;
    if (course) query.course = course;
    if (semester) query.semester = parseInt(semester);
    if (section) query.section = section;

    // Apply search
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Student.countDocuments(query);
    const students = await Student.find(query)
      .sort({ studentId: 1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      students,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    console.error('getStudents Error:', error);
    res.status(500).json({ message: 'Server error retrieving students', error: error.message });
  }
};

// Get a single student by reference ID or custom student DB ObjectId
export const getStudentById = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    res.json(student);
  } catch (error) {
    console.error('getStudentById Error:', error);
    res.status(500).json({ message: 'Server error retrieving student details', error: error.message });
  }
};

// Create a new student (and their User auth account)
export const createStudent = async (req, res) => {
  const studentData = req.body;

  try {
    // Check if email or roll number or studentId already exists
    const emailExists = await Student.findOne({ email: studentData.email.toLowerCase() });
    if (emailExists) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const rollExists = await Student.findOne({ rollNumber: studentData.rollNumber.toUpperCase() });
    if (rollExists) {
      return res.status(400).json({ message: 'Roll number already registered' });
    }

    const idExists = await Student.findOne({ studentId: studentData.studentId.toUpperCase() });
    if (idExists) {
      return res.status(400).json({ message: 'Student ID already registered' });
    }

    // Save Student
    const student = new Student({
      ...studentData,
      email: studentData.email.toLowerCase(),
      rollNumber: studentData.rollNumber.toUpperCase(),
      studentId: studentData.studentId.toUpperCase(),
      section: studentData.section.toUpperCase()
    });

    const savedStudent = await student.save();

    // Create User account
    const defaultPassword = studentData.password || studentData.rollNumber.toLowerCase() || 'student123';
    const user = new User({
      email: savedStudent.email,
      password: defaultPassword,
      role: 'student',
      referenceId: savedStudent._id,
      roleModel: 'Student'
    });
    await user.save();

    res.status(201).json(savedStudent);
  } catch (error) {
    console.error('createStudent Error:', error);
    res.status(500).json({ message: 'Server error creating student', error: error.message });
  }
};

// Update an existing student
export const updateStudent = async (req, res) => {
  try {
    const studentId = req.params.id;
    const oldStudent = await Student.findById(studentId);
    if (!oldStudent) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Check duplicate student fields if email/roll/ID changed
    if (req.body.email && req.body.email.toLowerCase() !== oldStudent.email) {
      const emailExists = await Student.findOne({ email: req.body.email.toLowerCase() });
      if (emailExists) return res.status(400).json({ message: 'Email already registered' });
    }
    if (req.body.rollNumber && req.body.rollNumber.toUpperCase() !== oldStudent.rollNumber) {
      const rollExists = await Student.findOne({ rollNumber: req.body.rollNumber.toUpperCase() });
      if (rollExists) return res.status(400).json({ message: 'Roll number already registered' });
    }
    if (req.body.studentId && req.body.studentId.toUpperCase() !== oldStudent.studentId) {
      const idExists = await Student.findOne({ studentId: req.body.studentId.toUpperCase() });
      if (idExists) return res.status(400).json({ message: 'Student ID already registered' });
    }

    // Perform Student update
    const updatedStudent = await Student.findByIdAndUpdate(
      studentId,
      {
        ...req.body,
        email: req.body.email ? req.body.email.toLowerCase() : oldStudent.email,
        rollNumber: req.body.rollNumber ? req.body.rollNumber.toUpperCase() : oldStudent.rollNumber,
        studentId: req.body.studentId ? req.body.studentId.toUpperCase() : oldStudent.studentId,
        section: req.body.section ? req.body.section.toUpperCase() : oldStudent.section
      },
      { new: true }
    );

    // Sync Auth Email if updated
    if (req.body.email && req.body.email.toLowerCase() !== oldStudent.email) {
      await User.findOneAndUpdate(
        { referenceId: studentId, roleModel: 'Student' },
        { email: req.body.email.toLowerCase() }
      );
    }

    // Update password if present
    if (req.body.password) {
      const userObj = await User.findOne({ referenceId: studentId, roleModel: 'Student' });
      if (userObj) {
        userObj.password = req.body.password;
        await userObj.save();
      }
    }

    res.json(updatedStudent);
  } catch (error) {
    console.error('updateStudent Error:', error);
    res.status(500).json({ message: 'Server error updating student', error: error.message });
  }
};

// Delete student and their Auth account
export const deleteStudent = async (req, res) => {
  try {
    const studentId = req.params.id;
    const student = await Student.findByIdAndDelete(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Delete User login credential
    await User.findOneAndDelete({ referenceId: studentId, roleModel: 'Student' });

    res.json({ message: 'Student and authentication credentials deleted successfully' });
  } catch (error) {
    console.error('deleteStudent Error:', error);
    res.status(500).json({ message: 'Server error deleting student', error: error.message });
  }
};
