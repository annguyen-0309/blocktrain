import { Contract, JsonRpcProvider, Wallet, keccak256, toUtf8Bytes } from 'ethers';
import { env } from '../config/env';

const ABI = [
  'function createBatch(string code,string productName,address farmer,address logistics,string[] workflow,uint8[] workflowRoles,bytes32 initialDataHash,string metadataUri,uint64 expiresAt) returns (uint256 batchId)',
  'event BatchCreated(uint256 indexed batchId,string code,address indexed farmer,address indexed logistics)',
];

export type AnchorInput = {
  code: string;
  productName: string;
  farmerAddress: string;
  logisticsAddress: string;
  workflow: string[];
  data: Record<string, unknown>;
};

export type AnchorResult = {
  status: 'ANCHORED';
  contractAddress: string;
  chainId: number;
  batchId: string;
  transactionHash: string;
  blockNumber: number;
  dataHash: string;
};

function roleForStage(stage: string, index: number): number {
  if (index === 0) return 0;
  const normalized = stage.trim().toUpperCase();
  return ['THU_HOACH', 'HARVEST', 'GROWING', 'PLANTING'].includes(normalized) ? 1 : 2;
}

export const blockchainAnchorService = {
  isConfigured(): boolean {
    return Boolean(env.blocktrainRpcUrl && env.blocktrainContractAddress && env.blocktrainPrivateKey);
  },

  async createBatch(input: AnchorInput): Promise<AnchorResult> {
    if (!this.isConfigured()) throw new Error('Blockchain anchor chưa được cấu hình.');
    const provider = new JsonRpcProvider(env.blocktrainRpcUrl);
    const wallet = new Wallet(env.blocktrainPrivateKey!, provider);
    const contract = new Contract(env.blocktrainContractAddress!, ABI, wallet);
    const serialized = JSON.stringify({ code: input.code, productName: input.productName, stage: input.workflow[0], data: input.data });
    const dataHash = keccak256(toUtf8Bytes(serialized));
    const metadataUri = `data:application/json,${encodeURIComponent(serialized)}`;
    const roles = input.workflow.map(roleForStage);
    const transaction = await contract.createBatch(input.code, input.productName, input.farmerAddress, input.logisticsAddress, input.workflow, roles, dataHash, metadataUri, 0);
    const receipt = await transaction.wait();
    if (!receipt) throw new Error('Không nhận được receipt từ blockchain.');
    let batchId = '';
    for (const log of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed?.name === 'BatchCreated') { batchId = String(parsed.args.batchId); break; }
      } catch { /* Ignore logs emitted by another contract. */ }
    }
    if (!batchId) throw new Error('Không đọc được batchId từ event BatchCreated.');
    return { status: 'ANCHORED', contractAddress: env.blocktrainContractAddress!, chainId: Number((await provider.getNetwork()).chainId), batchId, transactionHash: receipt.hash, blockNumber: receipt.blockNumber, dataHash };
  },
};
