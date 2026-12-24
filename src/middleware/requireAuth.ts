import type { RequestHandler } from 'express';
import { User } from '../models/User.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { AppError } from '../utils/AppError.js';

/** Cek DB tiap request agar logout, ganti role, dan nonaktif berlaku seketika. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Silakan login terlebih dahulu.', 'UNAUTHENTICATED');

  const { userId, sessionId } = verifyAccessToken(token);
  const user = await User.findOne({ _id: userId, isActive: true, 'sessions.jti': sessionId }).select('role').lean();
  if (!user) throw new AppError(401, 'Sesi tidak valid atau sudah berakhir.', 'INVALID_TOKEN');

  req.user = { id: userId, role: user.role, sessionId };
  next();
};
