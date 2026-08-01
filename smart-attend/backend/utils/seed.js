import dotenv from 'dotenv';
import { connectDB, closeDB } from './db.js';
import { seedDatabase } from './seeder.js';

dotenv.config();

const seed = async () => {
  try {
    await connectDB();
    await seedDatabase();
  } catch (error) {
    console.error('Seeding command script failed:', error);
  } finally {
    await closeDB();
    console.log('Database seeding connection closed.');
  }
};

seed();
