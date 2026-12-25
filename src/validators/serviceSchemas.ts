import { z } from 'zod';
import { DEVICE_TYPES, TICKET_STATUSES } from '../constants/service.js';
import { phoneNumber } from './authSchemas.js';
import { objectId, paginationQuery } from './commonSchemas.js';
import { serial } from './orderSchemas.js';

const rupiah = z.number().int().min(0).max(100_000_000);
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

const catalogFields = z.object({
  code: text(2, 30).regex(/^[A-Za-z0-9_-]+$/),
  name: text(3, 100),
  deviceTypes: z.array(z.enum(DEVICE_TYPES)).min(1).max(2),
  description: text(5, 2000),
  basePrice: rupiah,
  diagnosisFee: rupiah,
  estimatedDays: z.number().int().min(1).max(90),
});
export const createServiceSchema = catalogFields.strict();
export const updateServiceSchema = catalogFields
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada data yang diubah.');

export const createTicketSchema = z
  .object({
    serviceId: objectId,
    customerDetails: z.object({ fullName: text(2, 100), phoneNumber }).strict(),
    device: z
      .object({
        type: z.enum(DEVICE_TYPES),
        brand: text(1, 60),
        model: text(1, 100),
        serialNumber: text(1, 80).optional(),
        accessories: z.array(text(1, 60)).max(10).default([]),
      })
      .strict(),
    complaint: text(10, 2000),
  })
  .strict();

export const ticketStatusSchema = z
  .object({
    status: z.enum(['RECEIVED', 'DIAGNOSING', 'READY_FOR_PICKUP', 'COMPLETED']),
    serials: z.array(z.object({ productId: objectId, serialNumbers: z.array(serial).max(20) }).strict()).max(20).optional(),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

export const quoteSchema = z
  .object({
    diagnosis: text(5, 2000),
    laborCost: rupiah,
    parts: z
      .array(z.object({ productId: objectId, quantity: z.number().int().min(1).max(20) }).strict())
      .max(20)
      .default([])
      .refine((p) => new Set(p.map((x) => x.productId)).size === p.length, 'Produk sparepart tidak boleh dobel.'),
  })
  .strict();

export const approveSchema = z.object({ expectedTotal: rupiah }).strict();
export const noteSchema = z.object({ note: z.string().trim().max(300).default('') }).strict();
export const ticketListQuery = paginationQuery.extend({
  status: z.enum(TICKET_STATUSES).optional(),
  ticketNumber: z.string().trim().max(40).optional(),
});

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type TicketStatusInput = z.infer<typeof ticketStatusSchema>;
export type QuoteInput = z.infer<typeof quoteSchema>;
export type TicketListQuery = z.infer<typeof ticketListQuery>;
