import { randomBytes } from 'node:crypto';
import type { SortOrder } from 'mongoose';
import { Product } from '../models/Product.js';
import { MAX_IMAGES, SERIALIZED_CATEGORIES } from '../constants/catalog.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, pageMeta, paginate } from '../utils/pagination.js';
import { slugify } from '../utils/slugify.js';
import { withTransaction } from '../utils/withTransaction.js';
import { applyStockChange } from './inventoryService.js';
import { recordAudit } from './auditService.js';
import { toAdminView, toPublicView } from './productViews.js';
import { removeImages, uploadImages } from './storageService.js';
import type { Actor } from './userService.js';
import type { AdminListQuery, CreateProductInput, ListQuery, UpdateProductInput } from '../validators/productSchemas.js';

const SORTS: Record<ListQuery['sortBy'], Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { sellingPrice: 1, _id: 1 },
  price_desc: { sellingPrice: -1, _id: -1 },
  name_asc: { name: 1, _id: 1 },
};

const notFound = () => new AppError(404, 'Produk tidak ditemukan.', 'PRODUCT_NOT_FOUND');

function buildFilter(q: ListQuery): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  if (q.category) filter.category = q.category;
  if (q.brand) filter.brand = { $regex: `^${escapeRegex(q.brand)}$`, $options: 'i' };
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.sellingPrice = {
      ...(q.minPrice !== undefined && { $gte: q.minPrice }),
      ...(q.maxPrice !== undefined && { $lte: q.maxPrice }),
    };
  }
  if (q.inStockOnly) filter.$expr = { $gt: [{ $subtract: ['$stockOnHand', '$stockReserved'] }, 0] };
  if (q.search) {
    const rx = { $regex: escapeRegex(q.search), $options: 'i' };
    filter.$or = [{ name: rx }, { sku: rx }, { brand: rx }, { shortCaption: rx }];
  }
  return filter;
}

async function find(q: ListQuery, filter: Record<string, unknown>, admin: boolean) {
  const { skip, limit } = paginate(q.page, q.limit);
  const query = Product.find(filter).sort(SORTS[q.sortBy]).skip(skip).limit(limit);
  if (admin) query.select('+costPrice');
  const [docs, total] = await Promise.all([query, Product.countDocuments(filter)]);
  return { items: docs.map(admin ? toAdminView : toPublicView), meta: pageMeta(q.page, q.limit, total) };
}

export const listPublic = (q: ListQuery) => find(q, { ...buildFilter(q), isActive: true }, false);
export const listAdmin = (q: AdminListQuery) =>
  find(q, { ...buildFilter(q), ...(q.isActive !== undefined && { isActive: q.isActive }) }, true);

export async function getBySlug(slug: string) {
  const product = await Product.findOne({ slug, isActive: true });
  if (!product) throw notFound();
  return toPublicView(product);
}

export async function getById(id: string) {
  const product = await Product.findById(id).select('+costPrice');
  if (!product) throw notFound();
  return toAdminView(product);
}

export async function create(input: CreateProductInput, actor: Actor) {
  const { initialStock, ...data } = input;
  let slug = slugify(data.name);
  if (await Product.exists({ slug })) slug = `${slug}-${randomBytes(3).toString('hex')}`;

  const id = await withTransaction(async (session) => {
    const [product] = await Product.create(
      [
        {
          ...data,
          slug,
          requiresSerialNumber: data.requiresSerialNumber ?? SERIALIZED_CATEGORIES.includes(data.category),
        },
      ],
      { session },
    );
    if (initialStock > 0) {
      await applyStockChange(
        {
          productId: product!.id,
          type: 'IN_PURCHASE',
          onHandDelta: initialStock,
          referenceType: 'MANUAL',
          note: 'Stok awal',
          actorId: actor.id,
        },
        session,
      );
    }
    return product!.id as string;
  });
  return getById(id);
}

export async function update(id: string, input: UpdateProductInput, actor: Actor) {
  await withTransaction(async (session) => {
    const product = await Product.findById(id).select('+costPrice').session(session);
    if (!product) throw notFound();
    const before = {
      sellingPrice: product.sellingPrice,
      costPrice: product.costPrice,
      isPromo: product.isPromo,
      promoPrice: product.promoPrice,
    };
    product.set(input);
    const priceChanged =
      product.isModified('sellingPrice') ||
      product.isModified('costPrice') ||
      product.isModified('isPromo') ||
      product.isModified('promoPrice');
    await product.save({ session });
    if (priceChanged) {
      await recordAudit(
        {
          actorId: actor.id,
          action: 'PRICE_UPDATE',
          targetCollection: 'products',
          targetId: id,
          before,
          after: {
            sellingPrice: product.sellingPrice,
            costPrice: product.costPrice,
            isPromo: product.isPromo,
            promoPrice: product.promoPrice,
          },
          ipAddress: actor.ipAddress,
        },
        session,
      );
    }
  });
  return getById(id);
}

/** Soft delete. Gambar dipertahankan agar produk bisa dipulihkan dan riwayat order tetap tampil. */
export async function softDelete(id: string, actor: Actor) {
  await withTransaction(async (session) => {
    const product = await Product.findOneAndUpdate(
      { _id: id, isActive: true },
      { $set: { isActive: false } },
      { session },
    );
    if (!product) throw notFound();
    await recordAudit(
      {
        actorId: actor.id,
        action: 'PRODUCT_DELETE',
        targetCollection: 'products',
        targetId: id,
        before: { isActive: true },
        after: { isActive: false },
        ipAddress: actor.ipAddress,
      },
      session,
    );
  });
}

export async function addImages(id: string, files: Express.Multer.File[]) {
  if (files.length === 0) throw new AppError(400, 'Tidak ada file di field "images".', 'NO_FILE');
  const current = await Product.findById(id);
  if (!current) throw notFound();
  const limitError = () => new AppError(409, `Maksimal ${MAX_IMAGES} gambar per produk.`, 'IMAGE_LIMIT');
  if (current.images.length + files.length > MAX_IMAGES) throw limitError();

  const images = await uploadImages(`products/${id}`, files);
  try {
    const result = await Product.updateOne(
      { _id: id, [`images.${MAX_IMAGES - images.length}`]: { $exists: false } },
      { $push: { images: { $each: images } } },
    );
    if (result.modifiedCount === 0) throw limitError();
  } catch (err) {
    await removeImages(images.map((i) => i.storagePath));
    throw err;
  }
  return getById(id);
}

export async function removeImage(id: string, storagePath: string) {
  const result = await Product.updateOne(
    { _id: id, 'images.storagePath': storagePath },
    { $pull: { images: { storagePath } } },
  );
  if (result.modifiedCount === 0) throw new AppError(404, 'Gambar tidak ditemukan.', 'IMAGE_NOT_FOUND');
  await removeImages([storagePath]);
  return getById(id);
}