import type { Request, Response } from 'express';
import * as products from '../services/productService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { AdminListQuery, ListQuery } from '../validators/productSchemas.js';

type IdRequest = Request<{ id: string }>;
const actor = (req: { user?: Request['user']; ip?: string | undefined }) => ({ id: req.user!.id, ipAddress: req.ip });

export async function getProducts(_req: Request, res: Response) {
  const { items, meta } = await products.listPublic(res.locals.query as ListQuery);
  sendSuccess(res, items, { meta });
}
export async function getProductBySlug(req: Request<{ slug: string }>, res: Response) {
  sendSuccess(res, await products.getBySlug(req.params.slug));
}
export async function adminList(_req: Request, res: Response) {
  const { items, meta } = await products.listAdmin(res.locals.query as AdminListQuery);
  sendSuccess(res, items, { meta });
}
export async function adminGet(req: IdRequest, res: Response) {
  sendSuccess(res, await products.getById(req.params.id));
}
export async function create(req: Request, res: Response) {
  sendSuccess(res, await products.create(req.body, actor(req)), { status: 201, message: 'Produk dibuat.' });
}
export async function update(req: IdRequest, res: Response) {
  sendSuccess(res, await products.update(req.params.id, req.body, actor(req)), { message: 'Produk diperbarui.' });
}
export async function remove(req: IdRequest, res: Response) {
  await products.softDelete(req.params.id, actor(req));
  sendSuccess(res, null, { message: 'Produk dinonaktifkan.' });
}
export async function addImages(req: IdRequest, res: Response) {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  sendSuccess(res, await products.addImages(req.params.id, files), { status: 201, message: 'Gambar diunggah.' });
}
export async function removeImage(req: IdRequest, res: Response) {
  sendSuccess(res, await products.removeImage(req.params.id, req.body.storagePath), { message: 'Gambar dihapus.' });
}
