/** Daftar field eksplisit: costPrice hanya keluar lewat toAdminView. */
import type { ProductDoc } from '../models/Product.js';

export function toPublicView(doc: unknown) {
  const p = doc as ProductDoc;
  return {
    id: p.id as string,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    category: p.category,
    brand: p.brand,
    shortCaption: p.shortCaption,
    detailedDescription: p.detailedDescription ?? null,
    condition: p.condition ?? 'Baru / Segel (100%)',
    sellingPrice: p.sellingPrice,
    isPromo: Boolean(p.isPromo),
    promoPrice: p.promoPrice ?? null,
    promoStart: p.promoStart ? new Date(p.promoStart).toISOString() : null,
    promoEnd: p.promoEnd ? new Date(p.promoEnd).toISOString() : null,
    availableStock: p.availableStock,
    requiresSerialNumber: p.requiresSerialNumber,
    weightGrams: p.weightGrams,
    dimensions: p.dimensions,
    images: p.images,
    specs: Object.fromEntries(p.specs ?? []),
  };
}

export function toStockView(doc: unknown) {
  const p = doc as ProductDoc;
  return {
    id: p.id as string,
    sku: p.sku,
    name: p.name,
    category: p.category,
    brand: p.brand,
    stockOnHand: p.stockOnHand,
    stockReserved: p.stockReserved,
    availableStock: p.availableStock,
    minStockThreshold: p.minStockThreshold,
    requiresSerialNumber: p.requiresSerialNumber,
    isActive: p.isActive,
  };
}

export function toAdminView(doc: unknown) {
  const p = doc as ProductDoc;
  return {
    ...toPublicView(p),
    ...toStockView(p),
    costPrice: p.costPrice,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}