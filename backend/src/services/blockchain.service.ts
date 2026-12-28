import crypto from 'crypto';
import { BlockData, BlockLike, Role, Stage } from '../types';

export interface VerificationResult { isValid: boolean; invalidBlockIndex?: number; reason?: string; }

export class BlockchainService {
  constructor(private readonly difficulty = 3) {}

  private canonicalize(value: unknown): unknown {
    if (Array.isArray(value)) return value.map((item) => this.canonicalize(item));
    if (value && typeof value === 'object') {
      return Object.keys(value as Record<string, unknown>).sort().reduce<Record<string, unknown>>((result, key) => {
        result[key] = this.canonicalize((value as Record<string, unknown>)[key]);
        return result;
      }, {});
    }
    return value;
  }

  canonicalJson(data: BlockData): string { return JSON.stringify(this.canonicalize(data)); }

  calculateHash(block: Pick<BlockLike, 'index' | 'previousHash' | 'timestamp' | 'batchCode' | 'productName' | 'stage' | 'data' | 'nonce' | 'actorId' | 'actorUsername' | 'actorRole'>): string {
    const payload = this.canonicalJson({
      index: block.index,
      previousHash: block.previousHash,
      timestamp: new Date(block.timestamp).toISOString(),
      batchCode: block.batchCode,
      productName: block.productName,
      stage: block.stage,
      data: block.data,
      nonce: block.nonce,
      actorId: block.actorId,
      actorUsername: block.actorUsername,
      actorRole: block.actorRole,
    });
    return crypto.createHash('sha256').update(payload).digest('hex');
  }

  mineBlock(block: Omit<BlockLike, 'hash'>): BlockLike {
    let nonce = 0;
    let hash = this.calculateHash({ ...block, nonce });
    const prefix = '0'.repeat(this.difficulty);
    while (!hash.startsWith(prefix)) { nonce += 1; hash = this.calculateHash({ ...block, nonce }); }
    return { ...block, nonce, hash };
  }

  createBlock(index: number, batchCode: string, productName: string, stage: Stage, data: BlockData, actor: { id: string; username: string; role: Role }, previousHash = '0'): BlockLike {
    return this.mineBlock({
      index,
      timestamp: new Date().toISOString(),
      batchCode,
      productName,
      stage,
      data,
      previousHash,
      nonce: 0,
      actorId: actor.id,
      actorUsername: actor.username,
      actorRole: actor.role,
    });
  }

  verifyChain(blocks: BlockLike[]): VerificationResult {
    const ordered = [...blocks].sort((a, b) => a.index - b.index);
    for (let i = 0; i < ordered.length; i += 1) {
      const block = ordered[i];
      const recalculated = this.calculateHash(block);
      if (recalculated !== block.hash) return { isValid: false, invalidBlockIndex: block.index, reason: 'Hash của block không khớp dữ liệu.' };
      if (i === 0) {
        if (block.index !== 0 || block.previousHash !== '0') return { isValid: false, invalidBlockIndex: block.index, reason: 'Block khởi tạo không hợp lệ.' };
      } else {
        const previous = ordered[i - 1];
        if (block.index !== previous.index + 1 || block.previousHash !== previous.hash) return { isValid: false, invalidBlockIndex: block.index, reason: 'Liên kết previousHash không hợp lệ.' };
      }
    }
    return { isValid: true };
  }
}

export const blockchainService = new BlockchainService();
