import { Router } from 'express';
import { addBlock, createBatch, listBatches } from '../controllers/batch.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/async-handler';
const router = Router();
router.get('/', authenticate, asyncHandler(listBatches));
router.post('/', authenticate, authorize('ADMIN'), asyncHandler(createBatch));
router.post('/:batchCode/blocks', authenticate, authorize('ADMIN', 'FARMER', 'LOGISTICS'), asyncHandler(addBlock));
export { router as batchRouter };
