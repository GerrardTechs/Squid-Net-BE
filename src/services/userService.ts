import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, pageMeta, paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import { hashPassword, toPublicUser } from './authService.js';
import type { Role } from '../constants/roles.js';
import type { CreateUserInput, ListUsersQuery } from '../validators/userSchemas.js';

export interface Actor {
  id: string;
  ipAddress?: string | undefined;
}

export async function listUsers({ page, limit, role, search }: ListUsersQuery) {
  const filter: Record<string, unknown> = {};
  if (role) filter.role = role;
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const { skip } = paginate(page, limit);
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { users: users.map(toPublicUser), meta: pageMeta(page, limit, total) };
}

export async function getUser(id: string) {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'User tidak ditemukan.', 'USER_NOT_FOUND');
  return toPublicUser(user);
}

export async function createUser(input: CreateUserInput, actor: Actor) {
  const passwordHash = await hashPassword(input.password);
  const { password: _password, ...data } = input;
  return withTransaction(async (session) => {
    const [user] = await User.create([{ ...data, passwordHash }], { session });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'USER_CREATE',
        targetCollection: 'users',
        targetId: user!.id,
        after: { email: user!.email, role: user!.role },
        ipAddress: actor.ipAddress,
      },
      session,
    );
    return toPublicUser(user!);
  });
}

/** Ubah role/status, cabut semua sesi, dan catat audit dalam satu transaksi. */
async function changeAccess(id: string, change: { role: Role } | { isActive: boolean }, actor: Actor) {
  if (id === actor.id) {
    throw new AppError(400, 'Tidak bisa mengubah role/status akun sendiri.', 'SELF_MODIFICATION');
  }
  return withTransaction(async (session) => {
    const user = await User.findById(id).session(session);
    if (!user) throw new AppError(404, 'User tidak ditemukan.', 'USER_NOT_FOUND');

    const before = { role: user.role, isActive: user.isActive };
    user.set(change);
    if (!user.isModified()) return toPublicUser(user);

    await user.save({ session });
    await User.updateOne({ _id: id }, { $set: { sessions: [] } }, { session });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'role' in change ? 'ROLE_CHANGE' : 'USER_STATUS_CHANGE',
        targetCollection: 'users',
        targetId: id,
        before,
        after: { role: user.role, isActive: user.isActive },
        ipAddress: actor.ipAddress,
      },
      session,
    );
    return toPublicUser(user);
  });
}

export const changeRole = (id: string, role: Role, actor: Actor) => changeAccess(id, { role }, actor);
export const changeStatus = (id: string, isActive: boolean, actor: Actor) => changeAccess(id, { isActive }, actor);
