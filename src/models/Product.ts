import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { CATEGORIES } from '../constants/catalog.js';

const rupiah = { type: Number, required: true, min: 0, validate: Number.isInteger };
const optionalRupiah = {
  type: Number,
  default: null,
  min: 0,
  validate: {
    validator: (v: number | null) => v === null || Number.isInteger(v),
    message: 'Harga promo harus berupa bilangan bulat.',
  },
};
const count = { type: Number, default: 0, min: 0, validate: Number.isInteger };
const positive = { type: Number, required: true, min: 0 };

const productSchema = new Schema(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: String, enum: CATEGORIES, required: true },
    brand: { type: String, required: true, trim: true },
    shortCaption: { type: String, required: true, trim: true },
    detailedDescription: { type: String },
    condition: { type: String, default: 'Baru / Segel (100%)', trim: true },
    costPrice: { ...rupiah, select: false },
    sellingPrice: rupiah,
    // Promo fields
    isPromo: { type: Boolean, default: false },
    promoPrice: optionalRupiah,
    promoStart: { type: Date, default: null },
    promoEnd: { type: Date, default: null },
    // Hanya inventoryService yang boleh mengubah dua field ini.
    stockOnHand: count,
    stockReserved: count,
    minStockThreshold: count,
    requiresSerialNumber: { type: Boolean, required: true },
    weightGrams: positive,
    dimensions: {
      _id: false,
      type: new Schema({ lengthCm: positive, widthCm: positive, heightCm: positive }, { _id: false }),
      required: true,
    },
    images: {
      type: [
        new Schema(
          { url: { type: String, required: true }, storagePath: { type: String, required: true } },
          { _id: false },
        ),
      ],
      default: [],
    },
    specs: { type: Map, of: Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toObject: { virtuals: true }, toJSON: { virtuals: true } },
);

productSchema.virtual('availableStock').get(function () {
  return (this.stockOnHand ?? 0) - (this.stockReserved ?? 0);
});

productSchema.index({ isActive: 1, category: 1, brand: 1, sellingPrice: 1 });
productSchema.index({ isActive: 1, createdAt: -1 });

export type ProductDoc = HydratedDocument<InferSchemaType<typeof productSchema>> & {
  availableStock: number;
};

/** Helper bersama untuk cek harga aktif (promo vs normal) di checkout/cart */
export function getEffectivePrice(p: {
  sellingPrice: number;
  isPromo?: boolean;
  promoPrice?: number | null;
  promoStart?: Date | string | null;
  promoEnd?: Date | string | null;
}): number {
  if (!p.isPromo || !p.promoPrice || p.promoPrice <= 0 || p.promoPrice >= p.sellingPrice) {
    return p.sellingPrice;
  }
  const now = Date.now();
  if (p.promoStart && now < new Date(p.promoStart).getTime()) return p.sellingPrice;
  if (p.promoEnd) {
    const end = new Date(p.promoEnd);
    end.setHours(23, 59, 59, 999);
    if (now > end.getTime()) return p.sellingPrice;
  }
  return p.promoPrice;
}

export const Product = model('Product', productSchema);