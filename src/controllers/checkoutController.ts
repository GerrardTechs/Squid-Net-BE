import type { Request, Response } from 'express';
import { checkout } from '../services/checkoutService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { idempotencyKey } from '../utils/idempotencyKey.js';

export async function processCheckout(req: Request, res: Response) {
  const data = await checkout(req.user!.id, idempotencyKey(req, true), req.body);
  sendSuccess(res, data, { status: 201, message: 'Order dibuat. Selesaikan pembayaran.' });
}
