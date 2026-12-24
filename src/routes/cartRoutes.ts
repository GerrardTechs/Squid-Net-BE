import { Router } from 'express';
import * as cart from '../controllers/cartController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { addItemSchema, cartParams, setItemSchema } from '../validators/orderSchemas.js';

const router = Router();
router.use(requireAuth, requireRole('CUSTOMER'));
router.get('/', cart.getCart);
router.delete('/', cart.clearCart);
router.post('/items', validate(addItemSchema), cart.addToCart);
router.patch('/items/:productId', validate(cartParams, 'params'), validate(setItemSchema), cart.updateCartItem);
router.delete('/items/:productId', validate(cartParams, 'params'), cart.removeFromCart);
export default router;
