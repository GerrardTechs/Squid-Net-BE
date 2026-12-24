import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { isProduction } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';

export const notFound: RequestHandler = (req, res) => {
  sendError(res, 404, `Route ${req.method} ${req.path} tidak ditemukan.`, 'ROUTE_NOT_FOUND');
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errorCode, err.meta ?? null);
  }
  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    return sendError(res, tooLarge ? 413 : 400, tooLarge ? 'Ukuran file terlalu besar.' : 'Upload tidak valid.', 'UPLOAD_ERROR');
  }
  if (err instanceof ZodError) {
    const errors = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return sendError(res, 400, 'Data yang dikirim tidak valid.', 'VALIDATION_ERROR', { errors });
  }
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, 'Data yang dikirim tidak valid.', 'VALIDATION_ERROR');
  }
  if (err?.code === 11000 && err.keyPattern?.serialKeys) {
    return sendError(res, 409, 'Serial number sudah tercatat di order lain.', 'DUPLICATE_SERIAL');
  }
  if (err?.code === 11000) {
    return sendError(res, 409, 'Data sudah terdaftar.', 'DUPLICATE_KEY', {
      fields: Object.keys(err.keyPattern ?? {}),
    });
  }
  // Error dari body parser (JSON rusak, payload terlalu besar)
  if (typeof err?.type === 'string' && err.status >= 400 && err.status < 500) {
    return sendError(res, err.status, 'Request body tidak valid.', 'BAD_REQUEST');
  }

  req.log.error({ err }, 'Unhandled error');
  return sendError(
    res,
    500,
    'Terjadi kesalahan internal pada server.',
    'INTERNAL_ERROR',
    isProduction ? null : { stack: err?.stack },
  );
};
