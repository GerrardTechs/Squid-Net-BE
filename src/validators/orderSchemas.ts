import { z } from 'zod';
import { ORDER_STATUSES, SHIPPING_METHODS } from '../constants/orderStatus.js';
import { email, phoneNumber } from './authSchemas.js';
import { objectId, paginationQuery } from './commonSchemas.js';

const quantity = z.number().int().min(1).max(100);
export const serial = z.string().trim().toUpperCase().min(3).max(80).regex(/^[A-Z0-9 ._/-]+$/);

export const addItemSchema = z.object({ productId: objectId, quantity }).strict();
export const setItemSchema = z.object({ quantity }).strict();

export const checkoutSchema = z
  .object({
    shippingMethod: z.enum(SHIPPING_METHODS),
    customerDetails: z
      .object({
        fullName: z.string().trim().min(2).max(100),
        phoneNumber,
        email: email.optional(),
        address: z.string().trim().min(10, 'Alamat minimal 10 karakter.').max(500).optional(),
        notes: z.string().trim().max(500).optional(),
      })
      .strict(),
  })
  .strict()
  .refine((v) => v.shippingMethod === 'PICKUP' || v.customerDetails.address, {
    path: ['customerDetails', 'address'],
    message: 'Alamat wajib untuk pengiriman.',
  });

export const orderListQuery = paginationQuery.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  orderNumber: z.string().trim().max(40).optional(),
  needsReview: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export const cancelSchema = z.object({ note: z.string().trim().max(300).default('Dibatalkan') }).strict();
export const statusSchema = z
  .object({
    status: z.enum(['PACKING', 'SHIPPED', 'READY_FOR_PICKUP', 'COMPLETED']),
    courierName: z.string().trim().min(2).max(60).optional(),
    trackingNumber: z.string().trim().min(3).max(80).optional(),
    serials: z.array(z.object({ productId: objectId, serialNumbers: z.array(serial).max(100) }).strict()).max(50).optional(),
    note: z.string().trim().max(300).optional(),
  })
  .strict();
export const reviewSchema = z
  .object({ note: z.string().trim().min(5).max(500), refundStatus: z.enum(['PENDING', 'DONE']).optional() })
  .strict();
export const serialParams = z.object({ serialNumber: serial });
export const cartParams = z.object({ productId: objectId });
export const webhookSchema = z.looseObject({
  order_id: z.string().min(1).max(150),
  status_code: z.string().max(10),
  gross_amount: z.string().max(30),
  signature_key: z.string().length(128),
  transaction_status: z.string().max(50),
  fraud_status: z.string().nullish(),
  transaction_id: z.string().nullish(),
  payment_type: z.string().nullish(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type OrderListQuery = z.infer<typeof orderListQuery>;
export type StatusInput = z.infer<typeof statusSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
