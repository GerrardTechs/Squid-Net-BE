import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { CATEGORIES } from '../constants/catalog.js';

const rupiah = { type: Number, required: true, min: 0, validate: Number.isInteger };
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
    costPrice: { ...rupiah, select: false },
    sellingPrice: rupiah,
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
      type: [new Schema({ url: { type: String, required: true }, storagePath: { type: String, required: true } }, { _id: false })],
      default: [],
    },
    specs: { type: Map, of: Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toObject: { virtuals: true } },
);

productSchema.virtual('availableStock').get(function () {
  return (this.stockOnHand ?? 0) - (this.stockReserved ?? 0);
});
productSchema.index({ isActive: 1, category: 1, brand: 1, sellingPrice: 1 });
productSchema.index({ isActive: 1, createdAt: -1 });

export type ProductDoc = HydratedDocument<InferSchemaType<typeof productSchema>> & { availableStock: number };
export const Product = model('Product', productSchema);
