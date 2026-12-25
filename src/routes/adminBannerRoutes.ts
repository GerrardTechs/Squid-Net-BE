import { Router } from 'express';
import * as banners from '../controllers/bannerController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { uploadSingleImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createBannerSchema, updateBannerSchema } from '../validators/bannerSchemas.js';
import { idParams } from '../validators/commonSchemas.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));
const id = validate(idParams, 'params');

router.get('/', banners.adminList);
router.post('/', validate(createBannerSchema), banners.create);
router.patch('/:id', id, validate(updateBannerSchema), banners.update);
router.post('/:id/image', id, uploadSingleImage, banners.setImage);
router.delete('/:id', id, banners.remove);
export default router;
