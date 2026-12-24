import { randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { User, type UserDoc } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../config/logger.js';
import * as tokens from './tokenService.js';
import type { LoginInput, RegisterInput } from '../validators/authSchemas.js';

const MAX_SESSIONS = 5;

export const hashPassword = (password: string): Promise<string> =>
  argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });

// Dipakai saat email tidak ditemukan agar waktu respons tidak membocorkan keberadaan akun.
const dummyHash = hashPassword(randomUUID());

export const toPublicUser = (u: UserDoc) => ({
  id: u.id as string,
  name: u.name,
  email: u.email,
  phoneNumber: u.phoneNumber ?? null,
  role: u.role,
  isActive: u.isActive,
});

async function openSession(user: UserDoc, userAgent?: string) {
  const claims = { userId: user.id as string, sessionId: randomUUID() };
  const refreshToken = tokens.signRefreshToken(claims);

  await User.updateOne({ _id: user._id }, { $pull: { sessions: { expiresAt: { $lte: new Date() } } } });
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        sessions: {
          $each: [
            {
              jti: claims.sessionId,
              tokenHash: tokens.hashToken(refreshToken),
              expiresAt: new Date(Date.now() + tokens.refreshTtlMs),
              userAgent: userAgent?.slice(0, 200),
            },
          ],
          $slice: -MAX_SESSIONS,
        },
      },
    },
  );

  return { user: toPublicUser(user), accessToken: tokens.signAccessToken(claims), refreshToken };
}

export async function register(input: RegisterInput, userAgent?: string) {
  if (await User.exists({ email: input.email })) {
    throw new AppError(409, 'Email sudah terdaftar.', 'EMAIL_TAKEN');
  }
  const user = await User.create({
    name: input.name,
    email: input.email,
    phoneNumber: input.phoneNumber,
    passwordHash: await hashPassword(input.password),
    role: 'CUSTOMER',
  });
  return openSession(user, userAgent);
}

export async function login(input: LoginInput, userAgent?: string) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  const valid = await argon2.verify(user?.passwordHash ?? (await dummyHash), input.password);
  if (!user || !valid || !user.isActive) {
    throw new AppError(401, 'Email atau password salah.', 'INVALID_CREDENTIALS');
  }
  return openSession(user, userAgent);
}

export async function refresh(refreshToken: string) {
  const claims = tokens.verifyRefreshToken(refreshToken);
  const nextToken = tokens.signRefreshToken(claims);

  // Rotasi atomik: hanya satu request yang bisa menukar hash lama.
  const user = await User.findOneAndUpdate(
    {
      _id: claims.userId,
      isActive: true,
      sessions: {
        $elemMatch: {
          jti: claims.sessionId,
          tokenHash: tokens.hashToken(refreshToken),
          expiresAt: { $gt: new Date() },
        },
      },
    },
    {
      $set: {
        'sessions.$.tokenHash': tokens.hashToken(nextToken),
        'sessions.$.expiresAt': new Date(Date.now() + tokens.refreshTtlMs),
      },
    },
    { returnDocument: 'after' },
  );

  if (!user) {
    // Token sah tapi hash tidak cocok pada sesi yang masih ada = token lama dipakai ulang.
    const reused = await User.updateOne(
      { _id: claims.userId, 'sessions.jti': claims.sessionId },
      { $set: { sessions: [] } },
    );
    if (reused.modifiedCount > 0) {
      logger.warn({ userId: claims.userId }, 'Refresh token dipakai ulang, semua sesi dicabut');
    }
    throw new AppError(401, 'Sesi tidak valid atau sudah berakhir.', 'INVALID_TOKEN');
  }

  return { user: toPublicUser(user), accessToken: tokens.signAccessToken(claims), refreshToken: nextToken };
}

/** Idempotent: token rusak/kedaluwarsa tetap dianggap sudah logout. */
export async function logout(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) return;
  try {
    const claims = tokens.verifyRefreshToken(refreshToken);
    await User.updateOne({ _id: claims.userId }, { $pull: { sessions: { jti: claims.sessionId } } });
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
  }
}
