import { Schema, model } from 'mongoose';
import { MOVEMENT_TYPES, REFERENCE_TYPES } from '../constants/stock.js';

const num = { type: Number, required: true };

const stockMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    qtyChange: num,
    stockOnHandBefore: num,
    stockOnHandAfter: num,
    stockReservedBefore: num,
    stockReservedAfter: num,
    referenceType: { type: String, enum: REFERENCE_TYPES, required: true },
    referenceId: { type: String },
    note: { type: String, maxlength: 500 },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

stockMovementSchema.index({ productId: 1, createdAt: -1 });
stockMovementSchema.index({ productId: 1, type: 1, createdAt: -1 });
stockMovementSchema.index({ referenceType: 1, referenceId: 1 });

export const StockMovement = model('StockMovement', stockMovementSchema);
