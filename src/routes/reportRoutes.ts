import { Router } from 'express';
import { getSummary } from '../controllers/reportController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { reportQuery } from '../validators/reportSchemas.js';

const router = Router();
router.get('/summary', requireAuth, requireRole('ADMIN'), validate(reportQuery, 'query'), getSummary);
export default router;
