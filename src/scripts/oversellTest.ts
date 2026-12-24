/**
 * Uji rebutan stok terhadap server yang sedang berjalan (Midtrans Sandbox).
 * 8 pelanggan checkout bersamaan untuk produk berstok 3: tepat 3 harus berhasil.
 * Membuat data uji, jadi jangan dijalankan ke database production.
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';

const BASE = process.env.TEST_BASE_URL ?? 'http://localhost:5000';
if (process.env.NODE_ENV === 'production' || process.env.MIDTRANS_IS_PRODUCTION === 'true') {
  throw new Error('Ditolak: hanya untuk development/sandbox.');
}

async function api(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json()) as { data: any; errorCode: string | null; message: string }) };
}

async function must(...args: Parameters<typeof api>) {
  const r = await api(...args);
  if (r.status >= 300) throw new Error(`${args[0]} ${args[1]} -> ${r.status} ${r.errorCode} ${r.message}`);
  return r.data;
}

const run = randomUUID().slice(0, 8);
const admin = (await must('POST', '/api/auth/login', {
  email: process.env.SEED_ADMIN_EMAIL,
  password: process.env.SEED_ADMIN_PASSWORD,
})).accessToken;

const product = await must('POST', '/api/admin/products', {
  sku: `TEST-${run}`, name: `Produk Uji ${run}`, category: 'RAM', brand: 'Uji', shortCaption: 'Data uji',
  costPrice: 1000, sellingPrice: 10000, weightGrams: 100,
  dimensions: { lengthCm: 1, widthCm: 1, heightCm: 1 }, initialStock: 3,
}, admin);

const buyers: string[] = [];
for (let i = 0; i < 8; i++) {
  const { accessToken } = await must('POST', '/api/auth/register', {
    name: `Uji ${i}`, email: `uji-${run}-${i}@example.com`, password: 'Rahasia123',
  });
  await must('POST', '/api/cart/items', { productId: product.id, quantity: 1 }, accessToken);
  buyers.push(accessToken);
}

const results = await Promise.all(
  buyers.map((token) =>
    api('POST', '/api/checkout', { shippingMethod: 'PICKUP', customerDetails: { fullName: 'Uji Coba', phoneNumber: '081234567890' } },
      token, { 'Idempotency-Key': randomUUID() }),
  ),
);
const ok = results.filter((r) => r.status === 201);
console.log('Berhasil:', ok.length, '| Gagal:', results.filter((r) => r.status !== 201).map((r) => r.errorCode));
const after = await must('GET', `/api/admin/products/${product.id}`, undefined, admin);
console.log('stockOnHand', after.stockOnHand, 'stockReserved', after.stockReserved);

for (const r of ok) await api('POST', `/api/orders/${r.data.orderId}/cancel`, {}, admin);
await api('DELETE', `/api/admin/products/${product.id}`, undefined, admin);

const passed = ok.length === 3 && after.stockReserved === 3;
console.log(passed ? 'LULUS: tidak ada overselling' : 'GAGAL');
process.exitCode = passed ? 0 : 1;
