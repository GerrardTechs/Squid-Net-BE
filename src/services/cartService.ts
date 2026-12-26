import { Cart } from '../models/Cart.js';
import { getEffectivePrice, Product, type ProductDoc } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/withTransaction.js';

export async function getCart(userId: string) {
  const cart = await Cart.findOne({ userId }).lean();
  const entries = cart?.items ?? [];
  const products = await Product.find({ _id: { $in: entries.map((i) => i.productId) } });
  const byId = new Map(products.map((p) => [p.id as string, p as unknown as ProductDoc]));

  const items = entries.map((entry) => {
    const p = byId.get(String(entry.productId));
    const available = p?.isActive ? p.availableStock : 0;
    const effectivePrice = p ? getEffectivePrice(p) : 0;
    return {
      productId: String(entry.productId),
      name: p?.name ?? 'Produk tidak tersedia',
      slug: p?.slug ?? null,
      image: p?.images[0]?.url ?? null,
      originalPrice: p?.sellingPrice ?? 0,
      sellingPrice: effectivePrice,
      isPromoActive: Boolean(p && effectivePrice < p.sellingPrice),
      quantity: entry.quantity,
      availableStock: available,
      isAvailable: available >= entry.quantity,
    };
  });
  const subtotal = items.filter((i) => i.isAvailable).reduce((sum, i) => sum + i.sellingPrice * i.quantity, 0);
  return { items, subtotal };
}

/** mode 'add' menambah jumlah; 'set' mengganti jumlah item yang sudah ada. */
export async function putItem(userId: string, productId: string, quantity: number, mode: 'add' | 'set') {
  await Cart.updateOne({ userId }, { $setOnInsert: { items: [] } }, { upsert: true });
  await withTransaction(async (session) => {
    const product = await Product.findOne({ _id: productId, isActive: true }).session(session);
    if (!product) throw new AppError(404, 'Produk tidak ditemukan.', 'PRODUCT_NOT_FOUND');
    const cart = await Cart.findOne({ userId }).session(session).orFail();
    const item = cart.items.find((i) => String(i.productId) === productId);
    if (mode === 'set' && !item) throw new AppError(404, 'Item tidak ada di keranjang.', 'CART_ITEM_NOT_FOUND');

    const total = mode === 'add' ? (item?.quantity ?? 0) + quantity : quantity;
    const max = Math.min(100, product.stockOnHand - product.stockReserved);
    if (total > max) throw new AppError(409, 'Jumlah melebihi stok tersedia.', 'INSUFFICIENT_STOCK', { available: max });

    if (item) item.quantity = total;
    else cart.items.push({ productId: product._id, quantity: total });
    await cart.save({ session });
  });
  return getCart(userId);
}

export async function removeItem(userId: string, productId: string) {
  await Cart.updateOne({ userId }, { $pull: { items: { productId } } });
  return getCart(userId);
}

export async function clearCart(userId: string) {
  await Cart.updateOne({ userId }, { $set: { items: [] } });
  return getCart(userId);
}