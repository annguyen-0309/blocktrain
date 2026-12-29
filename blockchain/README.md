# BlockTrain Web3

This folder contains the real on-chain version of BlockTrain.

## Local Hardhat network

```powershell
cd D:\blocktrain\blockchain
npm install
npm run node
```

Open a second terminal and deploy:

```powershell
cd D:\blocktrain\blockchain
npm run deploy:local
```

The deploy command prints the contract address and enables the second and third Hardhat accounts as Farmer and Logistics. The first account remains the Admin.

Add the printed address to `frontend/.env`:

```env
VITE_BLOCKTRAIN_CHAIN_ID=31337
VITE_BLOCKTRAIN_CONTRACT_ADDRESS=0x...
```

In MetaMask, add a custom network with RPC `http://127.0.0.1:8545` and chain ID `31337`. Import the test accounts printed by Hardhat only for local development. Never use these private keys on a public network.

Start the frontend:

```powershell
cd D:\blocktrain\frontend
npm run dev
```

Then open **Web3** and connect MetaMask. The page supports on-chain batch creation, stage updates, handover offer/accept, recall, and reading stage history.

## Tests

```powershell
npm run compile
npm test
```
