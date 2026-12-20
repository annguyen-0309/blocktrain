export type Role = 'ADMIN' | 'FARMER' | 'LOGISTICS';
export type Stage = 'GIEO_TRONG' | 'THU_HOACH' | 'DONG_GOI' | 'PHAN_PHOI';
export type DataMap = Record<string, unknown>;
export interface User { id: string; username: string; role: Role; }
export interface Block { _id: string; index: number; timestamp: string; batchCode: string; stage: Stage; data: DataMap; previousHash: string; nonce: number; hash: string; }
export interface Batch { _id: string; batchCode: string; productName: string; farmerId: string; blocks?: Block[]; }
export interface TraceResponse { batch: Batch; blocks: Block[]; verification: { isValid: boolean; invalidBlockIndex?: number; reason?: string }; }
