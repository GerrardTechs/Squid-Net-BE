/**
 * Membuat akun awal. Tidak pernah menghapus atau menimpa data.
 * Production: npm run seed -- --allow-production
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { isProduction } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { Role } from '../constants/roles.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { ServiceCatalog } from '../models/ServiceCatalog.js';
import { create as createProduct } from '../services/productService.js';
import { slugify } from '../utils/slugify.js';
import { hashPassword } from '../services/authService.js';
import { email as emailSchema, password as passwordSchema } from '../validators/authSchemas.js';

const accounts: Array<{ prefix: string; role: Role; name: string }> = [
  { prefix: 'SEED_ADMIN', role: 'ADMIN', name: 'Admin SquidNet' },
  { prefix: 'SEED_STAFF', role: 'STAFF_GUDANG', name: 'Staff Gudang' },
  { prefix: 'SEED_TECHNICIAN', role: 'TEKNISI', name: 'Teknisi' },
];

const services = [
  { code: 'CLEAN', name: 'Cleaning & Repaste', description: 'Pembersihan debu dan ganti thermal paste.', basePrice: 100000, diagnosisFee: 0, estimatedDays: 1 },
  { code: 'INSTALL', name: 'Install Ulang OS', description: 'Instalasi sistem operasi dan driver.', basePrice: 100000, diagnosisFee: 0, estimatedDays: 1 },
  { code: 'REPAIR', name: 'Perbaikan Hardware', description: 'Diagnosa dan perbaikan kerusakan komponen.', basePrice: 150000, diagnosisFee: 50000, estimatedDays: 3 },
  { code: 'UPGRADE', name: 'Upgrade Komponen', description: 'Pemasangan RAM, SSD, GPU, dan komponen lain.', basePrice: 50000, diagnosisFee: 0, estimatedDays: 1 },
];

/** Hanya menambah yang belum ada. Harga contoh: ubah lewat panel admin. */
async function seedServices(): Promise<void> {
  for (const s of services) {
    await ServiceCatalog.updateOne(
      { code: s.code },
      { $setOnInsert: { ...s, slug: slugify(`${s.name}-${s.code}`), deviceTypes: ['PC', 'LAPTOP'], isActive: true } },
      { upsert: true },
    );
  }
  logger.info('Katalog servis siap');
}

async function seedDemoProducts(): Promise<void> {
  if (isProduction) throw new Error('--demo tidak boleh dipakai di production');
  const admin = await User.findOne({ role: 'ADMIN' });
  if (!admin) throw new Error('Buat akun admin dulu (SEED_ADMIN_*)');
  const demo = [
    ['CPU', 'AMD', 'Ryzen 5 7600', 3000000], ['GPU', 'ASUS', 'RTX 4060 8GB', 5200000],
    ['MOTHERBOARD', 'MSI', 'B650M Gaming', 2300000], ['RAM', 'Corsair', 'DDR5 16GB', 900000],
    ['STORAGE', 'Samsung', 'SSD NVMe 1TB', 1400000], ['PSU', 'Seasonic', '650W Bronze', 1000000],
  ] as const;
  for (const [category, brand, label, price] of demo) {
    const sku = `DEMO-${category}`;
    if (await Product.exists({ sku })) continue;
    await createProduct(
      {
        sku, category, brand, name: `${brand} ${label}`, shortCaption: `Contoh produk ${category}`,
        sellingPrice: price, costPrice: Math.round(price * 0.85), minStockThreshold: 2, specs: {},
        weightGrams: 500, dimensions: { lengthCm: 20, widthCm: 15, heightCm: 8 }, initialStock: 10,
      },
      { id: admin.id },
    );
  }
  logger.info('Produk demo siap');
}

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
  await seedServices();
  if (process.argv.includes('--demo')) await seedDemoProducts();
}

seed()
  .catch((err) => {
    logger.error({ err }, 'Seed gagal');
    process.exitCode = 1;
  })
  .finally(disconnectDB);
