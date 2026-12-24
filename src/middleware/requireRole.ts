import type { RequestHandler } from 'express';
import type { Role } from '../constants/roles.js';
import { AppError } from '../utils/AppError.js';

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw new AppError(401, 'Silakan login terlebih dahulu.', 'UNAUTHENTICATED');
    if (!roles.includes(req.user.role)) throw new AppError(403, 'Anda tidak memiliki akses.', 'FORBIDDEN');
    next();
  };
