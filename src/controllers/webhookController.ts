import type { Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { Order } from '../models/Order.js';
import { getStatus, verifySignature, type MidtransStatus } from '../services/midtransService.js';
import { ServiceTicket } from '../models/ServiceTicket.js';
import { applyServicePayment } from '../services/servicePaymentService.js';
import { applyPaymentStatus } from '../services/paymentService.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

/** Cari pemilik order_id: order barang (SQN-) atau tiket servis (SVC-). */
async function findTarget(orderId: string) {
  if (orderId.startsWith('SVC-')) {
    const ticket = await ServiceTicket.findOne({ ticketNumber: orderId.replace(/-P\d+$/, '') });
    return ticket && ((status: MidtransStatus) => applyServicePayment(ticket, status));
  }
  const order = await Order.findOne({ orderNumber: orderId });
  return order && ((status: MidtransStatus) => applyPaymentStatus(order, status));
}

export async function midtrans(req: Request, res: Response) {
  const apply = await findTarget(req.body.order_id);

  if (verifySignature(req.body)) {
    // Tombol "test notification" Midtrans memakai order_id fiktif: tetap 200.
    if (apply) await apply(req.body);
    else logger.warn({ orderId: req.body.order_id }, 'Webhook untuk order tidak dikenal');
    sendSuccess(res, null);
    return;
  }

  // Fallback aman: abaikan status di req.body, ambil status asli dari API Midtrans.
  if (!apply) throw new AppError(403, 'Signature tidak valid.', 'INVALID_SIGNATURE');

  logger.warn({ orderId: req.body.order_id }, 'Signature tidak cocok, verifikasi ulang via getStatus');
  const verifiedStatus = await getStatus(req.body.order_id);
  if (!verifiedStatus) throw new AppError(403, 'Signature tidak valid.', 'INVALID_SIGNATURE');

  await apply(verifiedStatus);
  sendSuccess(res, null);
}
