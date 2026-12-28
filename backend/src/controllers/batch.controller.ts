import { Response } from 'express';
import { AuthRequest, BlockData, Stage } from '../types';
import { Batch } from '../models/batch.model';
import { Block } from '../models/block.model';
import { User } from '../models/user.model';
import { blockchainService } from '../services/blockchain.service';
import { validateBatchInput, validateStageData, validateTamperData } from '../utils/validation';

const stages: Stage[] = ['GIEO_TRONG', 'THU_HOACH', 'DONG_GOI', 'PHAN_PHOI'];

export async function listBatches(req: AuthRequest, res: Response): Promise<void> {
  const filter = req.user?.role === 'FARMER'
    ? { farmerId: req.user.id }
    : req.user?.role === 'LOGISTICS'
      ? { logisticsId: req.user.id }
      : {};
  const batches = await Batch.find(filter).sort({ createdAt: -1 }).lean();
  const result = await Promise.all(batches.map(async (batch) => { const blocks = await Block.find({ batchCode: batch.batchCode }).sort({ index: 1 }).lean(); return { ...batch, blocks: blocks.map((block) => ({ ...block, recalculatedHash: blockchainService.calculateHash(block) })) }; }));
  res.json(result);
}

export async function listPublicBatches(_req: AuthRequest, res: Response): Promise<void> {
  const batches = await Batch.find({}, { batchCode: 1, productName: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .lean();
  res.json(batches);
}

export async function createBatch(req: AuthRequest, res: Response): Promise<void> {
  const { batchCode, productName, data, logisticsUsername } = req.body as { batchCode?: string; productName?: string; data?: BlockData; logisticsUsername?: string };
  const validation = validateBatchInput(batchCode, productName, data);
  if (!validation.valid) { res.status(400).json({ message: validation.message }); return; }
  const code = batchCode!.trim().toUpperCase();
  if (await Batch.exists({ batchCode: code })) { res.status(409).json({ message: 'Mã lô đã tồn tại.' }); return; }
  let logisticsId: string | undefined;
  if (logisticsUsername?.trim()) {
    const logistics = await User.findOne({ username: logisticsUsername.trim().toLowerCase(), role: 'LOGISTICS' }).lean();
    if (!logistics) { res.status(400).json({ message: 'Không tìm thấy tài khoản logistics được phân công.' }); return; }
    logisticsId = logistics._id.toString();
  }
  const block = blockchainService.createBlock(0, code, 'GIEO_TRONG', data!);
  const batch = await Batch.create({ batchCode: code, productName: productName!.trim(), farmerId: req.user!.id, logisticsId });
  const savedBlock = await Block.create(block);
  res.status(201).json({ batch, block: savedBlock });
}

export async function addBlock(req: AuthRequest, res: Response): Promise<void> {
  const code = String(req.params.batchCode).toUpperCase();
  const batchRecord = await Batch.findOne({ batchCode: code });
  if (!batchRecord) { res.status(404).json({ message: 'Batch not found.' }); return; }
  if (req.user!.role === 'FARMER' && batchRecord.farmerId !== req.user!.id) {
    res.status(403).json({ message: 'You do not have access to this batch.' });
    return;
  }
  if (req.user!.role === 'LOGISTICS' && batchRecord.logisticsId !== req.user!.id) {
    res.status(403).json({ message: 'Lô hàng chưa được phân công cho tài khoản logistics này.' });
    return;
  }
  const { stage, data } = req.body as { stage?: Stage; data?: BlockData };
  if (!stage || !stages.includes(stage)) { res.status(400).json({ message: 'Cần stage hợp lệ.' }); return; }
  const validation = validateStageData(stage, data);
  if (!validation.valid) { res.status(400).json({ message: validation.message }); return; }
  const batch = batchRecord;
  const blocks = await Block.find({ batchCode: code }).sort({ index: 1 }).lean();
  const expectedIndex = blocks.length;
  if (expectedIndex > 3) { res.status(409).json({ message: 'Lô hàng đã đủ 4 chặng.' }); return; }
  if (stages[expectedIndex] !== stage) { res.status(400).json({ message: `Chặng tiếp theo phải là ${stages[expectedIndex]}.` }); return; }
  const role = req.user!.role;
  const allowed = role === 'ADMIN' || (role === 'FARMER' && stage === 'THU_HOACH') || (role === 'LOGISTICS' && (stage === 'DONG_GOI' || stage === 'PHAN_PHOI'));
  if (!allowed) { res.status(403).json({ message: 'Vai trò hiện tại không được cập nhật chặng này.' }); return; }
  const block = blockchainService.createBlock(expectedIndex, code, stage, data!, blocks[blocks.length - 1].hash);
  const savedBlock = await Block.create(block);
  res.status(201).json({ batch, block: savedBlock });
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
      stage: block.stage,
      data: block.data,
      recalculatedHash: blockchainService.calculateHash(block),
    })),
    verification,
  });
}

export async function tamperBlock(req: AuthRequest, res: Response): Promise<void> {
  const { data } = req.body as { data?: BlockData };
  const validation = validateTamperData(data);
  if (!validation.valid) { res.status(400).json({ message: validation.message }); return; }
  const existing = await Block.findById(req.params.blockId).lean();
  if (!existing) { res.status(404).json({ message: 'Không tìm thấy block.' }); return; }
  const block = await Block.findByIdAndUpdate(req.params.blockId, { data, originalHash: existing.originalHash || existing.hash, originalData: existing.originalData || existing.data, tamperedAt: new Date() }, { new: true }).lean();
  if (!block) { res.status(404).json({ message: 'Không tìm thấy block.' }); return; }
  res.json({ message: 'Đã sửa dữ liệu mà không tính lại hash.', block });
}

export async function restoreBlock(req: AuthRequest, res: Response): Promise<void> {
  const block = await Block.findById(req.params.blockId).lean();
  if (!block?.originalData) { res.status(400).json({ message: 'Block này chưa có dữ liệu gốc để khôi phục.' }); return; }
  const restored = await Block.findByIdAndUpdate(req.params.blockId, { data: block.originalData, $unset: { originalHash: 1, originalData: 1, tamperedAt: 1 } }, { new: true }).lean();
  res.json({ message: 'Đã khôi phục dữ liệu gốc.', block: restored });
}
