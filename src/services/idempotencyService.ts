import { createHash } from 'node:crypto';
import { IdempotencyKey } from '../models/IdempotencyKey.js';
import { AppError } from '../utils/AppError.js';

export const hashRequest = (body: unknown) => createHash('sha256').update(JSON.stringify(body)).digest('hex');
export const inOneDay = () => new Date(Date.now() + 86_400_000);
export const keyReused = () =>
  new AppError(422, 'Idempotency-Key sudah dipakai untuk permintaan berbeda.', 'IDEMPOTENCY_KEY_REUSED');

/** Klaim key, jalankan `work`, simpan hasilnya. Gagal = key dilepas agar bisa dicoba lagi. */
export async function runIdempotent<T>(userId: string, scope: string, key: string, body: unknown, work: () => Promise<T>) {
  const filter = { userId, scope, key };
  const requestHash = hashRequest(body);
  const lockedUntil = () => new Date(Date.now() + 60_000);

  try {
    await IdempotencyKey.create({ ...filter, requestHash, status: 'PROCESSING', lockedUntil: lockedUntil(), expiresAt: inOneDay() });
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    const existing = await IdempotencyKey.findOne(filter).lean();
    if (existing && existing.requestHash !== requestHash) throw keyReused();
    if (existing?.status === 'COMPLETED') return existing.response as T;
    // Ambil alih hanya bila proses sebelumnya sudah lama mati.
    const taken = await IdempotencyKey.updateOne(
      { ...filter, status: 'PROCESSING', lockedUntil: { $lt: new Date() } },
      { $set: { lockedUntil: lockedUntil() } },
    );
    if (taken.modifiedCount === 0) throw new AppError(409, 'Permintaan yang sama sedang diproses.', 'REQUEST_IN_PROGRESS');
  }

  try {
    const response = await work();
    await IdempotencyKey.updateOne(filter, { $set: { status: 'COMPLETED', response } });
    return response;
  } catch (err) {
    await IdempotencyKey.deleteOne(filter);
    throw err;
  }
}
