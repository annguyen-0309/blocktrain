import { Document, model, Schema } from 'mongoose';
import { BlockData, Stage } from '../types';

export interface IBlock extends Document {
  index: number; timestamp: Date; batchCode: string; stage: Stage;
  data: BlockData; previousHash: string; nonce: number; hash: string; originalHash?: string; originalData?: BlockData; tamperedAt?: Date;
}

const blockSchema = new Schema<IBlock>({
  index: { type: Number, required: true },
  timestamp: { type: Date, required: true },
  batchCode: { type: String, required: true, index: true },
  stage: { type: String, enum: ['GIEO_TRONG', 'THU_HOACH', 'DONG_GOI', 'PHAN_PHOI'], required: true },
  data: { type: Schema.Types.Mixed, required: true },
  previousHash: { type: String, required: true },
  nonce: { type: Number, required: true },
  hash: { type: String, required: true, unique: true },
  originalHash: { type: String },
  originalData: { type: Schema.Types.Mixed },
  tamperedAt: { type: Date },
}, { timestamps: true });

blockSchema.index({ batchCode: 1, index: 1 }, { unique: true });
export const Block = model<IBlock>('Block', blockSchema);
