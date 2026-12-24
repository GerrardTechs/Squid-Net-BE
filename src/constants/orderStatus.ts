export const ORDER_STATUSES = [
  'PENDING_PAYMENT', 'PAID', 'PACKING', 'SHIPPED', 'READY_FOR_PICKUP', 'COMPLETED', 'EXPIRED', 'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const SHIPPING_METHODS = ['PICKUP', 'MANUAL_SHIPPING'] as const;

export const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'EXPIRED', 'CANCELLED'],
  PAID: ['PACKING', 'CANCELLED'],
  PACKING: ['SHIPPED', 'READY_FOR_PICKUP', 'CANCELLED'],
  SHIPPED: ['COMPLETED'],
  READY_FOR_PICKUP: ['COMPLETED'],
  COMPLETED: [],
  EXPIRED: [],
  CANCELLED: [],
};
