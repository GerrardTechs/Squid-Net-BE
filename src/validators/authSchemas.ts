import { z } from 'zod';

export const email = z.string().trim().toLowerCase().pipe(z.email('Format email tidak valid.').max(150));
export const password = z
  .string()
  .min(8, 'Password minimal 8 karakter.')
  .max(128, 'Password maksimal 128 karakter.')
  .regex(/[a-zA-Z]/, 'Password harus mengandung huruf.')
  .regex(/\d/, 'Password harus mengandung angka.');
export const name = z.string().trim().min(2, 'Nama minimal 2 karakter.').max(100);
export const phoneNumber = z
  .string()
  .regex(/^(\+62|62|0)8[1-9][0-9]{6,10}$/, 'Format nomor HP tidak valid. Contoh: 081234567890');

export const registerSchema = z.object({ name, email, password, phoneNumber: phoneNumber.optional() }).strict();
export const loginSchema = z.object({ email, password: z.string().min(1).max(128) }).strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
