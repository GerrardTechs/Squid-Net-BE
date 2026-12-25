import type { Request, Response } from 'express';
import * as banners from '../services/bannerService.js';
import { sendSuccess } from '../utils/apiResponse.js';

type IdRequest = Request<{ id: string }>;
const actor = (req: { user?: Request['user']; ip?: string | undefined }) => ({ id: req.user!.id, ipAddress: req.ip });

export async function publicList(_req: Request, res: Response) {
  sendSuccess(res, await banners.listPublic());
}
export async function adminList(_req: Request, res: Response) {
  sendSuccess(res, await banners.listAll());
}
export async function create(req: Request, res: Response) {
  sendSuccess(res, await banners.create(req.body, actor(req)), { status: 201, message: 'Banner dibuat.' });
}
export async function update(req: IdRequest, res: Response) {
  sendSuccess(res, await banners.update(req.params.id, req.body, actor(req)), { message: 'Banner diperbarui.' });
}
export async function setImage(req: IdRequest, res: Response) {
  sendSuccess(res, await banners.setImage(req.params.id, req.file, actor(req)), { message: 'Gambar banner disimpan.' });
}
export async function remove(req: IdRequest, res: Response) {
  await banners.remove(req.params.id, actor(req));
  sendSuccess(res, null, { message: 'Banner dihapus.' });
}
