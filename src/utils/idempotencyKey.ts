import type { Request } from 'express';
import { AppError } from './AppError.js';

export function idempotencyKey(req: Request, required: true): string;
export function idempotencyKey(req: Request, required: false): string | undefined;
export function idempotencyKey(req: Request, required: boolean): string | undefined {
  const key = req.get('Idempotency-Key');
  if (!key && !required) return undefined;
  if (!key || !/^[A-Za-z0-9_-]{8,100}$/.test(key)) {
    throw new AppError(400, 'Header Idempotency-Key wajib berisi 8-100 karakter (mis. UUID).', 'IDEMPOTENCY_KEY_REQUIRED');
  }
  return key;
}
