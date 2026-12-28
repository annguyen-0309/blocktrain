import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BlockchainService } from './blockchain.service';

const service = new BlockchainService(3);
const actor = { id: 'farmer-1', username: 'farmer', role: 'FARMER' as const };

test('canonical JSON produces the same hash regardless of object key order', () => {
  const base = { index: 0, previousHash: '0', timestamp: '2026-01-01T00:00:00.000Z', batchCode: 'LOT-001', productName: 'Cà chua', stage: 'GIEO_TRONG' as const, actorId: actor.id, actorUsername: actor.username, actorRole: actor.role, nonce: 7 };
  const first = service.calculateHash({ ...base, data: { b: 2, a: { d: 4, c: 3 } } });
  const second = service.calculateHash({ ...base, data: { a: { c: 3, d: 4 }, b: 2 } });
  assert.equal(first, second);
});

test('mineBlock finds a SHA-256 hash with three leading zeroes', () => {
  const block = service.createBlock(0, 'LOT-001', 'Cà chua', 'GIEO_TRONG', { product: 'Cà chua' }, actor);
  assert.match(block.hash, /^000/);
  assert.equal(block.hash, service.calculateHash(block));
});

test('hash commits to the product and actor metadata', () => {
  const first = service.createBlock(0, 'LOT-004', 'Cà chua', 'GIEO_TRONG', { product: 'Cà chua' }, actor);
  const differentProduct = { ...first, productName: 'Bưởi' };
  const differentActor = { ...first, actorUsername: 'admin', actorRole: 'ADMIN' as const };
  assert.notEqual(service.calculateHash(first), service.calculateHash(differentProduct));
  assert.notEqual(service.calculateHash(first), service.calculateHash(differentActor));
});

test('verifyChain accepts a valid four-stage chain', () => {
  const first = service.createBlock(0, 'LOT-001', 'Cà chua', 'GIEO_TRONG', { product: 'Cà chua' }, actor);
  const second = service.createBlock(1, 'LOT-001', 'Cà chua', 'THU_HOACH', { kg: 100 }, actor, first.hash);
  const third = service.createBlock(2, 'LOT-001', 'Cà chua', 'DONG_GOI', { pack: '10kg' }, actor, second.hash);
  const fourth = service.createBlock(3, 'LOT-001', 'Cà chua', 'PHAN_PHOI', { store: 'Market' }, actor, third.hash);
  assert.deepEqual(service.verifyChain([fourth, first, third, second]), { isValid: true });
});

test('verifyChain reports the index of a tampered block', () => {
  const first = service.createBlock(0, 'LOT-002', 'Xoài', 'GIEO_TRONG', { product: 'Xoài' }, actor);
  const second = service.createBlock(1, 'LOT-002', 'Xoài', 'THU_HOACH', { kg: 100 }, actor, first.hash);
  const tampered = { ...second, data: { kg: 999 } };
  const result = service.verifyChain([first, tampered]);
  assert.equal(result.isValid, false);
  assert.equal(result.invalidBlockIndex, 1);
});

test('verifyChain reports a broken previousHash link', () => {
  const first = service.createBlock(0, 'LOT-003', 'Bưởi', 'GIEO_TRONG', { product: 'Bưởi' }, actor);
  const second = service.createBlock(1, 'LOT-003', 'Bưởi', 'THU_HOACH', { kg: 100 }, actor, 'wrong-hash');
  const result = service.verifyChain([first, second]);
  assert.equal(result.isValid, false);
  assert.equal(result.invalidBlockIndex, 1);
});
