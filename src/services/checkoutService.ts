import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { Cart } from '../models/Cart.js';
import { Order, type OrderDoc } from '../models/Order.js';
import { getEffectivePrice, Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { generateOrderNumber } from '../utils/orderNumber.js';
import { withTransaction } from '../utils/withTransaction.js';
import { runIdempotent } from './idempotencyService.js';
import { applyStockChange } from './inventoryService.js';
import { createSnapTransaction } from './midtransService.js';
import { notify } from './notificationService.js';
import { closePending } from './orderStateService.js';
import type { CheckoutInput } from '../validators/orderSchemas.js';

const result = (o: OrderDoc) => ({
  orderId: o.id as string,
  orderNumber: o.orderNumber,
  totalAmount: o.totalAmount,
  expiresAt: o.expiresAt.toISOString(),
  midtransToken: o.midtransToken!,
  midtransRedirectUrl: o.midtransRedirectUrl!,
});

/** Transaksi DB saja: reservasi stok, buat order, kosongkan cart. Boleh diulang driver. */
function createPendingOrder(userId: string, key: string, input: CheckoutInput) {
  const orderId = new Types.ObjectId();
  const orderNumber = generateOrderNumber();

  return withTransaction(async (session) => {
    const cart = await Cart.findOne({ userId }).session(session);
    if (!cart || cart.items.length === 0) throw new AppError(400, 'Keranjang kosong.', 'CART_EMPTY');

    const items = [];
    for (const { productId, quantity } of cart.items) {
      await applyStockChange(
        {
          productId: String(productId),
          type: 'RESERVED',
          reservedDelta: quantity,
          requireActive: true,
          referenceType: 'ORDER',
          referenceId: orderNumber,
          actorId: userId,
        },
        session,
      );
      // Harga selalu diambil dari DB (otomatis pakai promoPrice jika promo aktif).
      const p = await Product.findById(productId).select('+costPrice').session(session).orFail();
      const effectivePrice = getEffectivePrice(p);
      items.push({
        productId: p._id,
        productName: p.name,
        sku: p.sku,
        costPrice: p.costPrice,
        sellingPrice: effectivePrice,
        quantity,
        requiresSerialNumber: p.requiresSerialNumber,
      });
    }

    const subtotal = items.reduce((sum, i) => sum + i.sellingPrice * i.quantity, 0);
    const shippingCost = input.shippingMethod === 'PICKUP' ? 0 : env.SHIPPING_FLAT_COST;
    const [order] = await Order.create(
      [
        {
          _id: orderId,
          orderNumber,
          userId,
          idempotencyKey: key,
          items,
          subtotal,
          shippingCost,
          totalAmount: subtotal + shippingCost,
          shippingMethod: input.shippingMethod,
          customerDetails: input.customerDetails,
          expiresAt: new Date(Date.now() + env.ORDER_EXPIRY_MINUTES * 60_000),
        },
      ],
      { session },
    );
    cart.items.splice(0);
    await cart.save({ session });
    return order!;
  });
}

async function placeOrder(userId: string, key: string, input: CheckoutInput) {
  const previous = await Order.findOne({ userId, idempotencyKey: key });
  if (previous) {
    if (previous.midtransToken) return result(previous);
    await closePending(previous._id, 'CANCELLED', { actorId: null, note: 'Checkout terputus', restoreCart: true });
  }

  const order = await createPendingOrder(userId, key, input);
  try {
    const snap = await createSnapTransaction({
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      items: [
        ...order.items.map((i) => ({ id: i.sku, name: i.productName, price: i.sellingPrice, quantity: i.quantity })),
        ...(order.shippingCost ? [{ id: 'SHIPPING', name: 'Ongkos kirim', price: order.shippingCost, quantity: 1 }] : []),
      ],
      customer: input.customerDetails,
      finishUrl: `${env.FRONTEND_URL}/orders/${order.id}`,
    });
    order.set({ midtransToken: snap.token, midtransRedirectUrl: snap.redirectUrl });
    await order.save();
  } catch (err) {
    await closePending(order._id, 'CANCELLED', { actorId: null, note: 'Gagal membuat pembayaran', restoreCart: true });
    throw err;
  }
  notify({ event: 'ORDER_CREATED', orderNumber: order.orderNumber, userId });
  return result(order);
}

export const checkout = (userId: string, key: string, input: CheckoutInput) =>
  runIdempotent(userId, 'checkout', key, input, () => placeOrder(userId, key, input));