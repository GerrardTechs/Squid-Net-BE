import { rateLimit } from 'express-rate-limit';
import { sendError } from '../utils/apiResponse.js';

const limiter = (limit: number, windowMinutes: number, skipSuccessfulRequests = false) =>
  rateLimit({
    windowMs: windowMinutes * 60_000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, 'Terlalu banyak permintaan. Coba lagi nanti.', 'RATE_LIMITED'),
  });

export const globalLimiter = limiter(300, 15);
export const loginLimiter = limiter(10, 15, true);
export const registerLimiter = limiter(10, 60);
export const refreshLimiter = limiter(60, 15);
/** Per user (dipasang setelah requireAuth). */
export const checkoutLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 10,
  keyGenerator: (req) => req.user!.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => sendError(res, 429, 'Terlalu banyak percobaan checkout. Coba lagi nanti.', 'RATE_LIMITED'),
});
