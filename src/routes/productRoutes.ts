import { Router } from 'express';
import * as products from '../controllers/productController.js';
import { validate } from '../middleware/validate.js';
import { listQuery, slugParams } from '../validators/productSchemas.js';

const router = Router();
router.get('/', validate(listQuery, 'query'), products.getProducts);
router.get('/:slug', validate(slugParams, 'params'), products.getProductBySlug);
export default router;
