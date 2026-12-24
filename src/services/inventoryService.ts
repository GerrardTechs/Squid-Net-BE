/** Satu-satunya pintu perubahan stok: update kondisional + ledger dalam session yang sama. */
import type { ClientSession } from 'mongoose';
import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import type { MovementType, ReferenceType } from '../constants/stock.js';
import { AppError } from '../utils/AppError.js';

export interface StockChange {
  productId: string;
  type: MovementType;
  onHandDelta?: number;
  reservedDelta?: number;
  referenceType: ReferenceType;
  referenceId?: string | undefined;
  note?: string | undefined;
  actorId: string | null;
  /** true untuk checkout: produk nonaktif tidak boleh di-reserve. */
  requireActive?: boolean;
}

export async function applyStockChange(change: StockChange, session: ClientSession) {
  const { productId, onHandDelta = 0, reservedDelta = 0, requireActive, ...entry } = change;
  if (!Number.isInteger(onHandDelta) || !Number.isInteger(reservedDelta) || (!onHandDelta && !reservedDelta)) {
    throw new AppError(400, 'Jumlah perubahan stok tidak valid.', 'INVALID_QUANTITY');
  }

  const onHandAfter = { $add: ['$stockOnHand', onHandDelta] };
  const reservedAfter = { $add: ['$stockReserved', reservedDelta] };

  // Guard dan $inc terjadi atomik: 0 <= reserved <= onHand selalu terjaga.
  const before = await Product.findOneAndUpdate(
    {
      _id: productId,
      ...(requireActive && { isActive: true }),
      $expr: { $and: [{ $gte: [reservedAfter, 0] }, { $gte: [onHandAfter, reservedAfter] }] },
    },
    { $inc: { stockOnHand: onHandDelta, stockReserved: reservedDelta } },
    { session, returnDocument: 'before' },
  ).lean();

  if (!before) {
    throw new AppError(409, 'Stok tidak mencukupi atau produk tidak tersedia.', 'INSUFFICIENT_STOCK', { productId });
  }

  const [movement] = await StockMovement.create(
    [
      {
        ...entry,
        productId,
        qtyChange: onHandDelta || reservedDelta,
        stockOnHandBefore: before.stockOnHand,
        stockOnHandAfter: before.stockOnHand + onHandDelta,
        stockReservedBefore: before.stockReserved,
        stockReservedAfter: before.stockReserved + reservedDelta,
      },
    ],
    { session },
  );
  return movement!;
}
