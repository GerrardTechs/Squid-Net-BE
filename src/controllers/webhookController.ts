import type { Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { Order } from '../models/Order.js';
import { verifySignature } from '../services/midtransService.js';
import { applyPaymentStatus } from '../services/paymentService.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function midtrans(req: Request, res: Response) {
  if (!verifySignature(req.body)) throw new AppError(403, 'Signature tidak valid.', 'INVALID_SIGNATURE');
  const order = await Order.findOne({ orderNumber: req.body.order_id });
  // Tombol "test notification" Midtrans memakai order_id fiktif: tetap 200.
  if (order) await applyPaymentStatus(order, req.body);
  else logger.warn({ orderId: req.body.order_id }, 'Webhook untuk order tidak dikenal');
  sendSuccess(res, null);
}
