import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/** Perlindungan CSRF untuk endpoint berbasis cookie. Client non-browser tidak mengirim Origin. */
export const originCheck: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin && !env.CORS_ORIGINS.includes(origin)) {
    throw new AppError(403, 'Origin tidak diizinkan.', 'ORIGIN_NOT_ALLOWED');
  }
  next();
};
