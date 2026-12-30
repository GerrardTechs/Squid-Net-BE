import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { sendFeedbackToTelegram } from '../services/telegramService.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak laporan dikirim. Silakan coba lagi dalam 15 menit.',
    errorCode: 'RATE_LIMITED',
  },
});

const feedbackSchema = z
  .object({
    category: z.enum([
      'Pelayanan Warnet',
      'Kendala PC / PS / Koneksi',
      'Bug / Kendala Website',
      'Saran & Masukan',
    ]),
    name: z.string().trim().max(60).optional().default(''),
    contact: z.string().trim().max(40).optional().default(''),
    location: z.string().trim().max(40).optional().default(''),
    message: z.string().trim().min(5, 'Pesan minimal 5 karakter.').max(1000),
  })
  .strict();

router.post('/', feedbackLimiter, async (req, res, next) => {
  try {
    const parsed = feedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || 'Data laporan tidak valid.',
        'VALIDATION_ERROR',
      );
    }

    await sendFeedbackToTelegram(parsed.data);
    sendSuccess(res, null, {
      status: 201,
      message: 'Terima kasih! Laporan kamu sudah diteruskan ke tim SQUID.NET.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;