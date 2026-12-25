import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { fileTypeFromBuffer } from 'file-type';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';

const bucket = () =>
  createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(env.SUPABASE_BUCKET);

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface StoredImage {
  url: string;
  storagePath: string;
}

/** Tipe file dibaca dari isinya, bukan dari mimetype kiriman client. */
export async function detectImage(buffer: Buffer) {
  const type = await fileTypeFromBuffer(buffer);
  if (!type || !ALLOWED.has(type.mime)) {
    throw new AppError(415, 'Hanya gambar JPEG, PNG, atau WebP.', 'UNSUPPORTED_IMAGE');
  }
  return type;
}

export async function removeImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await bucket().remove(paths);
  // Objek yatim lebih aman daripada link rusak; cukup dicatat.
  if (error) logger.error({ err: error, paths }, 'Gagal menghapus gambar di storage');
}

export async function uploadImages(folder: string, files: Express.Multer.File[]): Promise<StoredImage[]> {
  const typed = await Promise.all(files.map(async (f) => ({ buffer: f.buffer, ...(await detectImage(f.buffer)) })));
  const uploaded: StoredImage[] = [];
  try {
    for (const { buffer, ext, mime } of typed) {
      const storagePath = `${folder}/${randomUUID()}.${ext}`;
      const { error } = await bucket().upload(storagePath, buffer, { contentType: mime, cacheControl: '31536000' });
      if (error) {
        logger.error({ err: error }, 'Upload ke storage gagal');
        throw new AppError(502, 'Gagal mengunggah gambar.', 'STORAGE_ERROR');
      }
      uploaded.push({ storagePath, url: bucket().getPublicUrl(storagePath).data.publicUrl });
    }
  } catch (err) {
    await removeImages(uploaded.map((u) => u.storagePath));
    throw err;
  }
  return uploaded;
}

export async function uploadSingle(folder: string, file: Express.Multer.File | undefined): Promise<StoredImage> {
  if (!file) throw new AppError(400, 'Tidak ada file di field "image".', 'NO_FILE');
  const [image] = await uploadImages(folder, [file]);
  return image!;
}
