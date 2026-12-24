import type { Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { Order } from '../models/Order.js';
import { getStatus, verifySignature } from '../services/midtransService.js';
import { applyPaymentStatus } from '../services/paymentService.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function midtrans(req: Request, res: Response) {
  if (verifySignature(req.body)) {
    const order = await Order.findOne({ orderNumber: req.body.order_id });
    // Tombol "test notification" Midtrans memakai order_id fiktif: tetap 200.
    if (order) await applyPaymentStatus(order, req.body);
    else logger.warn({ orderId: req.body.order_id }, 'Webhook untuk order tidak dikenal');
    sendSuccess(res, null);
    return;
  }

  // Fallback aman: abaikan status di req.body, ambil status asli dari API Midtrans.
  const order = await Order.findOne({ orderNumber: req.body.order_id });
  if (!order) {
    throw new AppError(403, 'Signature tidak valid.', 'INVALID_SIGNATURE');
  }

  logger.warn({ orderId: req.body.order_id }, 'Signature tidak cocok, verifikasi ulang via getStatus');
  const verifiedStatus = await getStatus(order.orderNumber);
  if (!verifiedStatus) {
    throw new AppError(403, 'Signature tidak valid.', 'INVALID_SIGNATURE');
  }

  await applyPaymentStatus(order, verifiedStatus);
  sendSuccess(res, null);
}