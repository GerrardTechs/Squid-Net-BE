import { Router } from 'express';
import { midtrans } from '../controllers/webhookController.js';
import { validate } from '../middleware/validate.js';
import { webhookSchema } from '../validators/orderSchemas.js';

const router = Router();
router.post('/midtrans', validate(webhookSchema), midtrans);
export default router;
