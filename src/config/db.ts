import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
  });
  // Koleksi & index harus siap sebelum transaksi pertama.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  logger.info('MongoDB terhubung');
}

export const disconnectDB = (): Promise<void> => mongoose.disconnect();

export async function pingDB(): Promise<boolean> {
  const db = mongoose.connection.db;
  if (!db || mongoose.connection.readyState !== 1) return false;
  try {
    await db.admin().ping();
    return true;
  } catch {
    return false;
  }
}
