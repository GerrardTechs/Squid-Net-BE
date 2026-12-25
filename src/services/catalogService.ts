import { ServiceCatalog } from '../models/ServiceCatalog.js';
import { AppError } from '../utils/AppError.js';
import { slugify } from '../utils/slugify.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import type { Actor } from './userService.js';
import type { CreateServiceInput, UpdateServiceInput } from '../validators/serviceSchemas.js';

const notFound = () => new AppError(404, 'Layanan tidak ditemukan.', 'SERVICE_NOT_FOUND');

export const listServices = (activeOnly: boolean) =>
  ServiceCatalog.find(activeOnly ? { isActive: true } : {}).sort({ name: 1 }).limit(100).lean();

export async function getService(slug: string) {
  const service = await ServiceCatalog.findOne({ slug, isActive: true }).lean();
  if (!service) throw notFound();
  return service;
}

export const createService = (input: CreateServiceInput, actor: Actor) =>
  withTransaction(async (session) => {
    const [service] = await ServiceCatalog.create([{ ...input, slug: slugify(`${input.name}-${input.code}`) }], { session });
    await recordAudit(
      { actorId: actor.id, action: 'SERVICE_CATALOG_CHANGE', targetCollection: 'servicecatalogs', targetId: service!.id, after: input, ipAddress: actor.ipAddress },
      session,
    );
    return service!.toObject();
  });

export const updateService = (id: string, input: UpdateServiceInput, actor: Actor) =>
  withTransaction(async (session) => {
    const service = await ServiceCatalog.findById(id).session(session);
    if (!service) throw notFound();
    const before = service.toObject();
    service.set(input);
    await service.save({ session });
    await recordAudit(
      { actorId: actor.id, action: 'SERVICE_CATALOG_CHANGE', targetCollection: 'servicecatalogs', targetId: id, before, after: input, ipAddress: actor.ipAddress },
      session,
    );
    return service.toObject();
  });
