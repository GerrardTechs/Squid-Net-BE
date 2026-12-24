/** Abstraksi notifikasi. Ganti `notifier` dengan implementasi Email/WhatsApp nanti. */
import { logger } from '../config/logger.js';

export type NotificationEvent = 'ORDER_CREATED' | 'ORDER_PAID' | 'ORDER_FULFILLED' | 'PAYMENT_ANOMALY';
export interface Notification {
  event: NotificationEvent;
  orderNumber: string;
  userId: string;
  detail?: string;
}
export interface Notifier {
  send(notification: Notification): Promise<void>;
}

const notifier: Notifier = {
  async send(notification) {
    logger.info({ notification }, 'Notifikasi');
  },
};

/** Dipanggil setelah transaksi commit; kegagalan tidak boleh menggagalkan proses utama. */
export function notify(notification: Notification): void {
  void notifier.send(notification).catch((err) => logger.error({ err }, 'Notifikasi gagal'));
}
