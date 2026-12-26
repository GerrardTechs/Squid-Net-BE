import { z } from 'zod';
import { CATEGORIES } from '../constants/catalog.js';
import { paginationQuery } from './commonSchemas.js';

const rupiah = z.number().int().min(0).max(1_000_000_000);
const stock = z.number().int().min(0).max(100_000);
const size = z.number().positive().max(1000);
const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const optionalDate = z
  .preprocess((v) => (v === '' || v === null || v === undefined ? null : v), z.coerce.date().nullable())
  .optional();

// Tanpa default di sini: default pada skema update akan menimpa data lama.
const fields = z.object({
  sku: z.string().trim().min(2).max(50).regex(/^[A-Za-z0-9._-]+$/),
  name: z.string().trim().min(3).max(150),
  category: z.enum(CATEGORIES),
  brand: z.string().trim().min(1).max(60),
  shortCaption: z.string().trim().min(3).max(200),
  detailedDescription: z.string().trim().max(5000).optional(),
  condition: z.string().trim().min(2).max(100).optional(),
  costPrice: rupiah,
  sellingPrice: rupiah.min(1),
  isPromo: z.boolean().optional(),
  promoPrice: rupiah.nullable().optional(),
  promoStart: optionalDate,
  promoEnd: optionalDate,
  minStockThreshold: stock,
  requiresSerialNumber: z.boolean().optional(),
  weightGrams: z.number().int().positive().max(200_000),
  dimensions: z.object({ lengthCm: size, widthCm: size, heightCm: size }).strict(),
  specs: z.record(z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), z.union([z.string().max(200), z.number(), z.boolean()])),
});

export const createProductSchema = fields
  .extend({
    minStockThreshold: stock.default(0),
    specs: fields.shape.specs.default({}),
    initialStock: stock.default(0),
  })
  .strict();

export const updateProductSchema = fields
  .partial()
  .extend({ isActive: z.literal(true).optional() }) // nonaktifkan hanya lewat DELETE (teraudit)
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada data yang diubah.');

const listBase = paginationQuery.extend({
  search: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional(),
  brand: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStockOnly: bool.optional(),
  sortBy: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc']).default('newest'),
});
const priceRange = (q: { minPrice?: number | undefined; maxPrice?: number | undefined }) =>
  q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice;

export const listQuery = listBase.refine(priceRange, 'minPrice tidak boleh melebihi maxPrice.');
export const adminListQuery = listBase
  .extend({ isActive: bool.optional() })
  .refine(priceRange, 'minPrice tidak boleh melebihi maxPrice.');
export const slugParams = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,120}$/) });
export const removeImageSchema = z.object({ storagePath: z.string().min(1).max(300) }).strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListQuery = z.infer<typeof listQuery>;
export type AdminListQuery = z.infer<typeof adminListQuery>;