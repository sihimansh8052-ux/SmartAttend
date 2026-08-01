import Subject from '../models/Subject.js';

// Get all subjects
export const getSubjects = async (req, res) => {
  try {
    const subjects = await Subject.find().populate('teacher').sort({ subjectCode: 1 });
    res.json(subjects);
  } catch (error) {
    console.error('getSubjects Error:', error);
    res.status(500).json({ message: 'Server error retrieving subjects', error: error.message });
  }
};

// Get subjects assigned to a specific teacher
export const getTeacherSubjects = async (req, res) => {
  try {
    const teacherId = req.params.teacherId;
    const subjects = await Subject.find({ teacher: teacherId }).populate('teacher').sort({ subjectCode: 1 });
    res.json(subjects);
  } catch (error) {
    console.error('getTeacherSubjects Error:', error);
    res.status(500).json({ message: 'Server error retrieving teacher subjects', error: error.message });
  }
};

// Get single subject details
export const getSubjectById = async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id).populate('teacher');
    if (!subject) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    res.json(subject);
  } catch (error) {
    console.error('getSubjectById Error:', error);
    res.status(500).json({ message: 'Server error retrieving subject', error: error.message });
  }
};

// Create subject
export const createSubject = async (req, res) => {
  const { subjectCode, subjectName, department, semester, teacher } = req.body;

  try {
    const codeExists = await Subject.findOne({ subjectCode: subjectCode.toUpperCase() });
    if (codeExists) {
      return res.status(400).json({ message: 'Subject code already exists' });
    }

    const subject = new Subject({
      subjectCode: subjectCode.toUpperCase(),
      subjectName,
      department,
      semester: parseInt(semester),
      teacher: teacher || null
    });

    const savedSubject = await subject.save();
    res.status(201).json(savedSubject);
  } catch (error) {
    console.error('createSubject Error:', error);
    res.status(500).json({ message: 'Server error creating subject', error: error.message });
  }
};

// Update subject
export const updateSubject = async (req, res) => {
  try {
    const subjectId = req.params.id;
    const oldSubject = await Subject.findById(subjectId);
    if (!oldSubject) {
      return res.status(404).json({ message: 'Subject not found' });
    }

    if (req.body.subjectCode && req.body.subjectCode.toUpperCase() !== oldSubject.subjectCode) {
      const codeExists = await Subject.findOne({ subjectCode: req.body.subjectCode.toUpperCase() });
      if (codeExists) return res.status(400).json({ message: 'Subject code already exists' });
    }

    const updatedSubject = await Subject.findByIdAndUpdate(
      subjectId,
      {
        ...req.body,
        subjectCode: req.body.subjectCode ? req.body.subjectCode.toUpperCase() : oldSubject.subjectCode,
        semester: req.body.semester ? parseInt(req.body.semester) : oldSubject.semester,
        teacher: req.body.teacher || null
      },
      { new: true }
    ).populate('teacher');

    res.json(updatedSubject);
  } catch (error) {
    console.error('updateSubject Error:', error);
    res.status(500).json({ message: 'Server error updating subject', error: error.message });
  }
};

// Delete subject
export const deleteSubject = async (req, res) => {
  try {
    const subject = await Subject.findByIdAndDelete(req.params.id);
    if (!subject) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    res.json({ message: 'Subject deleted successfully' });
  } catch (error) {
    console.error('deleteSubject Error:', error);
    res.status(500).json({ message: 'Server error deleting subject', error: error.message });
  }
};
