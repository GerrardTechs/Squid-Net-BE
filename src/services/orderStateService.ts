/** Transisi status yang menggerakkan stok. Semua idempotent lewat update bersyarat status. */
import type { ClientSession } from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Order, type OrderDoc } from '../models/Order.js';
import type { OrderStatus } from '../constants/orderStatus.js';
import { withTransaction } from '../utils/withTransaction.js';
import { applyStockChange } from './inventoryService.js';
import { recordAudit } from './auditService.js';

const history = (from: string, to: string, actorId: string | null, note: string) => ({
  statusHistory: { from, to, actorId, note },
});

async function moveStock(
  order: OrderDoc,
  type: 'OUT_SALE' | 'RELEASED' | 'SALE_CANCELLED',
  actorId: string | null,
  session: ClientSession,
) {
  for (const item of order.items) {
    const q = item.quantity;
    await applyStockChange(
      {
        productId: String(item.productId),
        type,
        onHandDelta: type === 'OUT_SALE' ? -q : type === 'SALE_CANCELLED' ? q : 0,
        reservedDelta: type === 'SALE_CANCELLED' ? 0 : -q,
        referenceType: 'ORDER',
        referenceId: order.orderNumber,
        actorId,
      },
      session,
    );
  }
}

export interface PaymentInfo {
  paymentType?: string | undefined;
  transactionId?: string | undefined;
}

/** true bila order benar-benar berpindah ke PAID. */
export async function markPaid(orderId: unknown, info: PaymentInfo): Promise<boolean> {
  return withTransaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, status: 'PENDING_PAYMENT' },
      {
        $set: { status: 'PAID', paidAt: new Date(), paymentType: info.paymentType, midtransTransactionId: info.transactionId },
        $push: history('PENDING_PAYMENT', 'PAID', null, 'Pembayaran terkonfirmasi'),
      },
      { session, returnDocument: 'after' },
    );
    if (!order) return false;
    await moveStock(order, 'OUT_SALE', null, session);
    return true;
  });
}

export async function closePending(
  orderId: unknown,
  to: Extract<OrderStatus, 'EXPIRED' | 'CANCELLED'>,
  options: { actorId: string | null; note: string; restoreCart?: boolean; ipAddress?: string | undefined },
): Promise<boolean> {
  return withTransaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id: orderId, status: 'PENDING_PAYMENT' },
      {
        $set: { status: to },
        $push: history('PENDING_PAYMENT', to, options.actorId, options.note),
        // Order gagal dibuat: lepas key agar pelanggan bisa checkout ulang.
        ...(options.restoreCart && { $unset: { idempotencyKey: 1 } }),
      },
      { session, returnDocument: 'after' },
    );
    if (!order) return false;
    await moveStock(order, 'RELEASED', options.actorId, session);

    if (options.restoreCart) {
      await Cart.updateOne(
        { userId: order.userId, items: { $size: 0 } },
        { $set: { items: order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })) } },
        { session },
      );
    }
    if (options.actorId) {
      await recordAudit(
        {
          actorId: options.actorId,
          action: 'ORDER_STATUS_UPDATE',
          targetCollection: 'orders',
          targetId: order.id,
          before: { status: 'PENDING_PAYMENT' },
          after: { status: to },
          ipAddress: options.ipAddress,
        },
        session,
      );
    }
    return true;
  });
}

/** Admin membatalkan order yang sudah dibayar: stok kembali, refund dilakukan manual. */
export async function cancelPaid(orderId: unknown, actorId: string, note: string, ipAddress?: string): Promise<boolean> {
  return withTransaction(async (session) => {
    const order = await Order.findOne({ _id: orderId, status: { $in: ['PAID', 'PACKING'] } }).session(session);
    if (!order) return false;
    const from = order.status;
    order.set({ status: 'CANCELLED', refundStatus: 'PENDING' });
    order.statusHistory.push({ from, to: 'CANCELLED', actorId, note });
    await order.save({ session });
    await moveStock(order, 'SALE_CANCELLED', actorId, session);
    await recordAudit(
      {
        actorId,
        action: 'ORDER_STATUS_UPDATE',
        targetCollection: 'orders',
        targetId: order.id,
        before: { status: from },
        after: { status: 'CANCELLED', note },
        ipAddress,
      },
      session,
    );
    return true;
  });
}
