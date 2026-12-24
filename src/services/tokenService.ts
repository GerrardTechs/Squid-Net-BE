import { createHash, randomUUID } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export interface TokenClaims {
  userId: string;
  sessionId: string;
}

const sign = (claims: TokenClaims, secret: string, expiresIn: SignOptions['expiresIn']): string =>
  jwt.sign({ sid: claims.sessionId }, secret, {
    algorithm: 'HS256',
    subject: claims.userId,
    jwtid: randomUUID(), // membuat tiap rotasi menghasilkan token unik
    expiresIn: expiresIn as number,
  });

function verify(token: string, secret: string): TokenClaims {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub || typeof payload.sid !== 'string') throw new Error('payload');
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    throw new AppError(401, 'Sesi tidak valid atau sudah berakhir.', 'INVALID_TOKEN');
  }
}

export const refreshTtlMs = env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;

export const signAccessToken = (c: TokenClaims) =>
  sign(c, env.JWT_ACCESS_SECRET, env.JWT_ACCESS_TTL as SignOptions['expiresIn']);
export const signRefreshToken = (c: TokenClaims) =>
  sign(c, env.JWT_REFRESH_SECRET, `${env.JWT_REFRESH_TTL_DAYS}d`);
export const verifyAccessToken = (t: string) => verify(t, env.JWT_ACCESS_SECRET);
export const verifyRefreshToken = (t: string) => verify(t, env.JWT_REFRESH_SECRET);
export const hashToken = (t: string): string => createHash('sha256').update(t).digest('hex');
