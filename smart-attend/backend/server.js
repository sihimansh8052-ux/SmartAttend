import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './utils/db.js';
import User from './models/User.js';
import { seedDatabase } from './utils/seeder.js';

// Import Routes
import authRoutes from './routes/authRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import teacherRoutes from './routes/teacherRoutes.js';
import subjectRoutes from './routes/subjectRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import faceRoutes from './routes/faceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Configure CORS
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return callback(null, true);
    }
    return callback(null, process.env.CLIENT_URL || 'http://localhost:5173');
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// File-based debugging middleware for login requests
import fs from 'fs';
import path from 'path';

app.use(async (req, res, next) => {
  if (req.path === '/api/auth/login') {
    const logPath = 'c:/Users/Administrator/Desktop/ASA/smart-attend/backend/debug.log';
    const timestamp = new Date().toISOString();
    let logMsg = `[${timestamp}] Login Request: ${JSON.stringify(req.body)}\n`;
    
    try {
      const user = await User.findOne({ email: req.body.email?.toLowerCase() });
      if (!user) {
        logMsg += `  Result: User not found in database for email: ${req.body.email}\n`;
      } else {
        logMsg += `  Result: User found in DB. Role: ${user.role}, Hash: ${user.password}\n`;
        const isMatch = await user.comparePassword(req.body.password || '');
        logMsg += `  Password Compare Result: ${isMatch ? 'MATCH' : 'MISMATCH'}\n`;
      }
    } catch (err) {
      logMsg += `  Error during debug query: ${err.message}\n`;
    }
    
    fs.appendFileSync(logPath, logMsg);
  }
  next();
});

// Socket.IO Setup
const io = new Server(server, {
  cors: corsOptions
});

// Set socket.io instance on express app to access inside controllers
app.set('socketio', io);

// Socket.IO Events
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Instructors can join their active session room to receive real-time updates
  socket.on('joinSession', (sessionId) => {
    socket.join(sessionId.toString());
    console.log(`Socket ${socket.id} joined session room: ${sessionId}`);
  });

  socket.on('leaveSession', (sessionId) => {
    socket.leave(sessionId.toString());
    console.log(`Socket ${socket.id} left session room: ${sessionId}`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/face', faceRoutes);
app.use('/api/notifications', notificationRoutes);

// Root route for check-ups
app.get('/', (req, res) => {
  res.json({ message: 'SmartAttend API is running successfully.' });
});

// Centralized error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    message: 'An internal server error occurred',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 5000;

// Connect Database then listen on Port
connectDB().then(async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('User database is empty. Performing automatic database seeding...');
      await seedDatabase();
    }
  } catch (seedErr) {
    console.error('Error verifying database seed state:', seedErr);
  }

  server.listen(PORT, () => {
    console.log(`Server running in mode: ${process.env.NODE_ENV || 'development'} on port: ${PORT}`);
  });
}).catch((err) => {
  console.error('Failed to initialize database connection. Exiting...', err);
  process.exit(1);
});
