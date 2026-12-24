import type { Request, Response } from 'express';
import { returnSerial } from '../services/rmaService.js';
import { idempotencyKey } from '../utils/idempotencyKey.js';
import * as stock from '../services/stockService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { MovementQuery, StockListQuery } from '../validators/stockSchemas.js';

const actor = (req: Request) => ({ id: req.user!.id, ipAddress: req.ip });

export async function list(_req: Request, res: Response) {
  const { items, meta } = await stock.listStock(res.locals.query as StockListQuery);
  sendSuccess(res, items, { meta });
}
export async function low(_req: Request, res: Response) {
  const { items, meta } = await stock.lowStock(res.locals.query as StockListQuery);
  sendSuccess(res, items, { meta });
}
export async function restock(req: Request, res: Response) {
  const key = idempotencyKey(req, false);
  sendSuccess(res, await stock.restock(req.body, actor(req), key), { status: 201, message: 'Stok masuk dicatat.' });
}
export async function adjust(req: Request, res: Response) {
  sendSuccess(res, await stock.adjust(req.body, actor(req)), { status: 201, message: 'Stok disesuaikan.' });
}
export async function rmaReturn(req: Request, res: Response) {
  sendSuccess(res, await returnSerial(req.body, actor(req)), { status: 201, message: 'Retur dicatat.' });
}
export async function movements(req: Request<{ productId: string }>, res: Response) {
  const { items, meta } = await stock.movements(req.params.productId, res.locals.query as MovementQuery);
  sendSuccess(res, items, { meta });
}
