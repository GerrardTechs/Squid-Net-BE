/** Menerapkan status Midtrans (dari webhook, cron, atau cek saat batal) ke order. */
import { Order, type OrderDoc } from '../models/Order.js';
import { logger } from '../config/logger.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import type { MidtransStatus } from './midtransService.js';
import { notify } from './notificationService.js';
import { closePending, markPaid } from './orderStateService.js';

export const isPaid = (s: MidtransStatus) =>
  s.transaction_status === 'settlement' || (s.transaction_status === 'capture' && s.fraud_status === 'accept');

const REFUNDS = ['refund', 'partial_refund', 'chargeback', 'partial_chargeback'];

async function flag(order: OrderDoc, reason: string, extra: Record<string, unknown> = {}) {
  const flagged = await withTransaction(async (session) => {
    const result = await Order.updateOne(
      { _id: order._id, 'paymentReview.reason': { $ne: reason } },
      { $set: { paymentReview: { required: true, reason }, ...extra } },
      { session },
    );
    if (result.modifiedCount === 0) return false;
    await recordAudit(
      { actorId: null, action: 'PAYMENT_ANOMALY', targetCollection: 'orders', targetId: order.id, after: { reason } },
      session,
    );
    return true;
  });
  if (flagged) notify({ event: 'PAYMENT_ANOMALY', orderNumber: order.orderNumber, userId: String(order.userId), detail: reason });
}

export async function applyPaymentStatus(order: OrderDoc, status: MidtransStatus): Promise<void> {
  const state = status.transaction_status;

  if (isPaid(status)) {
    if (Number(status.gross_amount) !== order.totalAmount) return flag(order, 'AMOUNT_MISMATCH');
    const info = { paymentType: status.payment_type, transactionId: status.transaction_id };
    if (await markPaid(order._id, info)) {
      notify({ event: 'ORDER_PAID', orderNumber: order.orderNumber, userId: String(order.userId) });
      return;
    }
    const latest = await Order.findById(order._id);
    // Uang masuk setelah order ditutup tanpa pernah PAID: harus ditinjau admin.
    if (latest && !latest.paidAt && ['EXPIRED', 'CANCELLED'].includes(latest.status)) {
      await flag(latest, 'PAID_AFTER_CLOSED', { refundStatus: 'PENDING' });
    }
    return;
  }
  if (state === 'expire' || state === 'cancel') {
    await closePending(order._id, state === 'expire' ? 'EXPIRED' : 'CANCELLED', { actorId: null, note: `Midtrans: ${state}` });
    return;
  }
  if (REFUNDS.includes(state)) return flag(order, state.toUpperCase());
  // pending, deny, challenge: pelanggan masih bisa membayar; biarkan expiry yang menutup.
  logger.info({ orderNumber: order.orderNumber, state }, 'Status pembayaran belum final');
}
