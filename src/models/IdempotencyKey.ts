import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    scope: { type: String, required: true },
    key: { type: String, required: true },
    requestHash: { type: String, required: true },
    status: { type: String, enum: ['PROCESSING', 'COMPLETED'], required: true },
    response: { type: Schema.Types.Mixed },
    lockedUntil: { type: Date },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
schema.index({ userId: 1, scope: 1, key: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyKey = model('IdempotencyKey', schema);
