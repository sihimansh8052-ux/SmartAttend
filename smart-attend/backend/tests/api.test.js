import assert from 'assert';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Subject from '../models/Subject.js';
import AttendanceSession from '../models/AttendanceSession.js';
import Attendance from '../models/Attendance.js';
import { connectDB, closeDB } from '../utils/db.js';

dotenv.config();

// Enforce using the memory DB server for isolated test suite run
process.env.USE_MEMORY_DB = 'true';

const runTests = async () => {
  console.log('--- STARTING BACKEND INTEGRATION TESTS ---');
  await connectDB();

  try {
    // Clear test collections
    await User.deleteMany({});
    await Student.deleteMany({});
    await Teacher.deleteMany({});
    await Subject.deleteMany({});
    await AttendanceSession.deleteMany({});
    await Attendance.deleteMany({});

    console.log('1. Testing User Auth Hashing and Comparison...');
    const user = new User({
      email: 'teststudent@college.edu',
      password: 'studentpassword123',
      role: 'student'
    });
    await user.save();
    
    // Check hashing
    assert.ok(user.password !== 'studentpassword123', 'Password must be hashed on save');
    const isMatch = await user.comparePassword('studentpassword123');
    assert.strictEqual(isMatch, true, 'bcrypt compare must validate correct passwords');
    
    const isMismatch = await user.comparePassword('wrongpassword');
    assert.strictEqual(isMismatch, false, 'bcrypt compare must reject wrong passwords');

    console.log('2. Testing Student Fields & Roll Constraints...');
    const student = await Student.create({
      studentId: 'TS001',
      rollNumber: 'TCS01',
      name: 'Tester Student',
      email: 'teststudent@college.edu',
      department: 'Computer Science',
      course: 'B.Tech CSE',
      semester: 3,
      section: 'A'
    });
    assert.strictEqual(student.name, 'Tester Student');

    // Test duplicate rollNumber
    try {
      await Student.create({
        studentId: 'TS002',
        rollNumber: 'TCS01', // duplicate roll
        name: 'Second Student',
        email: 'second@college.edu',
        department: 'Computer Science',
        course: 'B.Tech CSE',
        semester: 3,
        section: 'A'
      });
      assert.fail('Should have failed to create student with duplicate roll number');
    } catch (err) {
      assert.ok(err.code === 11000, 'Should return MongoDB duplicate key error code 11000');
    }

    console.log('3. Testing Subject Assignment to Instructor...');
    const teacher = await Teacher.create({
      teacherId: 'TT001',
      name: 'Faculty Instructor',
      email: 'faculty@college.edu',
      department: 'Computer Science'
    });
    
    const subject = await Subject.create({
      subjectCode: 'TCS301',
      subjectName: 'Test Data Structures',
      department: 'Computer Science',
      semester: 3,
      teacher: teacher._id
    });
    assert.strictEqual(subject.teacher.toString(), teacher._id.toString());

    console.log('4. Testing Session Creation...');
    const startTime = new Date();
    const expiryTime = new Date(startTime.getTime() + 10 * 60 * 1000);
    const session = await AttendanceSession.create({
      subject: subject._id,
      teacher: teacher._id,
      class: 'B.Tech CSE',
      section: 'A',
      startTime,
      expiryTime,
      status: 'active',
      qrToken: 'SIGNED_MOCK_TOKEN_STRING'
    });
    assert.strictEqual(session.status, 'active');

    console.log('5. Testing Check-in and Upholding Uniqueness...');
    const mark1 = await Attendance.create({
      student: student._id,
      session: session._id,
      subject: subject._id,
      date: new Date(),
      time: '11:15 AM',
      status: 'present',
      markedBy: user._id,
      method: 'QR'
    });
    assert.strictEqual(mark1.status, 'present');

    // Duplicate check-in assertion
    try {
      await Attendance.create({
        student: student._id,
        session: session._id,
        subject: subject._id,
        date: new Date(),
        time: '11:20 AM',
        status: 'present',
        markedBy: user._id,
        method: 'QR'
      });
      assert.fail('Should have failed due to duplicate session mark check constraints');
    } catch (err) {
      assert.ok(err.code === 11000, 'Database unique constraint index must throw duplicate error');
    }

    console.log('6. Testing Manual Register Updates...');
    // Log student check-in as absent
    const filter = {
      student: student._id,
      subject: subject._id,
      date: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lte: new Date(new Date().setHours(23, 59, 59, 999))
      }
    };
    
    // Verify upsert overrides the manual entries
    const updatedMark = await Attendance.findOneAndUpdate(
      filter,
      { status: 'present', method: 'MANUAL', time: '11:45 AM', markedBy: user._id },
      { new: true, upsert: true }
    );
    assert.strictEqual(updatedMark.method, 'MANUAL');
    assert.strictEqual(updatedMark.status, 'present');

    console.log('\n✓ ALL BACKEND SYSTEM UNIT TESTS PASSED SUCCESSFULLY!');
  } catch (error) {
    console.error('\n✗ TEST SUITE ENCOUNTERED FAILURES:', error.message);
    process.exit(1);
  } finally {
    await closeDB();
    console.log('Test database connection closed.');
    process.exit(0);
  }
};

runTests();
