import { BrowserProvider, Contract, EventLog, JsonRpcProvider, JsonRpcSigner, Provider, keccak256, toUtf8Bytes } from 'ethers';

export const BLOCKTRAIN_CHAIN_ID = Number(import.meta.env.VITE_BLOCKTRAIN_CHAIN_ID || 31337);
export const BLOCKTRAIN_CONTRACT_ADDRESS = import.meta.env.VITE_BLOCKTRAIN_CONTRACT_ADDRESS || '';
export const BLOCKTRAIN_RPC_URL = import.meta.env.VITE_BLOCKTRAIN_RPC_URL || '';

export const BLOCKTRAIN_ABI = [
  'function nextBatchId() view returns (uint256)',
  'function owner() view returns (address)',
  'function admins(address) view returns (bool)',
  'function farmers(address) view returns (bool)',
  'function logisticsOperators(address) view returns (bool)',
  'function createBatch(string code,string productName,address farmer,address logistics,string[] workflow,uint8[] workflowRoles,bytes32 initialDataHash,string metadataUri,uint64 expiresAt) returns (uint256 batchId)',
  'function addStage(uint256 batchId,string stage,bytes32 dataHash,string metadataUri)',
  'function offerHandover(uint256 batchId,address receiver)',
  'function acceptHandover(uint256 batchId)',
  'function recallBatch(uint256 batchId,string reason)',
  'function proposeRecall(uint256 batchId,string reason)',
  'function resolveRecall(uint256 batchId,bool approve)',
  'function setExpiry(uint256 batchId,uint64 expiresAt)',
  { name: 'getBatch', type: 'function', stateMutability: 'view', inputs: [{ name: 'batchId', type: 'uint256' }], outputs: [{ name: '', type: 'tuple', components: [{ name: 'id', type: 'uint256' }, { name: 'code', type: 'string' }, { name: 'productName', type: 'string' }, { name: 'farmer', type: 'address' }, { name: 'logistics', type: 'address' }, { name: 'createdAt', type: 'uint64' }, { name: 'expiresAt', type: 'uint64' }, { name: 'recalled', type: 'bool' }, { name: 'stageCount', type: 'uint8' }] }] },
  'function getStageCount(uint256 batchId) view returns (uint256)',
  { name: 'getStage', type: 'function', stateMutability: 'view', inputs: [{ name: 'batchId', type: 'uint256' }, { name: 'index', type: 'uint256' }], outputs: [{ name: '', type: 'tuple', components: [{ name: 'stage', type: 'string' }, { name: 'actor', type: 'address' }, { name: 'dataHash', type: 'bytes32' }, { name: 'metadataUri', type: 'string' }, { name: 'timestamp', type: 'uint64' }] }] },
  'function getWorkflowStage(uint256 batchId,uint256 index) view returns (string name,uint8 roleCode)',
  'function getWorkflowLength(uint256 batchId) view returns (uint256)',
  'function handovers(uint256) view returns (address sender,address receiver,bool accepted,uint64 offeredAt,uint64 acceptedAt)',
  'function recallProposals(uint256) view returns (address proposer,string reason,bool pending,bool approved,uint64 proposedAt,uint64 resolvedAt)',
  'event BatchCreated(uint256 indexed batchId,string code,address indexed farmer,address indexed logistics)',
  'event StageAdded(uint256 indexed batchId,string stage,address indexed actor,bytes32 dataHash,string metadataUri)',
  'event HandoverOffered(uint256 indexed batchId,address indexed sender,address indexed receiver)',
  'event HandoverAccepted(uint256 indexed batchId,address indexed receiver)',
  'event RecallProposed(uint256 indexed batchId,address indexed proposer,string reason)',
  'event RecallResolved(uint256 indexed batchId,address indexed admin,bool approved)',
  'event BatchRecalled(uint256 indexed batchId,address indexed actor,string reason)',
];

type EthereumProvider = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };

declare global {
  interface Window { ethereum?: EthereumProvider; }
}

export function ensureWeb3Config(): void {
  if (!BLOCKTRAIN_CONTRACT_ADDRESS) throw new Error('Chưa cấu hình VITE_BLOCKTRAIN_CONTRACT_ADDRESS. Hãy deploy contract và thêm địa chỉ vào frontend/.env.');
  if (!window.ethereum) throw new Error('Không tìm thấy MetaMask. Hãy cài MetaMask trên trình duyệt.');
}

export async function connectWallet(): Promise<{ provider: BrowserProvider; signer: JsonRpcSigner; address: string; chainId: number }> {
  ensureWeb3Config();
  let provider = new BrowserProvider(window.ethereum as never);
  await provider.send('eth_requestAccounts', []);
  let network = await provider.getNetwork();
  let chainId = Number(network.chainId);
  if (chainId !== BLOCKTRAIN_CHAIN_ID) {
    const hexChainId = `0x${BLOCKTRAIN_CHAIN_ID.toString(16)}`;
    try {
      await window.ethereum!.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexChainId }] });
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code?: number }).code : undefined;
      if (code !== 4902) throw new Error(`Sai mạng blockchain. Cần chain ID ${BLOCKTRAIN_CHAIN_ID}.`);
      await window.ethereum!.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: hexChainId,
          chainName: 'BlockTrain Local',
          nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
          rpcUrls: [BLOCKTRAIN_RPC_URL || 'http://127.0.0.1:8545'],
        }],
      });
    }
    // MetaMask emits a network-change event; recreate ethers' provider so it does not keep chain 1 cached.
    provider = new BrowserProvider(window.ethereum as never);
    network = await provider.getNetwork();
    chainId = Number(network.chainId);
  }
  if (chainId !== BLOCKTRAIN_CHAIN_ID) throw new Error(`Sai mạng blockchain. Cần chain ID ${BLOCKTRAIN_CHAIN_ID}.`);
  const signer = await provider.getSigner();
  return { provider, signer, address: await signer.getAddress(), chainId };
}

export function contractWithSigner(signer: JsonRpcSigner): Contract {
  ensureWeb3Config();
  return new Contract(BLOCKTRAIN_CONTRACT_ADDRESS, BLOCKTRAIN_ABI, signer);
}

export function readProvider(): Provider {
  if (BLOCKTRAIN_RPC_URL) return new JsonRpcProvider(BLOCKTRAIN_RPC_URL);
  if (window.ethereum) return new BrowserProvider(window.ethereum as never);
  throw new Error('Không tìm thấy provider blockchain. Hãy cài MetaMask hoặc cấu hình VITE_BLOCKTRAIN_RPC_URL.');
}

export function hashDocument(value: string): string {
  return keccak256(toUtf8Bytes(value));
}

export async function uploadToIpfs(value: unknown): Promise<{ uri: string; hash: string }> {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  const hash = hashDocument(serialized);
  const endpoint = import.meta.env.VITE_IPFS_UPLOAD_URL as string | undefined;
  const token = import.meta.env.VITE_IPFS_UPLOAD_TOKEN as string | undefined;
  if (!endpoint || !token) return { uri: `data:application/json,${encodeURIComponent(serialized)}`, hash };
  const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ pinataContent: typeof value === 'string' ? { data: value } : value }) });
  if (!response.ok) throw new Error('Không thể upload metadata lên IPFS.');
  const body = await response.json() as { IpfsHash?: string };
  if (!body.IpfsHash) throw new Error('IPFS không trả về CID.');
  return { uri: `ipfs://${body.IpfsHash}`, hash };
}

export type ChainEvent = { name: string; blockNumber: number; transactionHash: string; args: string[] };

export type OnChainTrace = {
  id: bigint;
  code: string;
  productName: string;
  farmer: string;
  logistics: string;
  recalled: boolean;
  stageCount: bigint;
  workflow: string[];
  stages: Array<{ stage: string; actor: string; dataHash: string; metadataUri: string; timestamp: bigint }>;
};

export async function readOnChainBatch(provider: Provider, batchId: string | bigint, contractAddress = BLOCKTRAIN_CONTRACT_ADDRESS): Promise<OnChainTrace> {
  if (!contractAddress) throw new Error('Chưa cấu hình địa chỉ smart contract.');
  const contract = new Contract(contractAddress, BLOCKTRAIN_ABI, provider);
  const id = BigInt(batchId);
  const batch = await contract.getBatch(id);
  const workflowLength = Number(await contract.getWorkflowLength(id));
  const workflow: string[] = [];
  for (let index = 0; index < workflowLength; index += 1) workflow.push((await contract.getWorkflowStage(id, BigInt(index))).name);
  const stageCount = Number(await contract.getStageCount(id));
  const stages: OnChainTrace['stages'] = [];
  for (let index = 0; index < stageCount; index += 1) {
    const stage = await contract.getStage(id, BigInt(index));
    stages.push({ stage: stage.stage || workflow[index] || `Stage ${index}`, actor: stage.actor, dataHash: stage.dataHash, metadataUri: stage.metadataUri, timestamp: stage.timestamp });
  }
  return { id: batch.id, code: batch.code, productName: batch.productName, farmer: batch.farmer, logistics: batch.logistics, recalled: batch.recalled, stageCount: batch.stageCount, workflow, stages };
}

export async function readContractEvents(provider: BrowserProvider, fromBlock = 0): Promise<ChainEvent[]> {
  ensureWeb3Config();
  const contract = new Contract(BLOCKTRAIN_CONTRACT_ADDRESS, BLOCKTRAIN_ABI, provider);
  const logs = await contract.queryFilter('*', fromBlock, 'latest');
  return logs.map((log) => { const event = log as EventLog; return { name: event.fragment?.name || 'Unknown', blockNumber: event.blockNumber, transactionHash: event.transactionHash, args: Array.from(event.args || []).map((value) => String(value)) }; });
}

export function stageName(stage: number): string {
  return ['Gieo trồng', 'Thu hoạch', 'Đóng gói', 'Phân phối'][stage] || `Stage ${stage}`;
}
