import { Router } from 'express';
import { publicList } from '../controllers/bannerController.js';

const router = Router();
router.get('/', publicList);
export default router;
