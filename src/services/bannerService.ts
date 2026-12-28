import type { ClientSession } from 'mongoose';
import { Banner } from '../models/Banner.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import { removeImages, uploadSingle } from './storageService.js';
import type { Actor } from './userService.js';
import type { CreateBannerInput, UpdateBannerInput } from '../validators/bannerSchemas.js';

const notFound = () => new AppError(404, 'Banner tidak ditemukan.', 'BANNER_NOT_FOUND');

const audit = (actor: Actor, id: string, before: unknown, after: unknown, session: ClientSession) =>
  recordAudit(
    {
      actorId: actor.id,
      action: 'BANNER_CHANGE',
      targetCollection: 'banners',
      targetId: id,
      before,
      after,
      ipAddress: actor.ipAddress,
    },
    session,
  );

export const listPublic = () =>
  Banner.find({
    isActive: true,
    $or: [
      { placement: 'ANNOUNCEMENT' },
      { 'image.url': { $exists: true, $nin: [null, ''] } },
    ],
  })
    .sort({ sortOrder: 1, createdAt: -1 })
    .limit(30)
    .select('title subtitle linkUrl placement badge endDate image.url sortOrder isActive')
    .lean();

export const listAll = () => Banner.find().sort({ sortOrder: 1, createdAt: -1 }).limit(100).lean();

export const create = (input: CreateBannerInput, actor: Actor) =>
  withTransaction(async (session) => {
    const [banner] = await Banner.create([input], { session });
    await audit(actor, banner!.id, null, input, session);
    return banner!.toObject();
  });

export const update = (id: string, input: UpdateBannerInput, actor: Actor) =>
  withTransaction(async (session) => {
    const banner = await Banner.findById(id).session(session);
    if (!banner) throw notFound();
    const before = banner.toObject();
    banner.set(input);
    await banner.save({ session });
    await audit(actor, id, before, input, session);
    return banner.toObject();
  });

export async function setImage(id: string, file: Express.Multer.File | undefined, actor: Actor) {
  if (!(await Banner.exists({ _id: id }))) throw notFound();
  const image = await uploadSingle(`banners/${id}`, file);
  try {
    const { previous, banner } = await withTransaction(async (session) => {
      const banner = await Banner.findById(id).session(session);
      if (!banner) throw notFound();
      const previous = banner.image?.storagePath;
      banner.set('image', image);
      await banner.save({ session });
      await audit(actor, id, { image: previous ?? null }, { image: image.storagePath }, session);
      return { previous, banner: banner.toObject() };
    });
    if (previous) await removeImages([previous]);
    return banner;
  } catch (err) {
    await removeImages([image.storagePath]);
    throw err;
  }
}

export async function remove(id: string, actor: Actor) {
  const path = await withTransaction(async (session) => {
    const banner = await Banner.findByIdAndDelete(id, { session });
    if (!banner) throw notFound();
    await audit(actor, id, banner.toObject(), null, session);
    return banner.image?.storagePath;
  });
  if (path) await removeImages([path]);
}