import type { ClientSession } from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import type { AuditAction } from '../constants/auditActions.js';

export interface AuditEntry {
  actorId: string | null;
  action: AuditAction;
  targetCollection: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | undefined;
}

export async function recordAudit(entry: AuditEntry, session: ClientSession): Promise<void> {
  await AuditLog.create([entry], { session });
}
