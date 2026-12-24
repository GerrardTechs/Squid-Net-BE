import type { CookieOptions, Request, Response } from 'express';
import { env, isProduction } from '../config/env.js';
import * as authService from '../services/authService.js';
import { refreshTtlMs } from '../services/tokenService.js';
import { getUser } from '../services/userService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';

const COOKIE = 'sqn_refresh';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction || env.COOKIE_SAMESITE === 'none',
  sameSite: env.COOKIE_SAMESITE,
  path: '/api/auth',
  ...(env.COOKIE_DOMAIN && { domain: env.COOKIE_DOMAIN }),
};

type AuthResult = Awaited<ReturnType<typeof authService.login>>;

function sendSession(res: Response, result: AuthResult, message: string, status = 200): void {
  const { refreshToken, ...data } = result;
  res.cookie(COOKIE, refreshToken, { ...cookieOptions, maxAge: refreshTtlMs });
  sendSuccess(res, data, { status, message });
}

export async function register(req: Request, res: Response) {
  sendSession(res, await authService.register(req.body, req.get('user-agent')), 'Registrasi berhasil.', 201);
}

export async function login(req: Request, res: Response) {
  sendSession(res, await authService.login(req.body, req.get('user-agent')), 'Login berhasil.');
}

export async function refresh(req: Request, res: Response) {
  const token: string | undefined = req.cookies?.[COOKIE];
  if (!token) throw new AppError(401, 'Silakan login terlebih dahulu.', 'UNAUTHENTICATED');
  sendSession(res, await authService.refresh(token), 'Token diperbarui.');
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, cookieOptions);
  sendSuccess(res, null, { message: 'Logout berhasil.' });
}

export async function me(req: Request, res: Response) {
  sendSuccess(res, await getUser(req.user!.id));
}
