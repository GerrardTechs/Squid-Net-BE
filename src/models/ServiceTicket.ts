import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { DEVICE_TYPES, TICKET_STATUSES } from '../constants/service.js';

const money = { type: Number, required: true, min: 0 };

const partSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    sellingPrice: money,
    costPrice: money,
    requiresSerialNumber: { type: Boolean, required: true },
    serialNumbers: { type: [String], default: [] },
  },
  { _id: false },
);

const schema = new Schema(
  {
    ticketNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    serviceId: { type: Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
    serviceName: { type: String, required: true },
    diagnosisFee: money,
    customerDetails: { fullName: { type: String, required: true }, phoneNumber: { type: String, required: true } },
    device: {
      type: { type: String, enum: DEVICE_TYPES, required: true },
      brand: { type: String, required: true },
      model: { type: String, required: true },
      serialNumber: String,
      accessories: [String],
    },
    complaint: { type: String, required: true },
    diagnosis: String,
    laborCost: { type: Number, default: 0 },
    parts: { type: [partSchema], default: [] },
    quoteTotal: Number,
    quoteDecision: { type: String, enum: ['APPROVED', 'REJECTED'] },
    amountDue: { type: Number, default: 0 },
    status: { type: String, enum: TICKET_STATUSES, default: 'BOOKED' },
    statusHistory: {
      type: [
        new Schema(
          { from: String, to: String, actorId: Schema.Types.ObjectId, note: String, at: { type: Date, default: Date.now } },
          { _id: false },
        ),
      ],
      default: [],
    },
    technicianId: { type: Schema.Types.ObjectId, ref: 'User' },
    paidAt: Date,
    paidOrderId: String,
    paymentType: String,
    payment: { attempt: { type: Number, default: 0 }, token: String, redirectUrl: String, expiresAt: Date },
    paymentReview: { required: { type: Boolean, default: false }, reason: String },
    serialKeys: { type: [String], default: [] },
  },
  { timestamps: true },
);

schema.index({ userId: 1, createdAt: -1 });
schema.index({ status: 1, createdAt: -1 });
schema.index({ paidAt: -1 });
schema.index({ serialKeys: 1 }, { unique: true, partialFilterExpression: { serialKeys: { $type: 'string' } } });

export type TicketDoc = HydratedDocument<InferSchemaType<typeof schema>>;
export const ServiceTicket = model('ServiceTicket', schema);
