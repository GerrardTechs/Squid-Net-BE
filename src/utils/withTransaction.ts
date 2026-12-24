import mongoose, { type ClientSession } from 'mongoose';

/** Callback bisa diulang oleh driver: jangan lakukan efek eksternal (HTTP, email) di dalamnya. */
export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session), {
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
    });
  } finally {
    await session.endSession();
  }
}
