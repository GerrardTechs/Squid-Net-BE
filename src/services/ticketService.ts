import { ServiceCatalog } from '../models/ServiceCatalog.js';
import { ServiceTicket, type TicketDoc } from '../models/ServiceTicket.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import type { Role } from '../constants/roles.js';
import type { TicketStatus } from '../constants/service.js';
import type { ClientSession } from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { generateOrderNumber } from '../utils/orderNumber.js';
import { escapeRegex, pageMeta, paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import { applyStockChange } from './inventoryService.js';
import { toTicketView } from './ticketViews.js';
import type { Actor } from './userService.js';
import type { CreateTicketInput, QuoteInput, TicketListQuery, TicketStatusInput } from '../validators/serviceSchemas.js';

type Viewer = Actor & { role: Role };
const notFound = () => new AppError(404, 'Tiket servis tidak ditemukan.', 'TICKET_NOT_FOUND');
const badState = (from: string) =>
  new AppError(409, `Aksi tidak bisa dilakukan pada status ${from}.`, 'INVALID_TRANSITION');

export async function findTicket(id: string, viewer: Viewer, session: ClientSession | null = null) {
  if (viewer.role === 'STAFF_GUDANG') throw new AppError(403, 'Anda tidak memiliki akses.', 'FORBIDDEN');
  const ticket = await ServiceTicket.findOne({ _id: id, ...(viewer.role === 'CUSTOMER' && { userId: viewer.id }) }).session(session);
  if (!ticket) throw notFound();
  return ticket;
}

export const getTicket = async (id: string, viewer: Viewer) => toTicketView(await findTicket(id, viewer), viewer.role);

export async function listTickets(q: TicketListQuery, viewer: Viewer, ownOnly: boolean) {
  const filter = {
    ...(ownOnly && { userId: viewer.id }),
    ...(q.status && { status: q.status }),
    ...(q.ticketNumber && { ticketNumber: { $regex: escapeRegex(q.ticketNumber), $options: 'i' } }),
  };
  const { skip, limit } = paginate(q.page, q.limit);
  const [tickets, total] = await Promise.all([
    ServiceTicket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ServiceTicket.countDocuments(filter),
  ]);
  const role = ownOnly ? 'CUSTOMER' : viewer.role;
  return { items: tickets.map((t) => toTicketView(t, role)), meta: pageMeta(q.page, q.limit, total) };
}

export async function findBySerial(serialNumber: string, viewer: Viewer) {
  const tickets = await ServiceTicket.find({ 'parts.serialNumbers': serialNumber }).limit(20);
  return tickets.map((t) => toTicketView(t, viewer.role));
}

export async function createTicket(input: CreateTicketInput, viewer: Viewer) {
  const service = await ServiceCatalog.findOne({ _id: input.serviceId, isActive: true });
  if (!service) throw new AppError(404, 'Layanan tidak ditemukan.', 'SERVICE_NOT_FOUND');
  if (!service.deviceTypes.includes(input.device.type)) {
    throw new AppError(400, 'Layanan ini tidak tersedia untuk jenis perangkat tersebut.', 'UNSUPPORTED_DEVICE');
  }
  const ticket = await ServiceTicket.create({
    ...input,
    ticketNumber: generateOrderNumber('SVC'),
    userId: viewer.id,
    serviceName: service.name,
    diagnosisFee: service.diagnosisFee,
  });
  return toTicketView(ticket, viewer.role);
}

/** Satu pola untuk semua perubahan tiket: muat, ubah, simpan, audit dalam satu transaksi. */
async function mutate(
  id: string,
  viewer: Viewer,
  allowed: TicketStatus[],
  change: (ticket: TicketDoc, session: ClientSession) => Promise<string> | string,
) {
  return withTransaction(async (session) => {
    const ticket = await findTicket(id, viewer, session);
    const from = ticket.status;
    if (!allowed.includes(from)) throw badState(from);
    const note = await change(ticket, session);
    ticket.statusHistory.push({ from, to: ticket.status, actorId: viewer.id, note });
    await ticket.save({ session });
    await recordAudit(
      {
        actorId: viewer.id,
        action: 'SERVICE_STATUS_UPDATE',
        targetCollection: 'servicetickets',
        targetId: id,
        before: { status: from },
        after: { status: ticket.status, quoteTotal: ticket.quoteTotal ?? null, note },
        ipAddress: viewer.ipAddress,
      },
      session,
    );
    return toTicketView(ticket, viewer.role);
  });
}

async function moveParts(
  ticket: TicketDoc,
  type: 'RESERVED' | 'RELEASED' | 'OUT_SALE',
  actorId: string,
  session: ClientSession,
) {
  for (const part of ticket.parts) {
    const q = part.quantity;
    await applyStockChange(
      {
        productId: String(part.productId),
        type,
        onHandDelta: type === 'OUT_SALE' ? -q : 0,
        reservedDelta: type === 'RESERVED' ? q : -q,
        referenceType: 'SERVICE',
        referenceId: ticket.ticketNumber,
        actorId,
      },
      session,
    );
  }
}

export const setQuote = (id: string, input: QuoteInput, viewer: Viewer) =>
  mutate(id, viewer, ['DIAGNOSING', 'WAITING_APPROVAL'], async (ticket, session) => {
    ticket.parts.splice(0);
    for (const { productId, quantity } of input.parts) {
      const p = await Product.findOne({ _id: productId, isActive: true }).select('+costPrice').session(session);
      if (!p) throw new AppError(404, 'Sparepart tidak ditemukan.', 'PRODUCT_NOT_FOUND');
      ticket.parts.push({
        productId: p._id,
        productName: p.name,
        sku: p.sku,
        quantity,
        sellingPrice: p.sellingPrice,
        costPrice: p.costPrice,
        requiresSerialNumber: p.requiresSerialNumber,
      });
    }
    ticket.set({
      diagnosis: input.diagnosis,
      laborCost: input.laborCost,
      quoteTotal: input.laborCost + ticket.parts.reduce((sum, p) => sum + p.sellingPrice * p.quantity, 0),
      technicianId: viewer.id,
      status: 'WAITING_APPROVAL',
    });
    return 'Penawaran dikirim';
  });

/** expectedTotal mencegah pelanggan menyetujui penawaran yang baru saja berubah. */
export const approveQuote = (id: string, expectedTotal: number, viewer: Viewer) =>
  mutate(id, viewer, ['WAITING_APPROVAL'], async (ticket, session) => {
    if (ticket.quoteTotal !== expectedTotal) {
      throw new AppError(409, 'Penawaran sudah berubah, muat ulang halaman.', 'QUOTE_CHANGED');
    }
    await moveParts(ticket, 'RESERVED', viewer.id, session);
    ticket.set({ quoteDecision: 'APPROVED', amountDue: ticket.quoteTotal, status: 'IN_PROGRESS' });
    return 'Penawaran disetujui';
  });

export const rejectQuote = (id: string, note: string, viewer: Viewer) =>
  mutate(id, viewer, ['WAITING_APPROVAL'], (ticket) => {
    ticket.parts.splice(0);
    ticket.set({ quoteDecision: 'REJECTED', laborCost: 0, amountDue: ticket.diagnosisFee, status: 'READY_FOR_PICKUP' });
    return note || 'Penawaran ditolak';
  });

export async function cancelTicket(id: string, note: string, viewer: Viewer) {
  const allowed: TicketStatus[] =
    viewer.role === 'ADMIN' ? ['BOOKED', 'RECEIVED', 'DIAGNOSING', 'WAITING_APPROVAL', 'IN_PROGRESS'] : ['BOOKED'];
  return mutate(id, viewer, allowed, async (ticket, session) => {
    if (ticket.status === 'IN_PROGRESS') await moveParts(ticket, 'RELEASED', viewer.id, session);
    ticket.set({ status: 'CANCELLED', amountDue: 0 });
    return note || 'Dibatalkan';
  });
}

const NEXT: Record<TicketStatusInput['status'], TicketStatus> = {
  RECEIVED: 'BOOKED',
  DIAGNOSING: 'RECEIVED',
  READY_FOR_PICKUP: 'IN_PROGRESS',
  COMPLETED: 'READY_FOR_PICKUP',
};

export const updateTicketStatus = (id: string, input: TicketStatusInput, viewer: Viewer) =>
  mutate(id, viewer, [NEXT[input.status]], async (ticket, session) => {
    if (input.status === 'COMPLETED' && ticket.amountDue > 0 && !ticket.paidAt) {
      throw new AppError(409, 'Tiket belum dibayar.', 'PAYMENT_REQUIRED');
    }
    if (input.status === 'COMPLETED' && ticket.paymentReview?.required) {
      throw new AppError(409, 'Tiket menunggu peninjauan pembayaran.', 'PAYMENT_UNDER_REVIEW');
    }
    if (input.status === 'READY_FOR_PICKUP') {
      const given = new Map((input.serials ?? []).map((s) => [s.productId, s.serialNumbers]));
      const keys: string[] = [];
      for (const part of ticket.parts) {
        const productId = String(part.productId);
        const serials = given.get(productId) ?? [];
        given.delete(productId);
        const expected = part.requiresSerialNumber ? part.quantity : 0;
        if (serials.length !== expected || new Set(serials).size !== serials.length) {
          throw new AppError(400, `${part.productName} membutuhkan ${expected} serial number unik.`, 'INVALID_SERIALS');
        }
        part.serialNumbers = serials;
        keys.push(...serials.map((sn) => `${productId}:${sn}`));
      }
      if (given.size > 0) throw new AppError(400, 'Ada produk yang bukan bagian tiket ini.', 'INVALID_SERIALS');
      if (await Order.exists({ serialKeys: { $in: keys } }).session(session)) {
        throw new AppError(409, 'Serial number sudah tercatat di order.', 'DUPLICATE_SERIAL');
      }
      ticket.serialKeys = keys;
      await moveParts(ticket, 'OUT_SALE', viewer.id, session);
    }
    ticket.status = input.status;
    return input.note ?? '';
  });
