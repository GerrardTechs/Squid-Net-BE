import type { TicketDoc } from '../models/ServiceTicket.js';
import type { Role } from '../constants/roles.js';

export function toTicketView(t: TicketDoc, role: Role) {
  const staff = role !== 'CUSTOMER';
  return {
    id: t.id as string,
    ticketNumber: t.ticketNumber,
    status: t.status,
    serviceId: String(t.serviceId),
    serviceName: t.serviceName,
    diagnosisFee: t.diagnosisFee,
    customerDetails: t.customerDetails,
    device: t.device,
    complaint: t.complaint,
    diagnosis: t.diagnosis ?? null,
    laborCost: t.laborCost,
    parts: t.parts.map((p) => ({
      productId: String(p.productId),
      productName: p.productName,
      sku: p.sku,
      quantity: p.quantity,
      sellingPrice: p.sellingPrice,
      requiresSerialNumber: p.requiresSerialNumber,
      serialNumbers: p.serialNumbers,
      ...(role === 'ADMIN' && { costPrice: p.costPrice }),
    })),
    quoteTotal: t.quoteTotal ?? null,
    quoteDecision: t.quoteDecision ?? null,
    amountDue: t.amountDue,
    paidAt: t.paidAt ?? null,
    createdAt: t.createdAt,
    ...(staff && { userId: String(t.userId), statusHistory: t.statusHistory, paymentReview: t.paymentReview }),
  };
}
