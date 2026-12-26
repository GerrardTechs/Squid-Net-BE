import { Router } from 'express';
import * as arenas from '../controllers/arenaController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';

export const publicArenaRouter = Router();
publicArenaRouter.get('/', arenas.listPublic);

export const adminArenaRouter = Router();
adminArenaRouter.use(requireAuth, requireRole('ADMIN'));
adminArenaRouter.get('/', arenas.adminList);
adminArenaRouter.patch('/:key', arenas.adminUpdate);