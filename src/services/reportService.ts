import { Order } from '../models/Order.js';
import { ServiceTicket } from '../models/ServiceTicket.js';
import { lowStock } from './stockService.js';
import type { ReportQuery } from '../validators/reportSchemas.js';

const SOLD = ['PAID', 'PACKING', 'SHIPPED', 'READY_FOR_PICKUP', 'COMPLETED'];
const margin = (field: string) => ({
  $sum: {
    $map: { input: field, as: 'i', in: { $multiply: [{ $subtract: ['$$i.sellingPrice', '$$i.costPrice'] }, '$$i.quantity'] } },
  },
});

/** Tanggal ditafsirkan WIB. Default 30 hari terakhir. Omzet dihitung dari paidAt. */
export async function summary({ from, to }: ReportQuery) {
  const end = to ? new Date(`${to}T23:59:59.999+07:00`) : new Date();
  const start = from ? new Date(`${from}T00:00:00.000+07:00`) : new Date(end.getTime() - 30 * 86_400_000);
  const range = { $gte: start, $lte: end };
  const byStatus = [{ $match: { createdAt: range } }, { $group: { _id: '$status', count: { $sum: 1 } } }];

  const [sales, service, orderStatus, ticketStatus, low] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $in: SOLD }, paidAt: range } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
          shipping: { $sum: '$shippingCost' },
          grossProfit: { $sum: margin('$items') },
        },
      },
    ]),
    ServiceTicket.aggregate([
      { $match: { paidAt: range } },
      {
        $group: {
          _id: null,
          tickets: { $sum: 1 },
          revenue: { $sum: '$amountDue' },
          // Disetujui: jasa + margin sparepart. Ditolak: biaya diagnosa.
          grossProfit: {
            $sum: {
              $cond: [{ $eq: ['$quoteDecision', 'APPROVED'] }, { $add: ['$laborCost', margin('$parts')] }, '$amountDue'],
            },
          },
        },
      },
    ]),
    Order.aggregate(byStatus),
    ServiceTicket.aggregate(byStatus),
    lowStock({ page: 1, limit: 20 }),
  ]);

  const counts = (rows: Array<{ _id: string; count: number }>) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const { _id: _s, ...salesTotals } = sales[0] ?? { _id: null, orders: 0, revenue: 0, shipping: 0, grossProfit: 0 };
  const { _id: _t, ...serviceTotals } = service[0] ?? { _id: null, tickets: 0, revenue: 0, grossProfit: 0 };

  return {
    period: { from: start, to: end },
    sales: salesTotals,
    service: serviceTotals,
    total: {
      revenue: salesTotals.revenue + serviceTotals.revenue,
      grossProfit: salesTotals.grossProfit + serviceTotals.grossProfit,
    },
    orderStatus: counts(orderStatus),
    ticketStatus: counts(ticketStatus),
    lowStock: { total: low.meta.total, items: low.items },
  };
}
