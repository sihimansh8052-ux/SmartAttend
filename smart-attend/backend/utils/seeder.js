import User from '../models/User.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Subject from '../models/Subject.js';
import AttendanceSession from '../models/AttendanceSession.js';
import Attendance from '../models/Attendance.js';

export const seedDatabase = async () => {
  try {
    console.log('Clearing existing database collections...');
    await User.deleteMany({});
    await Student.deleteMany({});
    await Teacher.deleteMany({});
    await Subject.deleteMany({});
    await AttendanceSession.deleteMany({});
    await Attendance.deleteMany({});

    console.log('Seeding Administrator...');
    const adminUser = new User({
      email: 'admin@smartattend.com',
      password: 'admin123',
      role: 'admin'
    });
    await adminUser.save();

    console.log('Seeding Instructor details...');
    const teachersData = [
      { teacherId: 'T001', name: 'Dr. Alan Turing', email: 'alan@smartattend.com', department: 'Computer Science' },
      { teacherId: 'T002', name: 'Prof. Grace Hopper', email: 'grace@smartattend.com', department: 'Computer Science' },
      { teacherId: 'T003', name: 'Dr. Nikola Tesla', email: 'nikola@smartattend.com', department: 'Electrical Engineering' }
    ];

    const teachers = [];
    for (const t of teachersData) {
      const teacher = await Teacher.create(t);
      teachers.push(teacher);

      // Create login account
      await User.create({
        email: t.email,
        password: 'teacher123',
        role: 'teacher',
        referenceId: teacher._id,
        roleModel: 'Teacher'
      });
    }

    console.log('Seeding Student records...');
    const students = [];
    
    // Seed 10 CSE Students
    for (let i = 1; i <= 10; i++) {
      const pad = i.toString().padStart(2, '0');
      const studentId = `S26CSE${pad}`;
      const rollNumber = `26CSE${pad}`;
      const email = `student${pad}@smartattend.com`;
      const name = [
        'James Smith', 'John Doe', 'Robert Johnson', 'Michael Brown', 'William David',
        'Mary Miller', 'Patricia Davis', 'Linda Garcia', 'Barbara Rodriguez', 'Elizabeth Wilson'
      ][i - 1];

      const s = await Student.create({
        studentId,
        rollNumber,
        name,
        email,
        phone: `98765432${pad}`,
        dateOfBirth: new Date(2005, 5, i),
        gender: i % 2 === 0 ? 'Female' : 'Male',
        department: 'Computer Science',
        course: 'B.Tech CSE',
        semester: 3,
        section: 'A',
        admissionYear: 2024,
        guardianName: `${name.split(' ')[0]}'s Parent`,
        guardianPhone: `91234567${pad}`,
        address: `${100 + i}, Tech Street, Silicon Valley`
      });
      students.push(s);

      await User.create({
        email,
        password: 'student123',
        role: 'student',
        referenceId: s._id,
        roleModel: 'Student'
      });
    }

    // Seed 10 ECE Students
    for (let i = 1; i <= 10; i++) {
      const pad = (i + 10).toString().padStart(2, '0');
      const studentId = `S26ECE${pad}`;
      const rollNumber = `26ECE${pad}`;
      const email = `student${pad}@smartattend.com`;
      const name = [
        'David Martinez', 'Richard Anderson', 'Joseph Taylor', 'Thomas Thomas', 'Charles Moore',
        'Jennifer Martin', 'Maria Jackson', 'Susan Thompson', 'Margaret White', 'Dorothy Lopez'
      ][i - 1];

      const s = await Student.create({
        studentId,
        rollNumber,
        name,
        email,
        phone: `98765432${pad}`,
        dateOfBirth: new Date(2005, 8, i),
        gender: i % 2 === 0 ? 'Female' : 'Male',
        department: 'Electrical Engineering',
        course: 'B.Tech ECE',
        semester: 3,
        section: 'A',
        admissionYear: 2024,
        guardianName: `${name.split(' ')[0]}'s Parent`,
        guardianPhone: `91234567${pad}`,
        address: `${200 + i}, Sparks Avenue, Edison City`
      });
      students.push(s);

      await User.create({
        email,
        password: 'student123',
        role: 'student',
        referenceId: s._id,
        roleModel: 'Student'
      });
    }

    console.log('Seeding Subject catalog...');
    const subjectsData = [
      { subjectCode: 'CS301', subjectName: 'Data Structures', department: 'Computer Science', semester: 3, teacher: teachers[0]._id },
      { subjectCode: 'CS302', subjectName: 'Database Systems', department: 'Computer Science', semester: 3, teacher: teachers[1]._id },
      { subjectCode: 'CS303', subjectName: 'Operating Systems', department: 'Computer Science', semester: 3, teacher: teachers[0]._id },
      { subjectCode: 'EE301', subjectName: 'Analog Electronics', department: 'Electrical Engineering', semester: 3, teacher: teachers[2]._id },
      { subjectCode: 'EE302', subjectName: 'Signals and Systems', department: 'Electrical Engineering', semester: 3, teacher: teachers[2]._id }
    ];

    const subjects = [];
    for (const sub of subjectsData) {
      const subject = await Subject.create(sub);
      subjects.push(subject);
    }

    console.log('Seeding historical logs (Past 15 school days)...');
    const cseStudents = students.slice(0, 10);
    const eceStudents = students.slice(10, 20);

    const cseSubjects = subjects.slice(0, 3);
    const eceSubjects = subjects.slice(3, 5);

    const createHistory = async (studentGroup, subjectGroup, className) => {
      for (const subject of subjectGroup) {
        const teacher = await Teacher.findById(subject.teacher);
        const teacherUser = await User.findOne({ referenceId: teacher._id });

        for (let dayOffset = 15; dayOffset >= 1; dayOffset--) {
          const date = new Date();
          date.setDate(date.getDate() - dayOffset);
          if (date.getDay() === 0 || date.getDay() === 6) continue; // Skip weekends

          date.setHours(10, 0, 0, 0);
          const expiryTime = new Date(date.getTime() + 60 * 60 * 1000);

          const session = await AttendanceSession.create({
            subject: subject._id,
            teacher: teacher._id,
            class: className,
            section: 'A',
            startTime: date,
            expiryTime,
            status: 'expired',
            qrToken: `MOCK_TOKEN_${subject.subjectCode}_${dayOffset}`
          });

          for (const student of studentGroup) {
            const studentIdx = studentGroup.indexOf(student);
            let presentProbability = 0.85;
            
            if (studentIdx === 1) presentProbability = 0.68; // 68% -> Warning
            if (studentIdx === 2) presentProbability = 0.55; // 55% -> Critical
            if (studentIdx === 3) presentProbability = 0.40; // 40% -> Critical
            
            const isPresent = Math.random() < presentProbability;
            
            await Attendance.create({
              student: student._id,
              session: session._id,
              subject: subject._id,
              date,
              time: '10:15 AM',
              status: isPresent ? 'present' : 'absent',
              markedBy: isPresent ? studentGroup[studentIdx]._id : teacherUser._id,
              method: isPresent ? 'QR' : 'MANUAL'
            });
          }
        }
      }
    };

    await createHistory(cseStudents, cseSubjects, 'B.Tech CSE');
    await createHistory(eceStudents, eceSubjects, 'B.Tech ECE');

    console.log('Seeding execution finished successfully!');
    console.log('\n--- DEMO LOGIN CREDENTIALS ---');
    console.log('Admin:');
    console.log('  Email: admin@smartattend.com');
    console.log('  Password: admin123');
    console.log('Teachers:');
    console.log('  Dr. Alan Turing: alan@smartattend.com / teacher123');
    console.log('  Prof. Grace Hopper: grace@smartattend.com / teacher123');
    console.log('Students:');
    console.log('  James Smith: student01@smartattend.com / student123');
    console.log('  John Doe: student02@smartattend.com / student123 (Low Attendance - Warning)');
    console.log('  Robert Johnson: student03@smartattend.com / student123 (Low Attendance - Critical)');
    console.log('-------------------------------\n');
  } catch (err) {
    console.error('Error during database seed population:', err);
  }
};
