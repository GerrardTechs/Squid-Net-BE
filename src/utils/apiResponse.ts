import type { Response } from 'express';

interface SuccessOptions {
  status?: number;
  message?: string;
  meta?: Record<string, unknown> | null;
}

export function sendSuccess(res: Response, data: unknown, options: SuccessOptions = {}): void {
  const { status = 200, message = 'OK', meta = null } = options;
  res.status(status).json({ success: true, message, data, meta, errorCode: null });
}

export function sendError(
  res: Response,
  status: number,
  message: string,
  errorCode: string,
  meta: Record<string, unknown> | null = null,
): void {
  res.status(status).json({ success: false, message, data: null, meta, errorCode });
}
