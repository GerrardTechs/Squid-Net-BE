import { Router } from 'express';
import { processCheckout } from '../controllers/checkoutController.js';
import { checkoutLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { checkoutSchema } from '../validators/orderSchemas.js';

const router = Router();
router.post('/', requireAuth, requireRole('CUSTOMER'), checkoutLimiter, validate(checkoutSchema), processCheckout);
export default router;
