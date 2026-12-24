import { Order } from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/withTransaction.js';
import { recordAudit } from './auditService.js';
import { applyStockChange } from './inventoryService.js';
import type { Actor } from './userService.js';
import type { RmaInput } from '../validators/stockSchemas.js';

export async function returnSerial(input: RmaInput, actor: Actor) {
  const { productId, serialNumber, restockable, note } = input;
  return withTransaction(async (session) => {
    const serialKey = `${productId}:${serialNumber}`;
    const order = await Order.findOneAndUpdate(
      { serialKeys: serialKey, status: { $in: ['SHIPPED', 'READY_FOR_PICKUP', 'COMPLETED'] } },
      { $pull: { serialKeys: serialKey }, $push: { returns: { productId, serialNumber, restockable, note, actorId: actor.id } } },
      { session, returnDocument: 'after' },
    );
    if (!order) throw new AppError(404, 'Serial number tidak ditemukan atau sudah diretur.', 'SERIAL_NOT_FOUND');

    if (restockable) {
      await applyStockChange(
        {
          productId,
          type: 'RMA_RETURN',
          onHandDelta: 1,
          referenceType: 'ORDER',
          referenceId: order.orderNumber,
          note,
          actorId: actor.id,
        },
        session,
      );
    }
    await recordAudit(
      {
        actorId: actor.id,
        action: 'STOCK_ADJUSTMENT',
        targetCollection: 'orders',
        targetId: order.id,
        after: { rma: serialNumber, productId, restockable, note },
        ipAddress: actor.ipAddress,
      },
      session,
    );
    return { orderNumber: order.orderNumber, serialNumber, restockable };
  });
}
