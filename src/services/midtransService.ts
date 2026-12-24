import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { safeEqual } from '../utils/timingSafe.js';

const sandbox = env.MIDTRANS_IS_PRODUCTION ? '' : '.sandbox';
const SNAP_URL = `https://app${sandbox}.midtrans.com/snap/v1/transactions`;
const API_URL = `https://api${sandbox}.midtrans.com/v2`;

export interface MidtransStatus {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_status: string;
  fraud_status?: string | undefined;
  transaction_id?: string | undefined;
  payment_type?: string | undefined;
}

export interface SnapRequest {
  orderNumber: string;
  totalAmount: number;
  items: Array<{ id: string; name: string; price: number; quantity: number }>;
  customer: { fullName: string; phoneNumber: string; email?: string | undefined };
  finishUrl: string;
}

async function call(url: string, method: 'GET' | 'POST', body?: unknown) {
  try {
    const res = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString('base64')}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    });
    return { http: res.status, data: (await res.json()) as Record<string, unknown> };
  } catch (err) {
    logger.error({ err, url }, 'Midtrans tidak dapat dihubungi');
    throw new AppError(502, 'Layanan pembayaran sedang bermasalah.', 'PAYMENT_GATEWAY_ERROR');
  }
}

export async function createSnapTransaction(input: SnapRequest) {
  const duration = env.ORDER_EXPIRY_MINUTES;
  const { http, data } = await call(SNAP_URL, 'POST', {
    transaction_details: { order_id: input.orderNumber, gross_amount: input.totalAmount },
    item_details: input.items.map((i) => ({ ...i, name: i.name.slice(0, 50) })),
    customer_details: {
      first_name: input.customer.fullName,
      phone: input.customer.phoneNumber,
      email: input.customer.email,
    },
    expiry: { unit: 'minutes', duration },
    page_expiry: { unit: 'minutes', duration },
    callbacks: { finish: input.finishUrl },
  });
  if (http >= 300 || typeof data.token !== 'string' || typeof data.redirect_url !== 'string') {
    logger.error({ http, data }, 'Snap menolak transaksi');
    throw new AppError(502, 'Gagal membuat transaksi pembayaran.', 'PAYMENT_GATEWAY_ERROR');
  }
  return { token: data.token, redirectUrl: data.redirect_url };
}

/** null = belum ada transaksi (pelanggan belum memilih metode bayar). */
export async function getStatus(orderNumber: string): Promise<MidtransStatus | null> {
  const { http, data } = await call(`${API_URL}/${orderNumber}/status`, 'GET');
  if (http === 404 || data.status_code === '404') return null;
  if (typeof data.transaction_status !== 'string') {
    throw new AppError(502, 'Status pembayaran tidak dapat dicek.', 'PAYMENT_GATEWAY_ERROR');
  }
  return data as unknown as MidtransStatus;
}

export const expireTransaction = (orderNumber: string) => call(`${API_URL}/${orderNumber}/expire`, 'POST');

export function verifySignature(p: MidtransStatus & { signature_key: string }): boolean {
  const expected = createHash('sha512')
    .update(p.order_id + p.status_code + p.gross_amount + env.MIDTRANS_SERVER_KEY)
    .digest('hex');
  return safeEqual(expected, p.signature_key);
}
