export type Role = 'ADMIN' | 'FARMER' | 'LOGISTICS';
export type Stage = 'GIEO_TRONG' | 'THU_HOACH' | 'DONG_GOI' | 'PHAN_PHOI';
export type DataMap = Record<string, unknown>;
export interface User { id: string; username: string; role: Role; }
export interface Block { _id: string; index: number; timestamp: string; batchCode: string; stage: Stage; data: DataMap; previousHash: string; nonce: number; hash: string; originalHash?: string; originalData?: DataMap; recalculatedHash?: string; tamperedAt?: string; }
export interface Batch { _id: string; batchCode: string; productName: string; farmerId: string; logisticsId?: string; category?: string; owner?: string; standard?: string; blocks?: Block[]; }
export interface PublicBatch { _id: string; batchCode: string; productName: string; createdAt?: string; }
export interface AuditLog { _id: string; action: string; actorUsername: string; actorRole: string; batchCode?: string; blockId?: string; details: Record<string, unknown>; timestamp: string; previousHash: string; hash: string; recalculatedHash: string; }
export interface AuditLogsResponse { logs: AuditLog[]; verification: { isValid: boolean; invalidIndex?: number; reason?: string }; }
export interface TraceResponse { batch: Batch; blocks: Block[]; verification: { isValid: boolean; invalidBlockIndex?: number; reason?: string }; }
