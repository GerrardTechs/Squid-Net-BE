# API SquidNet Commerce

Semua respons: `{ success, message, data, meta, errorCode }`. Error validasi: `meta.errors[]`.
Auth: `Authorization: Bearer <accessToken>`; refresh token ada di cookie (kirim `credentials: 'include'`).
Role: C=CUSTOMER, S=STAFF_GUDANG, T=TEKNISI, A=ADMIN. List memakai `?page&limit` dan `meta {page,limit,total,totalPages}`.

## Auth & user
| Endpoint | Role | Body / query |
|---|---|---|
| POST /api/auth/register | publik | name, email, password, phoneNumber? |
| POST /api/auth/login | publik | email, password |
| POST /api/auth/refresh, /logout | cookie | |
| GET /api/auth/me | semua | |
| GET, POST /api/users | A | ?role&search / name, email, password, role |
| PATCH /api/users/:id/role, /status | A | role / isActive |

## Produk & stok
| Endpoint | Role | Body / query |
|---|---|---|
| GET /api/products, /api/products/:slug | publik | ?search&category&brand&minPrice&maxPrice&inStockOnly&sortBy |
| GET, POST /api/admin/products | A | sku, name, category, brand, shortCaption, costPrice, sellingPrice, weightGrams, dimensions, specs?, initialStock? |
| GET, PATCH, DELETE /api/admin/products/:id | A | |
| POST, DELETE /api/admin/products/:id/images | A | form-data `images` / storagePath |
| GET /api/stock/products, /low | S A | |
| POST /api/stock/restock | S A | productId, quantity, referenceId?, note? |
| POST /api/stock/adjustment | S A | productId, countedStock, note |
| POST /api/stock/rma-return | S A | productId, serialNumber, restockable, note |
| GET /api/stock/:productId/movements | S A | ?type&from&to |

## Cart, checkout, order
| Endpoint | Role | Body / query |
|---|---|---|
| GET, DELETE /api/cart | C | |
| POST /api/cart/items | C | productId, quantity |
| PATCH, DELETE /api/cart/items/:productId | C | quantity |
| POST /api/checkout | C | header Idempotency-Key; shippingMethod, customerDetails{fullName,phoneNumber,email?,address?,notes?} |
| GET /api/orders/me | C | ?status |
| GET /api/orders | S A | ?status&orderNumber&from&to&needsReview |
| GET /api/orders/:id | C S A | |
| GET /api/orders/serial/:sn | S A | |
| POST /api/orders/:id/cancel | C A | note? |
| PATCH /api/orders/:id/status | S A | status, courierName?, trackingNumber?, serials?[{productId,serialNumbers}] |
| PATCH /api/orders/:id/payment-review | A | note, refundStatus? |

## Servis
| Endpoint | Role | Body |
|---|---|---|
| GET /api/services, /:slug | publik | |
| GET, POST /api/admin/services; PATCH, DELETE /:id | A | code, name, deviceTypes, description, basePrice, diagnosisFee, estimatedDays |
| POST /api/service-tickets | C | serviceId, customerDetails, device{type,brand,model,serialNumber?,accessories?}, complaint |
| GET /api/service-tickets/me | C | ?status |
| GET /api/service-tickets, /serial/:sn | T A | |
| GET /api/service-tickets/:id | C T A | |
| PATCH /:id/status | T A | status: RECEIVED, DIAGNOSING, READY_FOR_PICKUP (serials?), COMPLETED |
| PUT /:id/quote | T A | diagnosis, laborCost, parts[{productId,quantity}] |
| POST /:id/approve | C | expectedTotal |
| POST /:id/reject, /pay | C | |
| POST /:id/cancel | C A | note? |
| PATCH /:id/payment-review | A | note |

(Path `/:id/...` di atas berawalan /api/service-tickets.)

## Banner & gambar layanan
| Endpoint | Role | Body |
|---|---|---|
| GET /api/banners | publik | banner aktif yang sudah bergambar, urut sortOrder |
| GET, POST /api/admin/banners | A | title, subtitle?, linkUrl? (/path atau https), sortOrder?, isActive? |
| PATCH, DELETE /api/admin/banners/:id | A | |
| POST /api/admin/banners/:id/image | A | form-data `image` (mengganti gambar lama) |
| POST, DELETE /api/admin/services/:id/image | A | form-data `image` |

Ukuran banner yang disarankan 1600x600, maks 2 MB.

## Sistem
| Endpoint | Akses |
|---|---|
| GET /api/reports/summary?from&to | A |
| GET /api/audit-logs?action&actorId&targetCollection&targetId&from&to | A |
| POST /api/webhooks/midtrans | Midtrans |
| POST /api/internal/cron/expire-orders | header x-cron-secret |
| GET /health | publik |
