import { env } from '../config/env.js';
import { ServiceTicket, type TicketDoc } from '../models/ServiceTicket.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import { createSnapTransaction, getStatus, type MidtransStatus } from './midtransService.js';
import { notify } from './notificationService.js';
import { isPaid } from './paymentService.js';
import { findTicket } from './ticketService.js';
import { toTicketView } from './ticketViews.js';
import type { Actor } from './userService.js';
import type { Role } from '../constants/roles.js';

type Viewer = Actor & { role: Role };

/** Tiap percobaan bayar memakai order_id unik: SVC-...-P1, -P2, dst. */
export async function payTicket(id: string, viewer: Viewer) {
  const ticket = await findTicket(id, viewer);
  if (ticket.status !== 'READY_FOR_PICKUP' || ticket.paidAt || ticket.amountDue <= 0) {
    throw new AppError(409, 'Tiket ini tidak sedang menunggu pembayaran.', 'NOT_PAYABLE');
  }
  const current = ticket.payment;
  if (current?.redirectUrl && current.expiresAt && current.expiresAt > new Date()) {
    return { redirectUrl: current.redirectUrl, token: current.token };
  }

  // Percobaan yang baru diklaim (< 1 menit) dan belum punya URL masih diproses request lain.
  const startedAt = (current?.expiresAt?.getTime() ?? 0) - env.ORDER_EXPIRY_MINUTES * 60_000;
  if (current?.expiresAt && !current.redirectUrl && Date.now() - startedAt < 60_000) {
    throw new AppError(409, 'Pembayaran sedang diproses.', 'REQUEST_IN_PROGRESS');
  }

  // Webhook bisa hilang: cek percobaan sebelumnya sebelum membuat tagihan baru.
  if (current?.attempt) {
    const previous = await getStatus(`${ticket.ticketNumber}-P${current.attempt}`);
    if (previous && isPaid(previous)) {
      await applyServicePayment(ticket, previous);
      throw new AppError(409, 'Pembayaran sebelumnya sudah diterima. Muat ulang halaman.', 'ALREADY_PAID');
    }
  }

  // Klaim nomor percobaan secara atomik agar klik ganda tidak membuat dua transaksi.
  const attempt = (current?.attempt ?? 0) + 1;
  const expiresAt = new Date(Date.now() + env.ORDER_EXPIRY_MINUTES * 60_000);
  const claimed = await ServiceTicket.updateOne(
    { _id: ticket._id, paidAt: null, 'payment.attempt': attempt - 1 },
    { $set: { 'payment.attempt': attempt, 'payment.expiresAt': expiresAt }, $unset: { 'payment.redirectUrl': 1 } },
  );
  if (claimed.modifiedCount === 0) throw new AppError(409, 'Pembayaran sedang diproses.', 'REQUEST_IN_PROGRESS');

  const request = {
    orderNumber: `${ticket.ticketNumber}-P${attempt}`,
    totalAmount: ticket.amountDue,
    items: [{ id: 'SERVICE', name: `Servis ${ticket.ticketNumber}`, price: ticket.amountDue, quantity: 1 }],
    customer: ticket.customerDetails!,
    finishUrl: `${env.FRONTEND_URL}/service-tickets/${ticket.id}`,
  };
  let snap;
  try {
    snap = await createSnapTransaction(request);
  } catch (err) {
    // Gagal: lepaskan klaim agar bisa langsung dicoba lagi.
    await ServiceTicket.updateOne({ _id: ticket._id, 'payment.attempt': attempt }, { $unset: { 'payment.expiresAt': 1 } });
    throw err;
  }
  await ServiceTicket.updateOne(
    { _id: ticket._id, 'payment.attempt': attempt },
    { $set: { 'payment.token': snap.token, 'payment.redirectUrl': snap.redirectUrl } },
  );
  return { redirectUrl: snap.redirectUrl, token: snap.token };
}

async function flag(ticket: TicketDoc, reason: string) {
  const flagged = await withTransaction(async (session) => {
    const result = await ServiceTicket.updateOne(
      { _id: ticket._id, 'paymentReview.reason': { $ne: reason } },
      { $set: { paymentReview: { required: true, reason } } },
      { session },
    );
    if (result.modifiedCount === 0) return false;
    await recordAudit(
      { actorId: null, action: 'PAYMENT_ANOMALY', targetCollection: 'servicetickets', targetId: ticket.id, after: { reason } },
      session,
    );
    return true;
  });
  if (flagged) notify({ event: 'PAYMENT_ANOMALY', orderNumber: ticket.ticketNumber, userId: String(ticket.userId), detail: reason });
}

export async function applyServicePayment(ticket: TicketDoc, status: MidtransStatus) {
  if (['refund', 'partial_refund', 'chargeback', 'partial_chargeback'].includes(status.transaction_status)) {
    return flag(ticket, status.transaction_status.toUpperCase());
  }
  if (!isPaid(status)) return; // expire/cancel hanya mematikan percobaan itu
  if (Number(status.gross_amount) !== ticket.amountDue) return flag(ticket, 'AMOUNT_MISMATCH');

  const result = await ServiceTicket.updateOne(
    { _id: ticket._id, paidAt: null, status: 'READY_FOR_PICKUP' },
    { $set: { paidAt: new Date(), paidOrderId: status.order_id, paymentType: status.payment_type } },
  );
  if (result.modifiedCount > 0) {
    notify({ event: 'ORDER_PAID', orderNumber: ticket.ticketNumber, userId: String(ticket.userId) });
    return;
  }
  const latest = await ServiceTicket.findById(ticket._id);
  if (latest && latest.paidOrderId !== status.order_id) await flag(latest, 'DOUBLE_PAYMENT');
}

export async function resolveTicketReview(id: string, note: string, viewer: Viewer) {
  return withTransaction(async (session) => {
    const ticket = await findTicket(id, viewer, session);
    ticket.set('paymentReview.required', false);
    await ticket.save({ session });
    await recordAudit(
      { actorId: viewer.id, action: 'REFUND_MARKED', targetCollection: 'servicetickets', targetId: id, after: { note }, ipAddress: viewer.ipAddress },
      session,
    );
    return toTicketView(ticket, viewer.role);
  });
}
