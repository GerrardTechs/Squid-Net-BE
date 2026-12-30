import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const escapeHtml = (str: string) =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export type FeedbackPayload = {
  category: string;
  name?: string;
  contact?: string;
  location?: string;
  message: string;
};

export async function sendFeedbackToTelegram(data: FeedbackPayload) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    throw new AppError(503, 'Layanan notifikasi laporan belum dikonfigurasi.', 'TELEGRAM_NOT_CONFIGURED');
  }

  const waktu = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

  const lines = [
    '<b>📢 KELUHAN / SARAN BARU — SQUID.NET</b>',
    '',
    `<b>Kategori:</b> ${escapeHtml(data.category)}`,
    `<b>Pengirim:</b> ${escapeHtml(data.name || 'Anonim')}`,
    ...(data.location ? [`<b>Meja / Area:</b> ${escapeHtml(data.location)}`] : []),
    ...(data.contact ? [`<b>Kontak:</b> ${escapeHtml(data.contact)}`] : []),
    '',
    '<b>Isi Pesan:</b>',
    escapeHtml(data.message),
    '',
    `<i>Dikirim pada ${waktu} WIB</i>`,
  ];

  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: env.TELEGRAM_CHAT_ID,
      text: lines.join('\n'),
      parse_mode: 'HTML',
    }),
  });

  if (!res.ok) {
    throw new AppError(502, 'Gagal meneruskan laporan ke grup admin.', 'TELEGRAM_SEND_FAILED');
  }
}