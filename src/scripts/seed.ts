/**
 * Membuat akun awal. Tidak pernah menghapus atau menimpa data.
 * Production: npm run seed -- --allow-production
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { isProduction } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { Role } from '../constants/roles.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/authService.js';
import { email as emailSchema, password as passwordSchema } from '../validators/authSchemas.js';

const accounts: Array<{ prefix: string; role: Role; name: string }> = [
  { prefix: 'SEED_ADMIN', role: 'ADMIN', name: 'Admin SquidNet' },
  { prefix: 'SEED_STAFF', role: 'STAFF_GUDANG', name: 'Staff Gudang' },
  { prefix: 'SEED_TECHNICIAN', role: 'TEKNISI', name: 'Teknisi' },
];

async function seed(): Promise<void> {
  if (isProduction && !process.argv.includes('--allow-production')) {
    throw new Error('Seed di production membutuhkan flag --allow-production');
  }
  await connectDB();
  for (const { prefix, role, name } of accounts) {
    const rawEmail = process.env[`${prefix}_EMAIL`];
    const rawPassword = process.env[`${prefix}_PASSWORD`];
    if (!rawEmail || !rawPassword) {
      logger.warn(`${prefix}_EMAIL/PASSWORD kosong, dilewati`);
      continue;
    }
    const email = emailSchema.parse(rawEmail);
    if (await User.exists({ email })) {
      logger.info(`${role} sudah ada, tidak diubah`);
      continue;
    }
    await User.create({ name, email, role, passwordHash: await hashPassword(passwordSchema.parse(rawPassword)) });
    logger.info(`${role} dibuat`);
  }
}

seed()
  .catch((err) => {
    logger.error({ err }, 'Seed gagal');
    process.exitCode = 1;
  })
  .finally(disconnectDB);
