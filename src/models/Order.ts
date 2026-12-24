import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { ORDER_STATUSES, SHIPPING_METHODS } from '../constants/orderStatus.js';

const money = { type: Number, required: true, min: 0 };

const itemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    costPrice: money,
    sellingPrice: money,
    quantity: { type: Number, required: true, min: 1 },
    requiresSerialNumber: { type: Boolean, required: true },
    serialNumbers: { type: [String], default: [] },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    idempotencyKey: { type: String },
    orderChannel: { type: String, default: 'ONLINE' },
    items: { type: [itemSchema], required: true },
    subtotal: money,
    shippingCost: money,
    totalAmount: money,
    shippingMethod: { type: String, enum: SHIPPING_METHODS, required: true },
    customerDetails: {
      fullName: { type: String, required: true },
      phoneNumber: { type: String, required: true },
      email: String,
      address: String,
      notes: String,
    },
    courierName: String,
    trackingNumber: String,
    status: { type: String, enum: ORDER_STATUSES, default: 'PENDING_PAYMENT' },
    statusHistory: {
      type: [
        new Schema(
          { from: String, to: String, actorId: Schema.Types.ObjectId, note: String, at: { type: Date, default: Date.now } },
          { _id: false },
        ),
      ],
      default: [],
    },
    expiresAt: { type: Date, required: true },
    paidAt: Date,
    midtransToken: String,
    midtransRedirectUrl: String,
    midtransTransactionId: String,
    paymentType: String,
    paymentReview: { required: { type: Boolean, default: false }, reason: String, resolvedAt: Date, resolvedBy: Schema.Types.ObjectId },
    refundStatus: { type: String, enum: ['PENDING', 'DONE'] },
    // "productId:SN" untuk unit yang sedang berada di pelanggan; dicabut saat retur.
    serialKeys: { type: [String], default: [] },
    returns: {
      type: [
        new Schema(
          {
            productId: Schema.Types.ObjectId,
            serialNumber: String,
            restockable: Boolean,
            note: String,
            actorId: Schema.Types.ObjectId,
            at: { type: Date, default: Date.now },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, expiresAt: 1 });
orderSchema.index({ status: 1, paidAt: -1 });
orderSchema.index({ 'items.serialNumbers': 1 });
orderSchema.index({ serialKeys: 1 }, { unique: true, partialFilterExpression: { serialKeys: { $type: 'string' } } });
orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

export type OrderDoc = HydratedDocument<InferSchemaType<typeof orderSchema>>;
export const Order = model('Order', orderSchema);
