import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BlockchainService } from './blockchain.service';

const service = new BlockchainService(3);

test('canonical JSON produces the same hash regardless of object key order', () => {
  const base = { index: 0, previousHash: '0', timestamp: '2026-01-01T00:00:00.000Z', batchCode: 'LOT-001', stage: 'GIEO_TRONG' as const, nonce: 7 };
  const first = service.calculateHash({ ...base, data: { b: 2, a: { d: 4, c: 3 } } });
  const second = service.calculateHash({ ...base, data: { a: { c: 3, d: 4 }, b: 2 } });
  assert.equal(first, second);
});

test('mineBlock finds a SHA-256 hash with three leading zeroes', () => {
  const block = service.createBlock(0, 'LOT-001', 'GIEO_TRONG', { product: 'Cà chua' });
  assert.match(block.hash, /^000/);
  assert.equal(block.hash, service.calculateHash(block));
});

test('verifyChain accepts a valid four-stage chain', () => {
  const first = service.createBlock(0, 'LOT-001', 'GIEO_TRONG', { product: 'Cà chua' });
  const second = service.createBlock(1, 'LOT-001', 'THU_HOACH', { kg: 100 }, first.hash);
  const third = service.createBlock(2, 'LOT-001', 'DONG_GOI', { pack: '10kg' }, second.hash);
  const fourth = service.createBlock(3, 'LOT-001', 'PHAN_PHOI', { store: 'Market' }, third.hash);
  assert.deepEqual(service.verifyChain([fourth, first, third, second]), { isValid: true });
});

test('verifyChain reports the index of a tampered block', () => {
  const first = service.createBlock(0, 'LOT-002', 'GIEO_TRONG', { product: 'Xoài' });
  const second = service.createBlock(1, 'LOT-002', 'THU_HOACH', { kg: 100 }, first.hash);
  const tampered = { ...second, data: { kg: 999 } };
  const result = service.verifyChain([first, tampered]);
  assert.equal(result.isValid, false);
  assert.equal(result.invalidBlockIndex, 1);
});

test('verifyChain reports a broken previousHash link', () => {
  const first = service.createBlock(0, 'LOT-003', 'GIEO_TRONG', { product: 'Bưởi' });
  const second = service.createBlock(1, 'LOT-003', 'THU_HOACH', { kg: 100 }, 'wrong-hash');
  const result = service.verifyChain([first, second]);
  assert.equal(result.isValid, false);
  assert.equal(result.invalidBlockIndex, 1);
});
