import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Order, type OrderDoc } from '../models/Order.js';
import { expireTransaction, getStatus } from './midtransService.js';
import { closePending } from './orderStateService.js';
import { applyPaymentStatus, isPaid } from './paymentService.js';

/** Sinkron dengan Midtrans lalu tutup. Mengembalikan true bila order berpindah ke `to`. */
export async function reconcileAndClose(
  order: OrderDoc,
  to: 'EXPIRED' | 'CANCELLED',
  options: { actorId: string | null; note: string; ipAddress?: string | undefined },
): Promise<boolean> {
  const status = await getStatus(order.orderNumber);
  if (status && isPaid(status)) {
    await applyPaymentStatus(order, status);
    return false;
  }
  if (status?.transaction_status === 'pending') await expireTransaction(order.orderNumber);
  return closePending(order._id, to, options);
}

export async function expireOrders() {
  const started = Date.now();
  const orders = await Order.find({ status: 'PENDING_PAYMENT', expiresAt: { $lt: new Date() } })
    .sort({ expiresAt: 1 })
    .limit(env.CRON_BATCH_SIZE);
  const summary = { found: orders.length, expired: 0, skipped: 0, failed: 0 };

  for (const order of orders) {
    if (Date.now() - started > 20_000) break; // timeout cron-job.org 30 detik
    try {
      const done = await reconcileAndClose(order, 'EXPIRED', { actorId: null, note: 'Batas waktu bayar habis' });
      summary[done ? 'expired' : 'skipped'] += 1;
    } catch (err) {
      summary.failed += 1;
      logger.error({ err, orderNumber: order.orderNumber }, 'Gagal expire order');
    }
  }
  return summary;
}
