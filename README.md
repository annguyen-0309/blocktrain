# BlockTrain

BlockTrain là hệ thống truy xuất nguồn gốc nông sản sử dụng blockchain. Mỗi lô hàng có workflow riêng gồm nhiều chặng tùy biến. Smart contract lưu dữ liệu nghiệp vụ và quyền; dữ liệu lớn được lưu trên IPFS, còn hash và URI được ghi lên blockchain.

## Tính năng

- Tạo batch on-chain bằng MetaMask.
- Workflow linh hoạt theo từng lô.
- Phân quyền từng chặng cho Admin, Farmer hoặc Logistics.
- Ghi hash dữ liệu và metadata URI trên smart contract.
- Upload metadata, hình ảnh và tài liệu lớn lên IPFS.
- Offer/accept bàn giao lô hàng.
- Recall theo quy trình đề xuất rồi Admin duyệt.
- Đọc stage, event và transaction history trực tiếp từ RPC.
- Tạo QR on-chain; QR mở trang truy xuất bằng `chainId`, `contract address` và `batchId`.
- Deploy local Hardhat hoặc Ethereum Sepolia.
- Giữ API/MongoDB legacy để tương thích dashboard cũ trong giai đoạn migration.

## Kiến trúc

```text
MetaMask -> React/Vite -> Smart contract -> Ethereum/Hardhat
                 |
                 +-> IPFS: metadata, ảnh, tài liệu lớn

Express + MongoDB: API JWT và dashboard legacy
```

Trang `/web3` đọc dữ liệu on-chain trực tiếp từ contract. MongoDB không phải nguồn đọc của luồng Web3; MongoDB chỉ còn phục vụ các route legacy.

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Web3 | ethers.js, MetaMask |
| Smart contract | Solidity 0.8.24, Hardhat |
| Storage | IPFS, tương thích Pinata API |
| Backend legacy | Node.js, Express, TypeScript |
| Database legacy | MongoDB, Mongoose |
| Authentication legacy | JWT, bcrypt |
| Container | Docker Compose |

## Cấu trúc

```text
blocktrain/
├── blockchain/
│   ├── contracts/BlockTrainTraceability.sol
│   ├── scripts/deploy.js
│   ├── test/BlockTrainTraceability.js
│   ├── hardhat.config.js
│   └── .env.example
├── frontend/
│   ├── src/pages/Web3Page.tsx
│   ├── src/web3.ts
│   └── src/components/FlexibleStageTimeline.tsx
├── backend/                 # API legacy
├── docker-compose.yml
└── README.md
```

## Yêu cầu

- Node.js 20 trở lên và npm.
- MetaMask khi dùng Web3.
- Docker Desktop nếu chạy toàn bộ hệ thống bằng Docker.
- Sepolia ETH khi deploy Sepolia.
- IPFS provider nếu cần lưu dữ liệu thật trên IPFS.

## Chạy local blockchain

```powershell
cd D:\blocktrain\blockchain
npm install
npm run node
```

Giữ terminal Hardhat chạy tại `http://127.0.0.1:8545`. Mở terminal thứ hai:

```powershell
cd D:\blocktrain\blockchain
npm run compile
npm test
npm run deploy:local
```

Script deploy in ra contract address. Nếu khởi động lại Hardhat node, hãy deploy lại vì state local có thể thay đổi.

### MetaMask local

| Trường | Giá trị |
|---|---|
| Network name | `BlockTrain Local` |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency | `ETH` |

Chỉ import private key do Hardhat in ra cho local development. Không dùng key đó trên testnet hoặc mainnet.

## Chạy frontend Web3

Tạo `frontend/.env`:

```env
VITE_API_URL=http://localhost:4000/api
VITE_BLOCKTRAIN_CHAIN_ID=31337
VITE_BLOCKTRAIN_CONTRACT_ADDRESS=0x<contract-address>
VITE_IPFS_UPLOAD_URL=
VITE_IPFS_UPLOAD_TOKEN=
```

Chạy frontend:

```powershell
cd D:\blocktrain\frontend
npm install
npm run dev
```

Mở `http://localhost:5173/web3`, kết nối MetaMask và xác nhận đúng network.

Sau khi đọc một batch, khu vực **QR truy xuất on-chain** sẽ xuất hiện. QR này mở `/trace` và đọc batch trực tiếp từ smart contract. QR legacy của dashboard cũ vẫn mở `/trace/{batchCode}` như trước.

## Workflow và quyền custom

Mỗi batch có workflow riêng. Hai mảng workflow và role phải cùng độ dài:

```text
workflow      = [GROWING, QUALITY_CHECK, PACKING, DISTRIBUTION]
workflowRoles = [0,       1,              2,       2]
```

Role code: `0 = Admin`, `1 = Farmer`, `2 = Logistics`.

Contract kiểm tra workflow không rỗng, đúng stage kế tiếp, đúng role và đúng ví được gán cho batch. Batch đã recall không thể thêm stage. Chặng đầu được tạo cùng batch bởi Admin; các chặng sau dùng nút **Thêm chặng**.

## IPFS

Frontend upload nội dung bằng `uploadToIpfs()`. Smart contract chỉ lưu `dataHash` và `metadataUri`, ví dụ `ipfs://<CID>`.

Ví dụ Pinata:

```env
VITE_IPFS_UPLOAD_URL=https://api.pinata.cloud/pinning/pinJSONToIPFS
VITE_IPFS_UPLOAD_TOKEN=<pinata-token>
```

Nếu chưa cấu hình provider, ứng dụng dùng `data:` URI cho local demo; đây không phải IPFS production. Production nên dùng upload proxy hoặc signed token ngắn hạn, không nhúng JWT IPFS dài hạn vào frontend.

## Recall và bàn giao

Recall:

```text
Farmer/Logistics -> proposeRecall(batchId, reason)
Admin            -> resolveRecall(batchId, true/false)
```

Farmer hoặc Logistics được gán chỉ có thể đề xuất. Admin duyệt hoặc từ chối. Khi được duyệt, batch bị khóa stage mới. `recallBatch` chỉ còn là quyền emergency của Admin.

Bàn giao dùng `offerHandover(batchId, receiver)` rồi `acceptHandover(batchId)`.

## Event indexer và transaction history

Nút **Transaction history** gọi `queryFilter()` để đọc event từ RPC, hiển thị tên event, block number và transaction hash. Event chính gồm `BatchCreated`, `StageAdded`, `HandoverOffered`, `HandoverAccepted`, `RecallProposed`, `RecallResolved`, `BatchRecalled` và `RoleUpdated`.

Cơ chế hiện tại là index trực tiếp phù hợp demo/testnet nhỏ. Production nên thêm worker indexer persistent có checkpoint, retry và cache tìm kiếm.

## Deploy Sepolia

Tạo `blockchain/.env` từ `blockchain/.env.example`:

```env
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/<project-id>
DEPLOYER_PRIVATE_KEY=0x<private-key>
```

Deployer cần Sepolia ETH:

```powershell
cd D:\blocktrain\blockchain
npm install
npm run compile
npm run deploy:sepolia
```

Cấu hình frontend với `VITE_BLOCKTRAIN_CHAIN_ID=11155111` và `VITE_BLOCKTRAIN_CONTRACT_ADDRESS=0x<sepolia-contract-address>`, sau đó chạy `npm run build`. Không commit `.env` hoặc private key.

## Backend/MongoDB legacy

### Backend anchor lên BlockTrain

Khi cấu hình các biến `BLOCKTRAIN_*`, API tạo lô sẽ chạy theo luồng: tạo block nội bộ và lưu MongoDB, băm dữ liệu bằng Keccak-256, gọi `createBatch` bằng ví Admin backend, rồi lưu `batchId`, `transactionHash`, `blockNumber`, `contractAddress` và `dataHash` vào trường `onChain` của batch. Nếu không cấu hình các biến này, API vẫn chạy legacy như trước.

```env
BLOCKTRAIN_RPC_URL=http://host.docker.internal:8545
BLOCKTRAIN_CONTRACT_ADDRESS=0x<contract-address>
BLOCKTRAIN_PRIVATE_KEY=0x<admin-private-key>
BLOCKTRAIN_FARMER_ADDRESS=0x<farmer-address>
BLOCKTRAIN_LOGISTICS_ADDRESS=0x<logistics-address>
```

Không commit private key. Các key Hardhat chỉ dùng cho local demo.

Chạy bằng Docker:

```powershell
cd D:\blocktrain
docker compose up --build -d
docker compose ps
docker compose logs backend
docker compose logs frontend
```

Địa chỉ mặc định: frontend `http://localhost:5173`, backend `http://localhost:4000`, health `http://localhost:4000/api/health`, MongoDB `localhost:27017`.

Tài khoản local: `admin / Admin@123`, `farmer / Farmer@123`, `logistics / Logistics@123`. Chỉ dùng cho local demo.

API legacy chính: `POST /auth/login`, `GET /batches`, `POST /batches`, `POST /batches/:batchCode/blocks`, `GET /public/trace/:batchCode`, `PATCH /demo/tamper/:blockId`, `PATCH /demo/restore/:blockId`, `GET /audit-logs`, `GET /blockchain/health`.

Endpoint protected dùng `Authorization: Bearer <jwt-token>`. Dừng bằng `docker compose down`; dùng `docker compose down -v` chỉ khi muốn xóa volume MongoDB demo.

## Kiểm thử

```powershell
cd D:\blocktrain\blockchain
npm run compile
npm test

cd ..\frontend
npm run build

cd ..\backend
npm test
npm run build
```

Test Web3 thủ công: deploy contract, cấu hình address, kết nối MetaMask, tạo batch nhiều stage, thêm stage bằng đúng ví, test sai quyền, offer/accept, đề xuất recall, Admin duyệt/từ chối và đọc transaction history.

## Biến môi trường

Frontend: `VITE_API_URL`, `VITE_BLOCKTRAIN_CHAIN_ID`, `VITE_BLOCKTRAIN_CONTRACT_ADDRESS`, `VITE_IPFS_UPLOAD_URL`, `VITE_IPFS_UPLOAD_TOKEN`.

`VITE_BLOCKTRAIN_RPC_URL` là RPC read-only tùy chọn để khách quét QR đọc blockchain mà không cần MetaMask; nếu bỏ trống, trình duyệt sẽ dùng provider của MetaMask.

Blockchain: `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`.

Backend legacy: `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `POW_DIFFICULTY`.

## Trạng thái MongoDB và giới hạn

MongoDB chưa bị xóa hoàn toàn vì dashboard, JWT login và API legacy còn sử dụng. Luồng Web3 đã tách khỏi MongoDB để đọc dữ liệu on-chain. Muốn bỏ hẳn MongoDB cần chuyển toàn bộ route legacy sang wallet signature và dữ liệu contract/IPFS trước khi xóa service database.

Các giới hạn khác: Web3 và legacy chưa đồng bộ hai chiều; IPFS fallback chỉ phù hợp local; event history chưa có persistent index database; contract cần audit độc lập; Hardhat local mất state khi node bị xóa; không ghi dữ liệu cá nhân nhạy cảm lên blockchain công khai.

## Lộ trình production

1. Migration toàn bộ route legacy khỏi MongoDB.
2. Wallet signature thay JWT trong luồng Web3.
3. Event indexer persistent có checkpoint và retry.
4. IPFS upload proxy với token ngắn hạn.
5. Multisig cho Admin và quản lý role.
6. Audit contract, rate limit, monitoring và secret manager.
7. Deploy production sau khi đánh giá chi phí gas.

## Bảo mật

- Không commit private key, JWT secret hoặc IPFS token.
- Không dùng private key Hardhat trên Sepolia/mainnet.
- Tắt seed account và endpoint tamper/restore khi production.
- Dùng HTTPS, CORS allowlist và rate limit.
- Kiểm tra quyền Admin trước khi deploy contract thật.
