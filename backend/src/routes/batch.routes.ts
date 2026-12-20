import { Router } from 'express';
import { addBlock, createBatch, listBatches } from '../controllers/batch.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
const router = Router();
router.get('/', authenticate, listBatches);
router.post('/', authenticate, authorize('ADMIN', 'FARMER'), createBatch);
router.post('/:batchCode/blocks', authenticate, authorize('ADMIN', 'FARMER', 'LOGISTICS'), addBlock);
export { router as batchRouter };
