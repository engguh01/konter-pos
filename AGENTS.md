# NAGA ACC POS — Full Offline

Static POS (no build, no cloud). Three HTML pages. IndexedDB for storage. PWA offline-first.

## Quick start

```bash
python3 -m http.server 57319   # or npx serve, or any static server
# Open http://localhost:57319
```

No `npm install`, no `.env`, no Vercel, no Supabase. Just serve the root folder.

## Auth

sessionStorage keys: `naga_kasir`, `naga_admin`, `naga_user`.

Default users (auto-seeded on first run into IndexedDB):
- Kasir: `kasir` / `kasir`
- Admin: `admin` / `nagaacc124`

Passwords hashed with SHA-256 (Web Crypto API). Hardcoded fallback in `auth.js` as safety net.

## Storage

IndexedDB database `naga_pos` — 5 object stores mirroring old Supabase schema:

| Store | KeyPath | Indexes |
|---|---|---|
| `products` | `id` (autoIncrement) | `idx_name` |
| `transactions` | `id` (autoIncrement) | `idx_tx_created`, `idx_tx_shift`, `idx_tx_status`, `idx_tx_cashier` |
| `transaction_items` | `id` (autoIncrement) | `idx_ti_tx` |
| `shifts` | `id` (autoIncrement) | `idx_shift_status`, `idx_shift_opened` |
| `users` | `id` (autoIncrement) | `idx_user_name` (unique), `idx_user_role` |

## Assets (all local — no CDN)

| File | Source |
|---|---|
| `assets/css/bootstrap.min.css` | Bootstrap 5.3.3 |
| `assets/css/bootstrap-icons.css` | Bootstrap Icons 1.11.3 |
| `assets/css/fonts.css` | Inter 400–900 (local ttf in `assets/fonts/`) |
| `assets/css/style.css` | Project design system (2029 lines) |
| `assets/js/bootstrap.bundle.min.js` | Bootstrap 5.3.3 |
| `assets/js/chart.umd.min.js` | Chart.js v4 |
| `assets/js/xlsx.full.min.js` | SheetJS xlsx v0.18.5 |
| `assets/js/modern-screenshot.min.js` | modern-screenshot |

`assets/js/db-local.js` — IndexedDB wrapper, exposes `db.*` helpers (same interface as old supabase.js). Must call `db.init()` before queries. Seeds default users on first run.

`assets/js/config.js` — exposes `formatRupiah()`, `rupiahValue()`, `setupRupiahInputs()`, `APP_VERSION`, `STORE_INFO`.

## Script load order

Don't reorder without checking dependencies:

- **`index.html`**: `db-local.js` → `bootstrap.bundle.min.js` → `toast.js` → `auth.js`
- **`pos.html`**: `db-local.js` → `modern-screenshot.min.js` → `bootstrap.bundle.min.js` → `pwa-install.js` → `auth.js` → `config.js` → `toast.js` → `receipt.js` → `pos.js`
- **`admin.html`**: `db-local.js` → `modern-screenshot.min.js` → `bootstrap.bundle.min.js` → `chart.umd.min.js` → `xlsx.full.min.js` → `config.js` → `toast.js` → `receipt.js` → `auth.js` → `admin.js`

Key: `db-local.js` before any `db.*` call; `toast.js` before `showToast()`/`showConfirm()`; `auth.js` before page init; `receipt.js` before `pos.js`.

## Gotchas

- **Service worker** (`sw.js:1`): `CACHE = 'naga-acc-v5.0.0'`. Bump version after changing JS/CSS/assets. Keep `ASSETS` list in sync with all local files.
- **No `cleanUrls` in vercel.json**: causes redirect loops. Static headers only.
- **Print** (`receipt.js`): hidden iframe → `window.print()`. `@page { size: 48mm ...mm }` — CSS `@page` uses `size`, not `width`. Chrome `--kiosk-printing` skips dialog.
- **Discount**: percent = `subtotal * val / 100` (capped 100%). Nominal capped at subtotal.
- **QRIS**: `paid_amount` auto-set to total, change = 0.
- **Refund**: updates stock directly in IndexedDB transaction. Sets `transactions.status = 'refunded'`.
- **Shift**: `processPayment()` blocks if no open shift. Transaction inserts `shift_id`.
- **CSV import**: expects `Nama Barang,Harga,Stok`. Upserts by product name (case-insensitive). Sample: `produk-previe-wsample.csv`.
- **Dialogs**: use `showToast()`/`showConfirm()` from `toast.js`, never native `alert()`/`confirm()`. `showConfirm()` returns a Promise — `await` it, mark parent `async`.
- **Offline queue**: `db.enqueueTransaction()` stores in localStorage, `db.flushPendingQueue()` replays into IndexedDB. Resilience layer — IndexedDB writes shouldn't fail locally.
- **Data backup**: Export XLS from admin panel (transactions + products). No cloud sync.

## Style

- Navy `#181e4c` + yellow `#f5ce0f`. Bootstrap Icons only (no emojis).
- All amounts: integers in Rupiah (no decimals).
- Mobile: bottom-sheet cart (POS), offcanvas sidebar (admin).
