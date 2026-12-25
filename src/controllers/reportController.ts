import type { Request, Response } from 'express';
import { listAuditLogs } from '../services/auditQueryService.js';
import { summary } from '../services/reportService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { AuditQuery, ReportQuery } from '../validators/reportSchemas.js';

export async function getSummary(_req: Request, res: Response) {
  sendSuccess(res, await summary(res.locals.query as ReportQuery));
}
export async function getAuditLogs(_req: Request, res: Response) {
  const { items, meta } = await listAuditLogs(res.locals.query as AuditQuery);
  sendSuccess(res, items, { meta });
}
