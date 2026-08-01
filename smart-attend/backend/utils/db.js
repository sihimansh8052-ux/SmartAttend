import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer;

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smartattend';
  const useMemoryDB = process.env.USE_MEMORY_DB === 'true';

  if (useMemoryDB) {
    try {
      console.log('Starting MongoMemoryServer (Forced In-Memory DB)...');
      mongoServer = await MongoMemoryServer.create();
      const mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
      console.log(`MongoDB In-Memory Connected at: ${mongoUri}`);
      return mongoUri;
    } catch (err) {
      console.error('Failed to spin up forced in-memory database:', err);
    }
  }

  try {
    console.log(`Connecting to MongoDB URI: ${uri}`);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000
    });
    console.log('MongoDB Connected successfully to database server.');
    return uri;
  } catch (err) {
    console.warn(`Could not connect to MongoDB server: ${err.message}. Falling back to In-Memory Database...`);
    try {
      mongoServer = await MongoMemoryServer.create();
      const mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
      console.log(`MongoDB In-Memory Connected (Fallback) at: ${mongoUri}`);
      return mongoUri;
    } catch (fallbackErr) {
      console.error('Failed to start MongoDB Memory Server fallback:', fallbackErr);
      throw fallbackErr;
    }
  }
};

export const closeDB = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
};
