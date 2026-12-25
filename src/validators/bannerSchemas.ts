import { z } from 'zod';

// Hanya path internal atau https, agar link seperti "javascript:" tidak bisa tersimpan.
const link = z
  .string()
  .trim()
  .max(300)
  .regex(/^(\/(?![/\\])|https:\/\/)[^\s\\]*$/, 'Link harus berupa /path atau https://');

const fields = z.object({
  title: z.string().trim().min(2).max(100),
  subtitle: z.string().trim().max(200).optional(),
  linkUrl: link.optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
});
export const createBannerSchema = fields.strict();
export const updateBannerSchema = fields
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada data yang diubah.');

export type CreateBannerInput = z.infer<typeof createBannerSchema>;
export type UpdateBannerInput = z.infer<typeof updateBannerSchema>;
