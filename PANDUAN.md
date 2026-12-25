# Panduan menjalankan SquidNet Commerce BE (lengkap)

## A. Siapkan layanan
1. **Node.js 22+** (`node -v`).
2. **MongoDB Atlas:** ganti password user database yang lama. Buat database terpisah untuk development (`squidnet_dev`) dan production (`squidnet`); nama database ditulis di akhir URI, sebelum `?`. Tambahkan IP-mu di Network Access.
3. **Supabase:** buat bucket **public** bernama `product-images`. Salin Project URL dan service role key.
4. **Midtrans:** pindah ke mode **Sandbox**, salin Server Key.

## B. Jalankan di komputer
```bash
npm install
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # jalankan 3x
```
Isi `.env`: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CRON_SECRET` (tiga nilai berbeda),
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION=false`, dan `SEED_*`
(password minimal 8 karakter, ada huruf dan angka).

```bash
npm run seed
npm run dev
```
Cek `http://localhost:5000/health`.

## C. Uji
1. **Rebutan stok** (terminal kedua, server tetap jalan): `npm run test:oversell`. Harus berakhir `LULUS`.
   Hanya untuk database development. Bisa dijalankan sekali per jam (limit registrasi); restart server untuk mengulang.
2. **Webhook:** Midtrans tidak bisa memanggil localhost. Jalankan tunnel, mis. `ngrok http 5000`, lalu di dashboard
   Midtrans Sandbox, menu Settings, isi Payment Notification URL: `https://<alamat-tunnel>/api/webhooks/midtrans`.
3. **Bayar sungguhan di Sandbox:** login, `POST /api/cart/items`, lalu `POST /api/checkout`
   (header `Idempotency-Key`). Buka `midtransRedirectUrl`, bayar lewat https://simulator.sandbox.midtrans.com,
   lalu pastikan status order menjadi `PAID`.

Contoh body checkout:
```json
{ "shippingMethod": "PICKUP", "customerDetails": { "fullName": "Budi", "phoneNumber": "081234567890" } }
```
4. **Upload gambar:** `POST /api/admin/products/:id/images`, form-data field `images`.

## D. Deploy ke Render
1. Push ke GitHub (`.env` sudah diabaikan; pastikan tidak ikut).
2. New Web Service. Build: `npm install --include=dev && npm run build`. Start: `npm start`. Health check: `/health`.
3. Environment: semua variabel dari `.env` (kecuali `PORT`), ditambah `NODE_VERSION=22`, `NODE_ENV=production`,
   `CORS_ORIGINS` dan `FRONTEND_URL` sesuai domain FE. Bila FE dan API beda domain: `COOKIE_SAMESITE=none`.
4. Atlas Network Access: izinkan alamat keluar Render.
5. Buat akun awal di database production dari komputermu (`.env` diarahkan ke URI production):
   `NODE_ENV=production npm run seed -- --allow-production`, lalu kembalikan `.env`.
6. Ganti Notification URL Sandbox ke domain Render.

## E. cron-job.org
- URL: `https://<app>.onrender.com/api/internal/cron/expire-orders`
- Method `POST`, tiap 5 menit, header `x-cron-secret: <CRON_SECRET>`
- Jalankan sekali manual; respons harus 200. Aktifkan notifikasi kegagalan.

## F. Sebelum menerima uang asli
- Sambungkan FE, lalu ulangi uji bagian C di server deploy.
- Pakai instance Render berbayar dan jadwalkan `mongodump` harian.
- Ganti ke key Midtrans Production, `MIDTRANS_IS_PRODUCTION=true`, dan set Notification URL di dashboard Production.
- Lakukan satu transaksi kecil sungguhan dari awal sampai selesai.

## Operasional
- Order dengan `paymentReview.required` (`GET /api/orders?needsReview=true`) berarti ada uang yang perlu dicek,
  misalnya dibayar setelah order ditutup. Refund dilakukan manual di Midtrans, lalu tandai lewat
  `PATCH /api/orders/:id/payment-review`.
- Cancel order oleh admin setelah `PAID`/`PACKING` mengembalikan stok; refund tetap manual.

## Servis PC/Laptop
Pelanggan booking, teknisi mengisi penawaran, pelanggan menyetujui atau menolak, lalu bayar lewat Midtrans saat
`READY_FOR_PICKUP`. Tidak ada DP dan belum ada pencatatan bayar tunai. `npm run seed` mengisi 4 layanan contoh:
sesuaikan harganya. `npm run seed:demo` menambah produk contoh (development saja).
