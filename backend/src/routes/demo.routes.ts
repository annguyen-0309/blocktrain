import { Router } from 'express';
import { restoreBlock, tamperBlock } from '../controllers/batch.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.patch('/tamper/:blockId', authenticate, authorize('ADMIN'), tamperBlock);
router.patch('/restore/:blockId', authenticate, authorize('ADMIN'), restoreBlock);
export default router;
