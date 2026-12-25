import { Schema, model } from 'mongoose';
import { DEVICE_TYPES } from '../constants/service.js';

const money = { type: Number, required: true, min: 0 };

const schema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    deviceTypes: { type: [{ type: String, enum: DEVICE_TYPES }], required: true },
    description: { type: String, required: true },
    basePrice: money, // estimasi "mulai dari"
    diagnosisFee: money, // ditagih bila penawaran ditolak
    estimatedDays: { type: Number, required: true, min: 1 },
    image: { type: new Schema({ url: String, storagePath: String }, { _id: false }) },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const ServiceCatalog = model('ServiceCatalog', schema);
