import { Router } from 'express';
import * as service from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { uploadSingleImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/commonSchemas.js';
import { createServiceSchema, updateServiceSchema } from '../validators/serviceSchemas.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));
router.get('/', service.adminList);
router.post('/', validate(createServiceSchema), service.create);
router.patch('/:id', validate(idParams, 'params'), validate(updateServiceSchema), service.update);
router.delete('/:id', validate(idParams, 'params'), service.remove);
router.post('/:id/image', validate(idParams, 'params'), uploadSingleImage, service.setImage);
router.delete('/:id/image', validate(idParams, 'params'), service.removeImage);
export default router;
