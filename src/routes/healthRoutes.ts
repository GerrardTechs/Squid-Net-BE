import { Router } from 'express';
import { pingDB } from '../config/db.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.get('/', async (_req, res) => {
  if (!(await pingDB())) return sendError(res, 503, 'Database tidak terjangkau.', 'DB_UNAVAILABLE');
  return sendSuccess(res, { database: 'up', uptime: Math.round(process.uptime()) });
});
export default router;
