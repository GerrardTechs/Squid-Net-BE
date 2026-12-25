import { ServiceTicket } from '../models/ServiceTicket.js';
import { Order } from '../models/Order.js';
import type { Role } from '../constants/roles.js';
import { TRANSITIONS } from '../constants/orderStatus.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, pageMeta, paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import { reconcileAndClose } from './expiryService.js';
import { notify } from './notificationService.js';
import { cancelPaid } from './orderStateService.js';
import { toOrderView } from './orderViews.js';
import type { Actor } from './userService.js';
import type { OrderListQuery, ReviewInput, StatusInput } from '../validators/orderSchemas.js';

type Viewer = Actor & { role: Role };
const notFound = () => new AppError(404, 'Order tidak ditemukan.', 'ORDER_NOT_FOUND');
const badTransition = (from: string, to: string) =>
  new AppError(409, `Status ${from} tidak bisa diubah ke ${to}.`, 'INVALID_TRANSITION');

/** Customer hanya melihat miliknya; order orang lain dibalas 404. */
async function findVisible(id: string, viewer: Viewer) {
  if (viewer.role === 'TEKNISI') throw new AppError(403, 'Anda tidak memiliki akses.', 'FORBIDDEN');
  const order = await Order.findOne({ _id: id, ...(viewer.role === 'CUSTOMER' && { userId: viewer.id }) });
  if (!order) throw notFound();
  return order;
}

export const getOrder = async (id: string, viewer: Viewer) => toOrderView(await findVisible(id, viewer), viewer.role);

export async function listOrders(q: OrderListQuery, viewer: Viewer, ownOnly: boolean) {
  const createdAt = {
    ...(q.from && { $gte: new Date(`${q.from}T00:00:00.000+07:00`) }),
    ...(q.to && { $lte: new Date(`${q.to}T23:59:59.999+07:00`) }),
  };
  const filter = {
    ...(ownOnly && { userId: viewer.id }),
    ...(q.status && { status: q.status }),
    ...(q.orderNumber && { orderNumber: { $regex: escapeRegex(q.orderNumber), $options: 'i' } }),
    ...(q.needsReview && { 'paymentReview.required': true }),
    ...((q.from || q.to) && { createdAt }),
  };
  const { skip, limit } = paginate(q.page, q.limit);
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  const role = ownOnly ? 'CUSTOMER' : viewer.role;
  return { items: orders.map((o) => toOrderView(o, role)), meta: pageMeta(q.page, q.limit, total) };
}

export async function findBySerial(serialNumber: string, viewer: Viewer) {
  const orders = await Order.find({ 'items.serialNumbers': serialNumber }).sort({ createdAt: -1 }).limit(20);
  return orders.map((o) => toOrderView(o, viewer.role));
}

export async function cancelOrder(id: string, viewer: Viewer, note: string) {
  const order = await findVisible(id, viewer);
  if (viewer.role === 'STAFF_GUDANG') throw new AppError(403, 'Anda tidak memiliki akses.', 'FORBIDDEN');

  let done = false;
  if (order.status === 'PENDING_PAYMENT') {
    done = await reconcileAndClose(order, 'CANCELLED', { actorId: viewer.id, note, ipAddress: viewer.ipAddress });
  } else if (viewer.role === 'ADMIN') {
    done = await cancelPaid(order._id, viewer.id, note, viewer.ipAddress);
  }
  const latest = await findVisible(id, viewer);
  if (!done) throw badTransition(latest.status, 'CANCELLED');
  return toOrderView(latest, viewer.role);
}

export async function updateStatus(id: string, input: StatusInput, viewer: Viewer) {
  const updated = await withTransaction(async (session) => {
    const order = await Order.findById(id).session(session);
    if (!order) throw notFound();
    const from = order.status;
    const to = input.status;
    const wrongMethod =
      (to === 'SHIPPED' && order.shippingMethod !== 'MANUAL_SHIPPING') ||
      (to === 'READY_FOR_PICKUP' && order.shippingMethod !== 'PICKUP');
    if (!TRANSITIONS[from].includes(to) || wrongMethod) throw badTransition(from, to);
    if (order.paymentReview?.required) {
      throw new AppError(409, 'Order menunggu peninjauan pembayaran.', 'PAYMENT_UNDER_REVIEW');
    }

    let assigned: Array<{ productId: string; serialNumbers: string[] }> = [];
    if (to === 'SHIPPED' || to === 'READY_FOR_PICKUP') {
      if (to === 'SHIPPED') {
        if (!input.courierName || !input.trackingNumber) {
          throw new AppError(400, 'courierName dan trackingNumber wajib diisi.', 'SHIPPING_INFO_REQUIRED');
        }
        order.set({ courierName: input.courierName, trackingNumber: input.trackingNumber });
      }
      const given = new Map((input.serials ?? []).map((s) => [s.productId, s.serialNumbers]));
      const serialKeys: string[] = [];
      for (const item of order.items) {
        const productId = String(item.productId);
        const serials = given.get(productId) ?? [];
        given.delete(productId);
        const expected = item.requiresSerialNumber ? item.quantity : 0;
        if (serials.length !== expected || new Set(serials).size !== serials.length) {
          throw new AppError(400, `${item.productName} membutuhkan ${expected} serial number unik.`, 'INVALID_SERIALS');
        }
        item.serialNumbers = serials;
        serialKeys.push(...serials.map((sn) => `${productId}:${sn}`));
        if (serials.length) assigned.push({ productId, serialNumbers: serials });
      }
      if (given.size > 0) throw new AppError(400, 'Ada produk yang bukan bagian order ini.', 'INVALID_SERIALS');
      if (await ServiceTicket.exists({ serialKeys: { $in: serialKeys } }).session(session)) {
        throw new AppError(409, 'Serial number sudah terpasang di unit servis.', 'DUPLICATE_SERIAL');
      }
      order.serialKeys = serialKeys;
    }

    order.status = to;
    order.statusHistory.push({ from, to, actorId: viewer.id, note: input.note ?? '' });
    await order.save({ session });

    const audit = { actorId: viewer.id, targetCollection: 'orders', targetId: id, ipAddress: viewer.ipAddress };
    await recordAudit({ ...audit, action: 'ORDER_STATUS_UPDATE', before: { status: from }, after: { status: to } }, session);
    if (assigned.length) await recordAudit({ ...audit, action: 'SERIAL_NUMBER_ASSIGNED', after: assigned }, session);
    return order;
  });

  if (updated.status === 'SHIPPED' || updated.status === 'READY_FOR_PICKUP') {
    notify({ event: 'ORDER_FULFILLED', orderNumber: updated.orderNumber, userId: String(updated.userId) });
  }
  return toOrderView(updated, viewer.role);
}

export async function resolveReview(id: string, input: ReviewInput, viewer: Viewer) {
  return withTransaction(async (session) => {
    const order = await Order.findById(id).session(session);
    if (!order) throw notFound();
    const before = { review: order.paymentReview?.required ?? false, refundStatus: order.refundStatus ?? null };
    order.set({
      'paymentReview.required': false,
      'paymentReview.resolvedAt': new Date(),
      'paymentReview.resolvedBy': viewer.id,
      ...(input.refundStatus && { refundStatus: input.refundStatus }),
    });
    order.statusHistory.push({ from: order.status, to: order.status, actorId: viewer.id, note: input.note });
    await order.save({ session });
    await recordAudit(
      {
        actorId: viewer.id,
        action: 'REFUND_MARKED',
        targetCollection: 'orders',
        targetId: id,
        before,
        after: { review: false, refundStatus: order.refundStatus ?? null, note: input.note },
        ipAddress: viewer.ipAddress,
      },
      session,
    );
    return toOrderView(order, viewer.role);
  });
}
