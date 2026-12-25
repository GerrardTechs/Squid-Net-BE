import { Router } from 'express';
import * as service from '../controllers/serviceController.js';
import { validate } from '../middleware/validate.js';
import { slugParams } from '../validators/productSchemas.js';

const router = Router();
router.get('/', service.publicList);
router.get('/:slug', validate(slugParams, 'params'), service.publicGet);
export default router;
