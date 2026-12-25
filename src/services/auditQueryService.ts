import { AuditLog } from '../models/AuditLog.js';
import { pageMeta, paginate } from '../utils/pagination.js';
import type { AuditQuery } from '../validators/reportSchemas.js';

export async function listAuditLogs({ page, limit, from, to, ...where }: AuditQuery) {
  const createdAt = {
    ...(from && { $gte: new Date(`${from}T00:00:00.000+07:00`) }),
    ...(to && { $lte: new Date(`${to}T23:59:59.999+07:00`) }),
  };
  const filter = {
    ...Object.fromEntries(Object.entries(where).filter(([, v]) => v !== undefined)),
    ...((from || to) && { createdAt }),
  };
  const { skip } = paginate(page, limit);
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate('actorId', 'name email role').lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}
