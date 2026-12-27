import { Router } from 'express';
import * as users from '../controllers/userController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/commonSchemas.js';
import { changeRoleSchema, changeStatusSchema, createUserSchema, listUsersQuery } from '../validators/userSchemas.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));
router.get('/', validate(listUsersQuery, 'query'), users.list);
router.post('/', validate(createUserSchema), users.create);
router.patch('/:id/role', validate(idParams, 'params'), validate(changeRoleSchema), users.changeRole);
router.patch('/:id/status', validate(idParams, 'params'), validate(changeStatusSchema), users.changeStatus);
router.delete('/:id', validate(idParams, 'params'), users.deleteUser);
export default router;
