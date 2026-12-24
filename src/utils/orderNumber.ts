import { randomBytes } from 'node:crypto';

export function generateOrderNumber(prefix = 'SQN'): string {
  const date = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10).replaceAll('-', ''); // WIB
  return `${prefix}-${date}-${randomBytes(3).toString('hex').toUpperCase()}`;
}
