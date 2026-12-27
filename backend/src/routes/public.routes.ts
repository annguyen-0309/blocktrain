import { Router } from 'express';
import { listPublicBatches, traceBatch } from '../controllers/batch.controller';
const router = Router();
router.get('/trace/:batchCode', traceBatch);
router.get('/batches', listPublicBatches);
export default router;
