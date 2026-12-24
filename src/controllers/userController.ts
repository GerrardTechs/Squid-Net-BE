import type { Request, Response } from 'express';
import * as userService from '../services/userService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import type { ListUsersQuery } from '../validators/userSchemas.js';

const actor = (req: Request) => ({ id: req.user!.id, ipAddress: req.ip });

export async function list(_req: Request, res: Response) {
  const { users, meta } = await userService.listUsers(res.locals.query as ListUsersQuery);
  sendSuccess(res, users, { meta });
}

export async function create(req: Request, res: Response) {
  sendSuccess(res, await userService.createUser(req.body, actor(req)), { status: 201, message: 'User dibuat.' });
}

export async function changeRole(req: Request<{ id: string }>, res: Response) {
  sendSuccess(res, await userService.changeRole(req.params.id, req.body.role, actor(req)), {
    message: 'Role diperbarui.',
  });
}

export async function changeStatus(req: Request<{ id: string }>, res: Response) {
  sendSuccess(res, await userService.changeStatus(req.params.id, req.body.isActive, actor(req)), {
    message: 'Status diperbarui.',
  });
}
