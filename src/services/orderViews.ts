import type { OrderDoc } from '../models/Order.js';
import type { Role } from '../constants/roles.js';

export function toOrderView(o: OrderDoc, role: Role) {
  const staff = role !== 'CUSTOMER';
  return {
    id: o.id as string,
    orderNumber: o.orderNumber,
    orderChannel: o.orderChannel,
    status: o.status,
    items: o.items.map((i) => ({
      productId: String(i.productId),
      productName: i.productName,
      sku: i.sku,
      sellingPrice: i.sellingPrice,
      quantity: i.quantity,
      requiresSerialNumber: i.requiresSerialNumber,
      serialNumbers: i.serialNumbers,
      ...(role === 'ADMIN' && { costPrice: i.costPrice }),
    })),
    subtotal: o.subtotal,
    shippingCost: o.shippingCost,
    totalAmount: o.totalAmount,
    shippingMethod: o.shippingMethod,
    customerDetails: o.customerDetails,
    courierName: o.courierName ?? null,
    trackingNumber: o.trackingNumber ?? null,
    expiresAt: o.expiresAt,
    paidAt: o.paidAt ?? null,
    paymentType: o.paymentType ?? null,
    midtransRedirectUrl: !staff && o.status === 'PENDING_PAYMENT' ? (o.midtransRedirectUrl ?? null) : null,
    refundStatus: o.refundStatus ?? null,
    createdAt: o.createdAt,
    ...(staff && {
      userId: String(o.userId),
      paymentReview: o.paymentReview,
      statusHistory: o.statusHistory,
      returns: o.returns,
    }),
  };
}
