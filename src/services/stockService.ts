import { IdempotencyKey } from '../models/IdempotencyKey.js';
import { hashRequest, inOneDay, keyReused } from './idempotencyService.js';
import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, pageMeta, paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { applyStockChange } from './inventoryService.js';
import { recordAudit } from './auditService.js';
import { toStockView } from './productViews.js';
import type { Actor } from './userService.js';
import type { AdjustmentInput, MovementQuery, RestockInput, StockListQuery } from '../validators/stockSchemas.js';

export async function restock(input: RestockInput, actor: Actor, key?: string) {
  const record = key && { userId: actor.id, scope: 'restock', key, requestHash: hashRequest(input) };
  const replay = async () => {
    const found = record && (await IdempotencyKey.findOne({ userId: actor.id, scope: 'restock', key: record.key }).lean());
    if (!found) return null;
    if (found.requestHash !== record.requestHash) throw keyReused();
    return found.response;
  };
  const previous = await replay();
  if (previous) return previous;

  const run = withTransaction(async (session) => {
    const movement = await applyStockChange(
      {
        productId: input.productId,
        type: 'IN_PURCHASE',
        onHandDelta: input.quantity,
        referenceType: input.referenceId ? 'PO' : 'MANUAL',
        referenceId: input.referenceId,
        note: input.note,
        actorId: actor.id,
      },
      session,
    );
    // Key disimpan dalam transaksi yang sama, jadi stok dan key selalu konsisten.
    if (record) {
      await IdempotencyKey.create(
        [{ ...record, status: 'COMPLETED', response: movement.toObject(), expiresAt: inOneDay() }],
        { session },
      );
    }
    return movement;
  });

  try {
    return await run;
  } catch (err) {
    const duplicate = (err as { code?: number }).code === 11000 && (await replay());
    if (duplicate) return duplicate;
    throw err;
  }
}

/** Stok opname: input adalah hasil hitung fisik (termasuk unit yang sedang di-reserve). */
export async function adjust(input: AdjustmentInput, actor: Actor) {
  return withTransaction(async (session) => {
    const product = await Product.findById(input.productId).session(session);
    if (!product) throw new AppError(404, 'Produk tidak ditemukan.', 'PRODUCT_NOT_FOUND');
    if (input.countedStock < product.stockReserved) {
      throw new AppError(409, 'Hasil hitung lebih kecil dari stok yang sedang di-reserve order.', 'BELOW_RESERVED', {
        stockReserved: product.stockReserved,
      });
    }
    const delta = input.countedStock - product.stockOnHand;
    if (delta === 0) throw new AppError(400, 'Stok sudah sesuai, tidak ada perubahan.', 'NO_CHANGE');

    const movement = await applyStockChange(
      {
        productId: input.productId,
        type: 'ADJUSTMENT',
        onHandDelta: delta,
        referenceType: 'OPNAME',
        note: input.note,
        actorId: actor.id,
      },
      session,
    );
    await recordAudit(
      {
        actorId: actor.id,
        action: 'STOCK_ADJUSTMENT',
        targetCollection: 'products',
        targetId: input.productId,
        before: { stockOnHand: product.stockOnHand },
        after: { stockOnHand: input.countedStock, note: input.note },
        ipAddress: actor.ipAddress,
      },
      session,
    );
    return movement;
  });
}

async function findStock(filter: Record<string, unknown>, page: number, limit: number) {
  const { skip } = paginate(page, limit);
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ name: 1, _id: 1 }).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);
  return { items: products.map(toStockView), meta: pageMeta(page, limit, total) };
}

export function listStock({ page, limit, search }: StockListQuery) {
  const rx = search ? { $regex: escapeRegex(search), $options: 'i' } : null;
  return findStock(rx ? { $or: [{ name: rx }, { sku: rx }] } : {}, page, limit);
}

export function lowStock({ page, limit }: StockListQuery) {
  return findStock(
    {
      isActive: true,
      $expr: { $lte: [{ $subtract: ['$stockOnHand', '$stockReserved'] }, '$minStockThreshold'] },
    },
    page,
    limit,
  );
}

export async function movements(productId: string, { page, limit, type, from, to }: MovementQuery) {
  if (!(await Product.exists({ _id: productId }))) {
    throw new AppError(404, 'Produk tidak ditemukan.', 'PRODUCT_NOT_FOUND');
  }
  const createdAt = {
    ...(from && { $gte: new Date(`${from}T00:00:00.000+07:00`) }), // tanggal WIB
    ...(to && { $lte: new Date(`${to}T23:59:59.999+07:00`) }),
  };
  const filter = { productId, ...(type && { type }), ...((from || to) && { createdAt }) };
  const { skip } = paginate(page, limit);
  const [items, total] = await Promise.all([
    StockMovement.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    StockMovement.countDocuments(filter),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}
