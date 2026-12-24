import { Router } from 'express';
import * as products from '../controllers/productController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { uploadProductImages } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/commonSchemas.js';
import { adminListQuery, createProductSchema, removeImageSchema, updateProductSchema } from '../validators/productSchemas.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));
const id = validate(idParams, 'params');

router.get('/', validate(adminListQuery, 'query'), products.adminList);
router.post('/', validate(createProductSchema), products.create);
router.get('/:id', id, products.adminGet);
router.patch('/:id', id, validate(updateProductSchema), products.update);
router.delete('/:id', id, products.remove);
router.post('/:id/images', id, uploadProductImages, products.addImages);
router.delete('/:id/images', id, validate(removeImageSchema), products.removeImage);
export default router;
