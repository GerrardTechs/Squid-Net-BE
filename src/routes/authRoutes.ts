import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { originCheck } from '../middleware/originCheck.js';
import { loginLimiter, refreshLimiter, registerLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/authSchemas.js';

const router = Router();
router.post('/register', registerLimiter, originCheck, validate(registerSchema), auth.register);
router.post('/login', loginLimiter, originCheck, validate(loginSchema), auth.login);
router.post('/refresh', refreshLimiter, originCheck, auth.refresh);
router.post('/logout', originCheck, auth.logout);
router.get('/me', requireAuth, auth.me);
export default router;
