const { expect } = require('chai');

describe('BlockTrainTraceability', function () {
  async function deploy() {
    const [owner, farmer, logistics, receiver] = await ethers.getSigners();
    const factory = await ethers.getContractFactory('BlockTrainTraceability');
    const contract = await factory.deploy();
    await contract.waitForDeployment();
    await contract.setRole(ethers.id('FARMER'), farmer.address, true);
    await contract.setRole(ethers.id('LOGISTICS'), logistics.address, true);
    return { contract, owner, farmer, logistics, receiver };
  }

  async function create(contract, owner, farmer, logistics) {
    await contract.connect(owner).createBatch(
      'LOT-REAL-001', 'Arabica Cau Dat', farmer.address, logistics.address,
      ['GROWING', 'QUALITY_CHECK', 'PACKING', 'DISTRIBUTION'], [0, 1, 2, 2],
      ethers.keccak256(ethers.toUtf8Bytes('growing')), 'ipfs://growing', 0,
    );
  }

  it('creates a batch and records the first stage on chain', async function () {
    const { contract, owner, farmer, logistics } = await deploy();
    await create(contract, owner, farmer, logistics);
    const batch = await contract.getBatch(1);
    expect(batch.code).to.equal('LOT-REAL-001');
    expect(await contract.getStageCount(1)).to.equal(1);
  });

  it('enforces role and stage order', async function () {
    const { contract, owner, farmer, logistics, receiver } = await deploy();
    await create(contract, owner, farmer, logistics);
    await expect(contract.connect(receiver).addStage(1, 'QUALITY_CHECK', ethers.ZeroHash, '')).to.be.revertedWith('role cannot add stage');
    await contract.connect(farmer).addStage(1, 'QUALITY_CHECK', ethers.keccak256(ethers.toUtf8Bytes('quality')), 'ipfs://quality');
    await expect(contract.connect(farmer).addStage(1, 'DISTRIBUTION', ethers.ZeroHash, '')).to.be.revertedWith('wrong next stage');
  });

  it('supports handover, acceptance, and recall', async function () {
    const { contract, owner, farmer, logistics } = await deploy();
    await create(contract, owner, farmer, logistics);
    await contract.connect(farmer).offerHandover(1, logistics.address);
    await contract.connect(logistics).acceptHandover(1);
    expect((await contract.handovers(1)).accepted).to.equal(true);
    await contract.connect(farmer).proposeRecall(1, 'quality issue');
    expect((await contract.recallProposals(1)).pending).to.equal(true);
    await contract.connect(owner).resolveRecall(1, true);
    expect((await contract.getBatch(1)).recalled).to.equal(true);
  });
});
