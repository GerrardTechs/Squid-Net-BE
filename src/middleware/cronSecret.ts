import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { safeEqual } from '../utils/timingSafe.js';

export const cronSecret: RequestHandler = (req, _res, next) => {
  if (!safeEqual(req.get('x-cron-secret') ?? '', env.CRON_SECRET)) {
    throw new AppError(401, 'Tidak diizinkan.', 'UNAUTHORIZED');
  }
  next();
};
