import type { Request, Response } from 'express';
import * as catalog from '../services/catalogService.js';
import * as tickets from '../services/ticketService.js';
import { payTicket, resolveTicketReview } from '../services/servicePaymentService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { TicketListQuery } from '../validators/serviceSchemas.js';
import { ServiceCatalog } from '../models/ServiceCatalog.js';

type IdRequest = Request<{ id: string }>;
const viewer = (req: { user?: Request['user']; ip?: string | undefined }) => ({
  id: req.user!.id,
  role: req.user!.role,
  ipAddress: req.ip,
});

export async function publicList(_req: Request, res: Response) {
  sendSuccess(res, await catalog.listServices(true));
}
export async function publicGet(req: Request<{ slug: string }>, res: Response) {
  sendSuccess(res, await catalog.getService(req.params.slug));
}
export async function adminList(_req: Request, res: Response) {
  sendSuccess(res, await catalog.listServices(false));
}
export async function create(req: Request, res: Response) {
  sendSuccess(res, await catalog.createService(req.body, viewer(req)), { status: 201 });
}
export async function update(req: IdRequest, res: Response) {
  sendSuccess(res, await catalog.updateService(req.params.id, req.body, viewer(req)));
}

export async function remove(req: IdRequest, res: Response) {
  const deleted = await ServiceCatalog.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Layanan tidak ditemukan.' });
  }
  return sendSuccess(res, { id: req.params.id }, { message: 'Layanan dihapus permanen.' });
}

export async function setImage(req: IdRequest, res: Response) {
  sendSuccess(res, await catalog.setImage(req.params.id, req.file, viewer(req)), { message: 'Gambar layanan disimpan.' });
}
export async function removeImage(req: IdRequest, res: Response) {
  sendSuccess(res, await catalog.removeImage(req.params.id, viewer(req)), { message: 'Gambar layanan dihapus.' });
}

export async function book(req: Request, res: Response) {
  sendSuccess(res, await tickets.createTicket(req.body, viewer(req)), { status: 201, message: 'Booking servis dibuat.' });
}
export async function mine(req: Request, res: Response) {
  const { items, meta } = await tickets.listTickets(res.locals.query as TicketListQuery, viewer(req), true);
  sendSuccess(res, items, { meta });
}
export async function all(req: Request, res: Response) {
  const { items, meta } = await tickets.listTickets(res.locals.query as TicketListQuery, viewer(req), false);
  sendSuccess(res, items, { meta });
}
export async function bySerial(req: Request<{ serialNumber: string }>, res: Response) {
  sendSuccess(res, await tickets.findBySerial(req.params.serialNumber.trim().toUpperCase(), viewer(req)));
}
export async function detail(req: IdRequest, res: Response) {
  sendSuccess(res, await tickets.getTicket(req.params.id, viewer(req)));
}
export async function status(req: IdRequest, res: Response) {
  sendSuccess(res, await tickets.updateTicketStatus(req.params.id, req.body, viewer(req)));
}
export async function quote(req: IdRequest, res: Response) {
  sendSuccess(res, await tickets.setQuote(req.params.id, req.body, viewer(req)));
}
export async function approve(req: IdRequest, res: Response) {
  sendSuccess(res, await tickets.approveQuote(req.params.id, req.body.expectedTotal, viewer(req)));
}
export async function reject(req: IdRequest, res: Response) {
  sendSuccess(res, await tickets.rejectQuote(req.params.id, req.body.note, viewer(req)));
}
export async function cancel(req: IdRequest, res: Response) {
  sendSuccess(res, await tickets.cancelTicket(req.params.id, req.body.note, viewer(req)));
}
export async function pay(req: IdRequest, res: Response) {
  sendSuccess(res, await payTicket(req.params.id, viewer(req)));
}
export async function paymentReview(req: IdRequest, res: Response) {
  sendSuccess(res, await resolveTicketReview(req.params.id, req.body.note, viewer(req)));
}
