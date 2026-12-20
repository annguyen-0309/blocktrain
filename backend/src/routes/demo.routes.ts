import { Router } from 'express';
import { tamperBlock } from '../controllers/batch.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();
router.patch('/tamper/:blockId', authenticate, authorize('ADMIN'), tamperBlock);
export default router;
