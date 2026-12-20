import { Router } from 'express';
import { traceBatch } from '../controllers/batch.controller';
const router = Router();
router.get('/trace/:batchCode', traceBatch);
export default router;
