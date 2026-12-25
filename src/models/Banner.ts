import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true },
    linkUrl: { type: String },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    image: { type: new Schema({ url: String, storagePath: String }, { _id: false }) },
  },
  { timestamps: true },
);
schema.index({ isActive: 1, sortOrder: 1 });

export const Banner = model('Banner', schema);
