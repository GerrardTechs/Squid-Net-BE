import { Router } from 'express';
import { getAuditLogs } from '../controllers/reportController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { auditQuery } from '../validators/reportSchemas.js';

const router = Router();
router.get('/', requireAuth, requireRole('ADMIN'), validate(auditQuery, 'query'), getAuditLogs);
export default router;
