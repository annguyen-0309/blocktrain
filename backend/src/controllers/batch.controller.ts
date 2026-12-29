import mongoose from 'mongoose';
import { Response } from 'express';
import { AuthRequest, BlockData, Stage } from '../types';
import { Batch } from '../models/batch.model';
import { Block } from '../models/block.model';
import { User } from '../models/user.model';
import { blockchainService } from '../services/blockchain.service';
import { defaultWorkflow, validateBatchInput, validateStageData, validateTamperData } from '../utils/validation';
import { recordAudit } from '../services/audit-log.service';
import { blockchainAnchorService } from '../services/blockchain-anchor.service';
import { env } from '../config/env';

function actorFromRequest(req: AuthRequest) {
  return { id: req.user!.id, username: req.user!.username, role: req.user!.role };
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: number }).code === 11000;
}

function effectiveWorkflow(workflow: string[] | undefined): string[] {
  return workflow?.length ? workflow : defaultWorkflow;
}

function canUpdateStage(role: string, stage: string): boolean {
  if (role === 'ADMIN') return true;
  const normalized = stage.trim().toUpperCase();
  if (role === 'FARMER') return ['THU_HOACH', 'HARVEST'].includes(normalized);
  if (role === 'LOGISTICS') return ['DONG_GOI', 'PACKING', 'PHAN_PHOI', 'DISTRIBUTION'].includes(normalized);
  return false;
}

export async function listBatches(req: AuthRequest, res: Response): Promise<void> {
  const filter = req.user?.role === 'FARMER'
    ? { farmerId: req.user.id }
    : req.user?.role === 'LOGISTICS'
      ? { logisticsId: req.user.id }
      : {};
  const batches = await Batch.find(filter).sort({ createdAt: -1 }).lean();
  const result = await Promise.all(batches.map(async (batch) => { const blocks = await Block.find({ batchCode: batch.batchCode }).sort({ index: 1 }).lean(); return { ...batch, blocks: blocks.map((block) => ({ ...block, recalculatedHash: blockchainService.calculateHash(block), signatureValid: blockchainService.verifyBlockSignature(block) })) }; }));
  res.json(result);
}

export async function listPublicBatches(_req: AuthRequest, res: Response): Promise<void> {
  const batches = await Batch.find({}, { batchCode: 1, productName: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .lean();
  res.json(batches);
}

export async function createBatch(req: AuthRequest, res: Response): Promise<void> {
  const { batchCode, productName, data, logisticsUsername, workflow, farmerWallet, logisticsWallet } = req.body as { batchCode?: string; productName?: string; data?: BlockData; logisticsUsername?: string; workflow?: string[]; farmerWallet?: string; logisticsWallet?: string };
  const validation = validateBatchInput(batchCode, productName, data, workflow);
  if (!validation.valid) { res.status(400).json({ message: validation.message }); return; }
  if (logisticsUsername !== undefined && typeof logisticsUsername !== 'string') {
    res.status(400).json({ message: 'logisticsUsername phải là chuỗi.' });
    return;
  }
  const code = batchCode!.trim().toUpperCase();
  const session = await mongoose.startSession();
  try {
    let batch;
    let savedBlock;
    await session.withTransaction(async () => {
      if (await Batch.exists({ batchCode: code }).session(session)) throw Object.assign(new Error('Batch already exists'), { code: 11000 });
      let logisticsId: string | undefined;
      if (logisticsUsername?.trim()) {
        const logistics = await User.findOne({ username: logisticsUsername.trim().toLowerCase(), role: 'LOGISTICS' }).session(session).lean();
        if (!logistics) throw Object.assign(new Error('Logistics account not found'), { status: 400 });
        logisticsId = logistics._id.toString();
      }
      const actor = actorFromRequest(req);
      const name = productName!.trim();
      const selectedWorkflow = effectiveWorkflow(workflow).map((stage) => stage.trim());
      const block = blockchainService.createBlock(0, code, name, selectedWorkflow[0], data!, actor);
      batch = new Batch({ batchCode: code, productName: name, farmerId: req.user!.id, logisticsId, workflow: selectedWorkflow });
      await batch.save({ session });
      [savedBlock] = await Block.create([block], { session });
      await recordAudit({ action: 'CREATE_BATCH', actor, batchCode: code, blockId: savedBlock._id.toString(), details: { productName: name, stage: block.stage } }, session);
    });
    let responseBatch: unknown = batch;
    if (blockchainAnchorService.isConfigured()) {
      const farmerAddress = farmerWallet || env.blocktrainFarmerAddress;
      const logisticsAddress = logisticsWallet || env.blocktrainLogisticsAddress;
      if (!farmerAddress || !logisticsAddress) {
        await Batch.updateOne({ batchCode: code }, { $set: { onChain: { status: 'FAILED', error: 'Thiếu địa chỉ ví farmer/logistics để anchor.' } } });
        res.status(502).json({ message: 'Thiếu địa chỉ ví farmer/logistics để ghi batch lên blockchain.' });
        return;
      }
      try {
        const anchored = await blockchainAnchorService.createBatch({ code, productName: productName!.trim(), farmerAddress, logisticsAddress, workflow: effectiveWorkflow(workflow).map((stage) => stage.trim()), data: data! });
        responseBatch = await Batch.findOneAndUpdate({ batchCode: code }, { $set: { onChain: { ...anchored, anchoredAt: new Date() } } }, { new: true }).lean();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Không thể ghi batch lên blockchain.';
        await Batch.updateOne({ batchCode: code }, { $set: { onChain: { status: 'FAILED', error: message } } });
        res.status(502).json({ message: `Đã lưu MongoDB nhưng anchor blockchain thất bại: ${message}` });
        return;
      }
    }
    res.status(201).json({ batch: responseBatch, block: savedBlock });
  } catch (error) {
    if (isDuplicateKeyError(error)) { res.status(409).json({ message: 'Mã lô đã tồn tại.' }); return; }
    if (typeof error === 'object' && error !== null && 'status' in error && (error as { status?: number }).status === 400) {
      res.status(400).json({ message: 'Không tìm thấy tài khoản logistics được phân công.' });
      return;
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function addBlock(req: AuthRequest, res: Response): Promise<void> {
  const code = String(req.params.batchCode).toUpperCase();
  const preflightBatch = await Batch.findOne({ batchCode: code });
  if (!preflightBatch) { res.status(404).json({ message: 'Không tìm thấy lô hàng.' }); return; }
  if (req.user!.role === 'FARMER' && preflightBatch.farmerId !== req.user!.id) {
    res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác với lô hàng này.' });
    return;
  }
  if (req.user!.role === 'LOGISTICS' && preflightBatch.logisticsId !== req.user!.id) {
    res.status(403).json({ message: 'Lô hàng chưa được phân công cho tài khoản logistics này.' });
    return;
  }
  const { stage, data } = req.body as { stage?: Stage; data?: BlockData };
  if (!stage || typeof stage !== 'string' || stage.trim().length > 80) { res.status(400).json({ message: 'Cần tên chặng hợp lệ.' }); return; }
  const validation = validateStageData(stage, data);
  if (!validation.valid) { res.status(400).json({ message: validation.message }); return; }
  const session = await mongoose.startSession();
  try {
    let batch;
    let savedBlock;
    await session.withTransaction(async () => {
      const batchRecord = await Batch.findOne({ batchCode: code }).session(session);
      if (!batchRecord) throw Object.assign(new Error('Không tìm thấy lô hàng.'), { status: 404 });
      if (req.user!.role === 'FARMER' && batchRecord.farmerId !== req.user!.id) throw Object.assign(new Error('Bạn không có quyền thực hiện thao tác với lô hàng này.'), { status: 403 });
      if (req.user!.role === 'LOGISTICS' && batchRecord.logisticsId !== req.user!.id) throw Object.assign(new Error('Lô hàng chưa được phân công cho tài khoản logistics này.'), { status: 403 });
      const blocks = await Block.find({ batchCode: code }).sort({ index: 1 }).session(session).lean();
      const expectedIndex = blocks.length;
      const workflow = effectiveWorkflow(batchRecord.workflow);
      if (expectedIndex >= workflow.length) throw Object.assign(new Error('Batch complete'), { status: 409, message: 'Lô hàng đã hoàn tất các chặng.' });
      if (workflow[expectedIndex] !== stage) throw Object.assign(new Error('Wrong stage'), { status: 400, message: `Chặng tiếp theo phải là ${workflow[expectedIndex]}.` });
      const role = req.user!.role;
      if (!canUpdateStage(role, stage)) throw Object.assign(new Error('Vai trò hiện tại không được cập nhật chặng này.'), { status: 403 });
      const block = blockchainService.createBlock(expectedIndex, code, batchRecord.productName, stage, data!, actorFromRequest(req), blocks[blocks.length - 1].hash);
      batch = batchRecord;
      [savedBlock] = await Block.create([block], { session });
      await recordAudit({ action: 'ADD_BLOCK', actor: actorFromRequest(req), batchCode: code, blockId: savedBlock._id.toString(), details: { stage: block.stage, index: block.index } }, session);
    });
    res.status(201).json({ batch, block: savedBlock });
  } catch (error) {
    if (isDuplicateKeyError(error)) { res.status(409).json({ message: 'Chặng này vừa được thêm bởi tài khoản khác.' }); return; }
    if (typeof error === 'object' && error !== null && 'status' in error) {
      const status = (error as { status?: number }).status || 500;
      const message = 'message' in error && typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : status === 403 ? 'Bạn không có quyền thực hiện thao tác này.' : status === 404 ? 'Không tìm thấy lô hàng.' : status === 409 ? 'Lô hàng đã hoàn tất các chặng.' : 'Lỗi máy chủ.';
      res.status(status).json({ message });
      return;
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function traceBatch(req: AuthRequest, res: Response): Promise<void> {
  const code = String(req.params.batchCode).toUpperCase();
  const batch = await Batch.findOne({ batchCode: code }, {
    _id: 0,
    batchCode: 1,
    productName: 1,
    category: 1,
    owner: 1,
    standard: 1,
    workflow: 1,
    createdAt: 1,
  }).lean();
  if (!batch) { res.status(404).json({ message: 'Không tìm thấy lô hàng.' }); return; }
  const blocks = await Block.find({ batchCode: code }).sort({ index: 1 }).lean();
  const verification = blockchainService.verifyChain(blocks);
  res.json({
    batch,
    blocks: blocks.map((block) => ({
      index: block.index,
      timestamp: block.timestamp,
      batchCode: block.batchCode,
      productName: block.productName,
      stage: block.stage,
      data: block.data,
      previousHash: block.previousHash,
      nonce: block.nonce,
      hash: block.hash,
      merkleRoot: block.merkleRoot || blockchainService.getMerkleProof(block.data).root,
      signature: block.signature,
      signerPublicKey: block.signerPublicKey,
      signatureValid: blockchainService.verifyBlockSignature(block),
      merkleProof: blockchainService.getMerkleProof(block.data).proof,
      actorUsername: block.actorUsername,
      actorRole: block.actorRole,
      recalculatedHash: blockchainService.calculateHash(block),
    })),
    verification,
  });
}

export async function getMerkleProof(req: AuthRequest, res: Response): Promise<void> {
  const code = String(req.params.batchCode).toUpperCase();
  const index = Number(req.params.index);
  if (!Number.isInteger(index)) { res.status(400).json({ message: 'Block index không hợp lệ.' }); return; }
  const block = await Block.findOne({ batchCode: code, index }).lean();
  if (!block) { res.status(404).json({ message: 'Không tìm thấy block.' }); return; }
  const proof = blockchainService.getMerkleProof(block.data);
  const root = block.merkleRoot || proof.root;
  res.json({ batchCode: code, blockIndex: index, transaction: block.data, merkleRoot: root, proof: proof.proof, verified: proof.verified && root === proof.root });
}

export async function tamperBlock(req: AuthRequest, res: Response): Promise<void> {
  const { data } = req.body as { data?: BlockData };
  const validation = validateTamperData(data);
  if (!validation.valid) { res.status(400).json({ message: validation.message }); return; }
  const existing = await Block.findById(req.params.blockId).lean();
  if (!existing) { res.status(404).json({ message: 'Không tìm thấy block.' }); return; }
  const block = await Block.findByIdAndUpdate(req.params.blockId, { data, originalHash: existing.originalHash || existing.hash, originalData: existing.originalData || existing.data, tamperedAt: new Date() }, { new: true }).lean();
  if (!block) { res.status(404).json({ message: 'Không tìm thấy block.' }); return; }
  await recordAudit({ action: 'TAMPER_BLOCK', actor: actorFromRequest(req), batchCode: block.batchCode, blockId: block._id.toString(), details: { originalHash: existing.originalHash || existing.hash } });
  res.json({ message: 'Đã sửa dữ liệu mà không tính lại hash.', block });
}

export async function restoreBlock(req: AuthRequest, res: Response): Promise<void> {
  const block = await Block.findById(req.params.blockId).lean();
  if (!block?.originalData) { res.status(400).json({ message: 'Block này chưa có dữ liệu gốc để khôi phục.' }); return; }
  const restored = await Block.findByIdAndUpdate(req.params.blockId, { data: block.originalData, $unset: { originalHash: 1, originalData: 1, tamperedAt: 1 } }, { new: true }).lean();
  if (restored) await recordAudit({ action: 'RESTORE_BLOCK', actor: actorFromRequest(req), batchCode: restored.batchCode, blockId: restored._id.toString(), details: { restored: true } });
  res.json({ message: 'Đã khôi phục dữ liệu gốc.', block: restored });
}
