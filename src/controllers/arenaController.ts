import type { Request, Response } from 'express';
import { ArenaZone, ensureDefaultArenaZones } from '../models/ArenaZone.js';
import { sendSuccess } from '../utils/apiResponse.js';

const VALID_KEYS = ['vip', 'ac', 'regular', 'ps'] as const;
type ArenaKey = (typeof VALID_KEYS)[number];

export async function listPublic(_req: Request, res: Response) {
  await ensureDefaultArenaZones();
  const zones = await ArenaZone.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
  sendSuccess(res, zones);
}

export async function adminList(_req: Request, res: Response) {
  await ensureDefaultArenaZones();
  const zones = await ArenaZone.find().sort({ sortOrder: 1 }).lean();
  sendSuccess(res, zones);
}

export async function adminUpdate(req: Request<{ key: string }>, res: Response) {
  const rawKey = req.params.key.toLowerCase();
  if (!VALID_KEYS.includes(rawKey as ArenaKey)) {
    res.status(404).json({ success: false, message: 'Zona arena tidak ditemukan.' });
    return;
  }
  const key = rawKey as ArenaKey;

  const {
    tabLabel,
    eyebrow,
    title,
    cardTitle,
    badge,
    startPriceLabel,
    ctaLabel,
    subtitle,
    tariffs,
    isActive,
  } = req.body;

  const updated = await ArenaZone.findOneAndUpdate(
    { key },
    {
      $set: {
        ...(typeof tabLabel === 'string' && { tabLabel }),
        ...(typeof eyebrow === 'string' && { eyebrow }),
        ...(typeof title === 'string' && { title }),
        ...(typeof cardTitle === 'string' && { cardTitle }),
        ...(typeof badge === 'string' && { badge }),
        ...(typeof startPriceLabel === 'string' && { startPriceLabel }),
        ...(typeof ctaLabel === 'string' && { ctaLabel }),
        ...(typeof subtitle === 'string' && { subtitle }),
        ...(Array.isArray(tariffs) && { tariffs }),
        ...(typeof isActive === 'boolean' && { isActive }),
      },
    },
    { new: true, runValidators: true },
  ).lean();

  if (!updated) {
    res.status(404).json({ success: false, message: 'Zona arena tidak ditemukan.' });
    return;
  }

  sendSuccess(res, updated, { message: 'Tarif arena diperbarui.' });
}