import { Router } from 'express';
import { cronSecret } from '../middleware/cronSecret.js';
import { expireOrders } from '../services/expiryService.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.post('/cron/expire-orders', cronSecret, async (_req, res) => sendSuccess(res, await expireOrders()));
export default router;
