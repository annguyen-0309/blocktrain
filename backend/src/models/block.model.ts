import { Document, model, Schema } from 'mongoose';
import { BlockData, Stage } from '../types';

export interface IBlock extends Document {
  index: number; timestamp: Date; batchCode: string; productName: string; stage: Stage;
  data: BlockData; previousHash: string; nonce: number; hash: string;
  merkleRoot?: string; signature?: string; signerPublicKey?: string;
  miningDurationMs?: number; nonceAttempts?: number; powDifficulty?: number;
  actorId: string; actorUsername: string; actorRole: 'ADMIN' | 'FARMER' | 'LOGISTICS';
  originalHash?: string; originalData?: BlockData; tamperedAt?: Date;
}

const blockSchema = new Schema<IBlock>({
  index: { type: Number, required: true },
  timestamp: { type: Date, required: true },
  batchCode: { type: String, required: true, index: true },
  productName: { type: String, required: true },
  stage: { type: String, enum: ['GIEO_TRONG', 'THU_HOACH', 'DONG_GOI', 'PHAN_PHOI'], required: true },
  data: { type: Schema.Types.Mixed, required: true },
  previousHash: { type: String, required: true },
  nonce: { type: Number, required: true },
  hash: { type: String, required: true, unique: true },
  merkleRoot: { type: String },
  signature: { type: String },
  signerPublicKey: { type: String },
  miningDurationMs: { type: Number },
  nonceAttempts: { type: Number },
  powDifficulty: { type: Number },
  actorId: { type: String, required: true },
  actorUsername: { type: String, required: true },
  actorRole: { type: String, enum: ['ADMIN', 'FARMER', 'LOGISTICS'], required: true },
  originalHash: { type: String },
  originalData: { type: Schema.Types.Mixed },
  tamperedAt: { type: Date },
}, { timestamps: true });

blockSchema.index({ batchCode: 1, index: 1 }, { unique: true });
export const Block = model<IBlock>('Block', blockSchema);
