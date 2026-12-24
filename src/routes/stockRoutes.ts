import { Router } from 'express';
import * as stock from '../controllers/stockController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { adjustmentSchema, movementQuery, productIdParams, restockSchema, rmaSchema, stockListQuery } from '../validators/stockSchemas.js';

const router = Router();
router.use(requireAuth, requireRole('STAFF_GUDANG', 'ADMIN'));
router.get('/products', validate(stockListQuery, 'query'), stock.list);
router.get('/low', validate(stockListQuery, 'query'), stock.low);
router.post('/restock', validate(restockSchema), stock.restock);
router.post('/adjustment', validate(adjustmentSchema), stock.adjust);
router.post('/rma-return', validate(rmaSchema), stock.rmaReturn);
router.get('/:productId/movements', validate(productIdParams, 'params'), validate(movementQuery, 'query'), stock.movements);
export default router;
