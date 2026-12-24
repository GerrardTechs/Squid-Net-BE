import type { Request, Response } from 'express';
import * as orders from '../services/orderService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { OrderListQuery } from '../validators/orderSchemas.js';

type IdRequest = Request<{ id: string }>;
const viewer = (req: { user?: Request['user']; ip?: string | undefined }) => ({
  id: req.user!.id,
  role: req.user!.role,
  ipAddress: req.ip,
});

export async function myOrders(req: Request, res: Response) {
  const { items, meta } = await orders.listOrders(res.locals.query as OrderListQuery, viewer(req), true);
  sendSuccess(res, items, { meta });
}
export async function allOrders(req: Request, res: Response) {
  const { items, meta } = await orders.listOrders(res.locals.query as OrderListQuery, viewer(req), false);
  sendSuccess(res, items, { meta });
}
export async function getOrder(req: IdRequest, res: Response) {
  sendSuccess(res, await orders.getOrder(req.params.id, viewer(req)));
}
export async function bySerial(req: Request<{ serialNumber: string }>, res: Response) {
  sendSuccess(res, await orders.findBySerial(req.params.serialNumber.trim().toUpperCase(), viewer(req)));
}
export async function cancel(req: IdRequest, res: Response) {
  sendSuccess(res, await orders.cancelOrder(req.params.id, viewer(req), req.body.note), { message: 'Order dibatalkan.' });
}
export async function updateStatus(req: IdRequest, res: Response) {
  sendSuccess(res, await orders.updateStatus(req.params.id, req.body, viewer(req)), { message: 'Status diperbarui.' });
}
export async function resolveReview(req: IdRequest, res: Response) {
  sendSuccess(res, await orders.resolveReview(req.params.id, req.body, viewer(req)), { message: 'Peninjauan disimpan.' });
}
