import https from 'node:https';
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

function postJsonIpv4(url: string, payload: unknown): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = https.request(
      url,
      {
        method: 'POST',
        family: 4, // Paksa IPv4 agar tidak ETIMEDOUT di Render
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data),
        },
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('Telegram request timeout'));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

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

  const { status, body } = await postJsonIpv4(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      chat_id: env.TELEGRAM_CHAT_ID,
      text: lines.join('\n'),
      parse_mode: 'HTML',
    },
  );

  if (status < 200 || status >= 300) {
    console.error('Telegram API error:', status, body);
    throw new AppError(502, 'Gagal meneruskan laporan ke grup admin.', 'TELEGRAM_SEND_FAILED');
  }
}