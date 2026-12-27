import { Document, model, Schema } from 'mongoose';

export interface IBatch extends Document {
  batchCode: string; productName: string; category?: string; owner?: string; standard?: string; farmerId: string; logisticsId?: string; createdAt: Date;
}

const batchSchema = new Schema<IBatch>({
  batchCode: { type: String, required: true, unique: true, uppercase: true, index: true },
  productName: { type: String, required: true },
  category: { type: String },
  owner: { type: String },
  standard: { type: String },
  farmerId: { type: String, required: true },
  logisticsId: { type: String, index: true },
}, { timestamps: true });

export const Batch = model<IBatch>('Batch', batchSchema);
