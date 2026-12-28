import { z } from 'zod';

// Hanya boleh kosong, path internal (/...), atau https:// agar link berbahaya seperti "javascript:" ditolak.
const link = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => val === '' || /^(\/(?![/\\])|https:\/\/)[^\s\\]*$/.test(val),
    'Link harus kosong, berupa /path, atau https://',
  );

const placement = z.enum(['PRIMARY', 'ANNOUNCEMENT', 'SECONDARY']);

const fields = z.object({
  title: z.string().trim().min(2).max(100),
  subtitle: z.string().trim().max(1000).optional(),
  linkUrl: link.optional(),
  placement: placement.optional(),
  badge: z.string().trim().max(60).optional(),
  endDate: z.string().trim().max(60).optional(),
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