# SquidNet Commerce BE — Batch 1-3

Langkah setup dan deploy: lihat PANDUAN.md.

Auth & RBAC, keamanan, produk, upload gambar Supabase, dan ledger stok.

```bash
npm install                 # Node 22+
cp .env.example .env        # isi MongoDB, JWT, SUPABASE_*, SEED_*
npm run seed
npm run dev
```

## Supabase
Buat bucket **public** bernama `product-images`. `SUPABASE_SERVICE_ROLE_KEY` hanya untuk backend.

## Catatan FE
- Refresh token dirotasi: jalankan hanya satu request refresh pada satu waktu (termasuk antar tab).
- Upload: `multipart/form-data`, field `images`, maks 4 file per request, 8 per produk, 2 MB per file.
- Response publik hanya memberi `availableStock`.
- `POST /api/checkout` wajib `Idempotency-Key`; `POST /api/stock/restock` mendukungnya (opsional).

## Belum ada
Servis PC/laptop (Batch 3B), laporan dan baca AuditLog (Batch 4).
