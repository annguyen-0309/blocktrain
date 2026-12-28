import { Router } from 'express';
import { listPublicBatches, traceBatch } from '../controllers/batch.controller';
import { asyncHandler } from '../middleware/async-handler';
const router = Router();
router.get('/trace/:batchCode', asyncHandler(traceBatch));
router.get('/batches', asyncHandler(listPublicBatches));
export default router;
