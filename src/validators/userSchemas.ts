import { z } from 'zod';
import { ROLES } from '../constants/roles.js';
import { email, name, password, phoneNumber } from './authSchemas.js';
import { paginationQuery } from './commonSchemas.js';

export const createUserSchema = z
  .object({ name, email, password, phoneNumber: phoneNumber.optional(), role: z.enum(ROLES) })
  .strict();
export const changeRoleSchema = z.object({ role: z.enum(ROLES) }).strict();
export const changeStatusSchema = z.object({ isActive: z.boolean() }).strict();
export const listUsersQuery = paginationQuery.extend({
  role: z.enum(ROLES).optional(),
  search: z.string().trim().max(100).optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuery>;
