import { z } from 'zod';
import { MOVEMENT_TYPES } from '../constants/stock.js';
import { objectId, paginationQuery } from './commonSchemas.js';

export const restockSchema = z
  .object({
    productId: objectId,
    quantity: z.number().int().min(1).max(100_000),
    referenceId: z.string().trim().min(1).max(60).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();
export const adjustmentSchema = z
  .object({
    productId: objectId,
    countedStock: z.number().int().min(0).max(100_000),
    note: z.string().trim().min(5, 'Alasan minimal 5 karakter.').max(500),
  })
  .strict();
export const rmaSchema = z
  .object({
    productId: objectId,
    serialNumber: z.string().trim().toUpperCase().min(3).max(80),
    restockable: z.boolean(), // false = unit rusak, tidak masuk stok jual
    note: z.string().trim().min(5).max(500),
  })
  .strict();
export type RmaInput = z.infer<typeof rmaSchema>;
export const stockListQuery = paginationQuery.extend({ search: z.string().trim().max(100).optional() });
export const movementQuery = paginationQuery.extend({
  type: z.enum(MOVEMENT_TYPES).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export const productIdParams = z.object({ productId: objectId });

export type RestockInput = z.infer<typeof restockSchema>;
export type AdjustmentInput = z.infer<typeof adjustmentSchema>;
export type StockListQuery = z.infer<typeof stockListQuery>;
export type MovementQuery = z.infer<typeof movementQuery>;
