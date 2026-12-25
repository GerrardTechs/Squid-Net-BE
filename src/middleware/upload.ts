import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const uploadSingleImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_BYTES, files: 1, fields: 0 },
}).single('image'); // isi file divalidasi di storageService

export const uploadProductImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_BYTES, files: 4, fields: 0 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    return cb(new AppError(415, 'Hanya gambar JPEG, PNG, atau WebP.', 'UNSUPPORTED_IMAGE'));
  },
}).array('images', 4);
