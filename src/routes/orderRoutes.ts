import { Router } from 'express';
import * as orders from '../controllers/orderController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/commonSchemas.js';
import { cancelSchema, orderListQuery, reviewSchema, serialParams, statusSchema } from '../validators/orderSchemas.js';

const router = Router();
router.use(requireAuth);
const id = validate(idParams, 'params');
const staff = requireRole('STAFF_GUDANG', 'ADMIN');

router.get('/me', requireRole('CUSTOMER'), validate(orderListQuery, 'query'), orders.myOrders);
router.get('/serial/:serialNumber', staff, validate(serialParams, 'params'), orders.bySerial);
router.get('/', staff, validate(orderListQuery, 'query'), orders.allOrders);
router.get('/:id', id, orders.getOrder);
router.post('/:id/cancel', id, validate(cancelSchema), orders.cancel);
router.patch('/:id/status', staff, id, validate(statusSchema), orders.updateStatus);
router.patch('/:id/payment-review', requireRole('ADMIN'), id, validate(reviewSchema), orders.resolveReview);
export default router;
