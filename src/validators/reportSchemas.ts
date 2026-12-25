import { z } from 'zod';
import { AUDIT_ACTIONS } from '../constants/auditActions.js';
import { objectId, paginationQuery } from './commonSchemas.js';

const date = z.iso.date().optional();
export const reportQuery = z.object({ from: date, to: date });
export const auditQuery = paginationQuery.extend({
  action: z.enum(AUDIT_ACTIONS).optional(),
  actorId: objectId.optional(),
  targetId: objectId.optional(),
  targetCollection: z.enum(['users', 'products', 'orders', 'servicecatalogs', 'servicetickets', 'banners']).optional(),
  from: date,
  to: date,
});
export type ReportQuery = z.infer<typeof reportQuery>;
export type AuditQuery = z.infer<typeof auditQuery>;
