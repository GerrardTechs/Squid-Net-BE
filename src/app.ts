import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { sanitize } from './middleware/sanitize.js';
import authRoutes from './routes/authRoutes.js';
import adminProductRoutes from './routes/adminProductRoutes.js';
import productRoutes from './routes/productRoutes.js';
import stockRoutes from './routes/stockRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import checkoutRoutes from './routes/checkoutRoutes.js';
import internalRoutes from './routes/internalRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import adminServiceRoutes from './routes/adminServiceRoutes.js';
import auditLogRoutes from './routes/auditLogRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import serviceTicketRoutes from './routes/serviceTicketRoutes.js';
import adminBannerRoutes from './routes/adminBannerRoutes.js';
import bannerRoutes from './routes/bannerRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import userRoutes from './routes/userRoutes.js';
import { AppError } from './utils/AppError.js';
import feedbackRoutes from './routes/feedbackRoutes.js';

import { publicArenaRouter, adminArenaRouter } from './routes/arenaRoutes.js';

export const app = express();

app.set('trust proxy', env.TRUST_PROXY);
app.use(
  pinoHttp({
    logger,
    genReqId: () => randomUUID(),
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  }),
);
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new AppError(403, 'Origin tidak diizinkan.', 'ORIGIN_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  }),
);

app.use('/health', healthRoutes); // sebelum rate limiter
app.use(express.json({ limit: '100kb' }));
app.use(sanitize);
// Server-to-server: tidak boleh terkena rate limit pengunjung.
app.use('/api/webhooks', webhookRoutes);
app.use('/api/internal', internalRoutes);
app.use(globalLimiter);
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/admin/products', adminProductRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/admin/banners', adminBannerRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/admin/services', adminServiceRoutes);
app.use('/api/service-tickets', serviceTicketRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/arenas', publicArenaRouter);
app.use('/api/admin/arenas', adminArenaRouter);
app.use('/api/feedback', feedbackRoutes);

app.use(notFound);
app.use(errorHandler);
