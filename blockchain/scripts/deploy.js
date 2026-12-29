const hre = require('hardhat');

async function main() {
  const signers = await hre.ethers.getSigners();
  const [deployer, farmer, logistics] = signers;
  const factory = await hre.ethers.getContractFactory('BlockTrainTraceability');
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  await (await contract.setRole(hre.ethers.id('FARMER'), farmer.address, true)).wait();
  await (await contract.setRole(hre.ethers.id('LOGISTICS'), logistics.address, true)).wait();
  const address = await contract.getAddress();
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Farmer: ${farmer.address}`);
  console.log(`Logistics: ${logistics.address}`);
  console.log(`BlockTrainTraceability: ${address}`);
  console.log(`VITE_BLOCKTRAIN_CONTRACT_ADDRESS=${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
