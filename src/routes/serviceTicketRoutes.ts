import { Router } from 'express';
import * as service from '../controllers/serviceController.js';
import { checkoutLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/commonSchemas.js';
import { serialParams } from '../validators/orderSchemas.js';
import {
  approveSchema, createTicketSchema, noteSchema, quoteSchema, ticketListQuery, ticketStatusSchema,
} from '../validators/serviceSchemas.js';

const router = Router();
router.use(requireAuth);
const id = validate(idParams, 'params');
const customer = requireRole('CUSTOMER');
const tech = requireRole('TEKNISI', 'ADMIN');

router.post('/', customer, validate(createTicketSchema), service.book);
router.get('/me', customer, validate(ticketListQuery, 'query'), service.mine);
router.get('/serial/:serialNumber', tech, validate(serialParams, 'params'), service.bySerial);
router.get('/', tech, validate(ticketListQuery, 'query'), service.all);
router.get('/:id', id, service.detail);
router.patch('/:id/status', tech, id, validate(ticketStatusSchema), service.status);
router.put('/:id/quote', tech, id, validate(quoteSchema), service.quote);
router.post('/:id/approve', customer, id, validate(approveSchema), service.approve);
router.post('/:id/reject', customer, id, validate(noteSchema), service.reject);
router.post('/:id/cancel', requireRole('CUSTOMER', 'ADMIN'), id, validate(noteSchema), service.cancel);
router.post('/:id/pay', customer, id, checkoutLimiter, service.pay);
router.patch('/:id/payment-review', requireRole('ADMIN'), id, validate(noteSchema), service.paymentReview);
export default router;
