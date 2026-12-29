import { Document, model, Schema } from 'mongoose';

export interface IBatch extends Document {
  batchCode: string; productName: string; category?: string; owner?: string; standard?: string; farmerId: string; logisticsId?: string; workflow: string[]; onChain?: { status: 'PENDING' | 'ANCHORED' | 'FAILED'; contractAddress?: string; chainId?: number; batchId?: string; transactionHash?: string; blockNumber?: number; dataHash?: string; error?: string; anchoredAt?: Date }; createdAt: Date;
}

const batchSchema = new Schema<IBatch>({
  batchCode: { type: String, required: true, unique: true, uppercase: true, index: true },
  productName: { type: String, required: true },
  category: { type: String },
  owner: { type: String },
  standard: { type: String },
  farmerId: { type: String, required: true },
  logisticsId: { type: String, index: true },
  workflow: { type: [String], required: true, default: ['GIEO_TRONG', 'THU_HOACH', 'DONG_GOI', 'PHAN_PHOI'] },
  onChain: {
    status: { type: String, enum: ['PENDING', 'ANCHORED', 'FAILED'] },
    contractAddress: String,
    chainId: Number,
    batchId: String,
    transactionHash: String,
    blockNumber: Number,
    dataHash: String,
    error: String,
    anchoredAt: Date,
  },
}, { timestamps: true });

export const Batch = model<IBatch>('Batch', batchSchema);
