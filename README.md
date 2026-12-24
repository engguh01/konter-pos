# NAGA ACC POS

Sistem POS (Point of Sale) untuk toko aksesoris motor — static web app full offline, tanpa database cloud.

## Tech Stack

| Lapisan | Teknologi |
|---|---|
| Frontend | Vanilla HTML + CSS + JS (no framework/build) |
| CSS Framework | Bootstrap 5.3.3 (lokal, tanpa CDN) |
| Ikon | Bootstrap Icons 1.11.3 (lokal) |
| Font | Inter 400–900 (lokal) |
| Database | IndexedDB (client-side, full offline) |
| Auth | sessionStorage + IndexedDB + SHA-256 hash |
| Chart | Chart.js v4 |
| Export Excel | SheetJS (xlsx) v0.18.5 |
| Screenshot | modern-screenshot |
| Hosting | PC lokal — Python HTTP server → Chrome PWA |

## Quick Start (Development)

```bash
python3 -m http.server 57319
# Buka http://localhost:57319
```

No `npm install`, no `.env`, no Vercel, no Supabase.

## Pasang di PC Kasir (Target — Windows)

### 1. Copy folder project

Copy seluruh folder ini ke PC kasir, misal ke `C:\NAGA-ACC`

### 2. Install Python 3

1. Download dari [python.org](https://python.org/downloads/)
2. Klik **Download Python 3.x.x**
3. **Jalankan installer** — sebelum klik Install Now, **CENTANG "Add Python to PATH"** (di bagian bawah)
4. Klik **Install Now**
5. Tunggu selesai, klik Close

> Cek: buka **Command Prompt** → ketik `python --version` → muncul `Python 3.x.x`

### 3. Jalankan START.bat

Double-click file `START.bat` yang ada di folder project.

Script ini otomatis:
- Cek apakah Python sudah terinstall
- Jalankan server di port 57319
- Buka Chrome ke `http://localhost:57319`

Biarkan jendela cmd terbuka — jangan ditutup selama POS dipakai.

### 4. Buka & Install PWA (biar offline)

1. Buka `http://localhost:57319` di Chrome (otomatis oleh START.bat)
2. Login dengan `admin` / `nagaacc124`
3. Klik banner **"Install aplikasi NAGA ACC?"** di bagian bawah
4. Icon NAGA ACC muncul di desktop

> Setelah PWA terinstall, POS bisa jalan TANPA START.bat. Cukup klik icon desktop.

### 5. Auto-start tiap PC nyala

1. Klik kanan `START.bat` → **Create shortcut**
2. Tekan `Win + R` → ketik `shell:startup` → Enter
3. Copy shortcut ke folder yang terbuka

### 6. Migrasi data dari Supabase (kalo ada)

1. Buka `http://localhost:57319/migrate.html`
2. Isi URL + Anon Key dari project Supabase lama
3. Klik "Mulai Migrasi"
4. Setelah selesai, hapus `migrate.html` (optional)

### 7. Backup data

IndexedDB nyimpen di Chrome — bukan di folder project.

- **Export manual**: Admin panel → Produk → Export XLS, Transaksi → Export XLS
- **Simpan hasil XLS** di folder aman (flashdisk/external)
- Lakukan **periodik** (misal tiap tutup toko)

> Hapus Chrome data/site data = **data POS hilang**. Export XLS rutin!

## Halaman

| Halaman | File | Akses |
|---|---|---|
| Login | `index.html` | Publik (dua tab: Kasir / Admin) |
| POS Kasir | `pos.html` | Role kasir & admin |
| Admin Panel | `admin.html` | Role admin |

## Fitur Lengkap

### POS Kasir
- Grid produk dengan search real-time
- Klik kartu produk -> tambah ke keranjang
- Keranjang (sidebar kanan desktop, bottom-sheet mobile)
- Atur qty (+/-), hapus item, kosongkan keranjang
- Diskon: persen (maks 100%) atau nominal (maks subtotal)
- Metode bayar: Tunai (input jumlah bayar, hitung kembalian) / QRIS (otomatis bayar = total)
- Proses pembayaran diblokir jika shift belum dibuka
- Modal sukses transaksi: cetak struk / download struk PNG / transaksi baru
- Jam real-time di header
- Tombol update Service Worker
- Banner install PWA (dismissable)
- Status shift (buka/tutup) di header

### Manajemen Shift
- **Buka Toko**: input uang awal -> buka shift
- **Tutup Toko**: ringkasan penjualan (total transaksi, tunai/qris, uang awal, uang diharapkan), input uang akhir, hitung selisih (pas/lebih/kurang), catatan
- Semua transaksi tercatat dengan `shift_id`
- Transaksi baru otomatis diblokir jika shift tidak aktif

### Riwayat Transaksi (dari POS)
- Daftar transaksi dengan search
- View detail item
- Cetak ulang struk
- Download struk PNG

### Admin Dashboard
- 4 kartu statistik: Penjualan Hari Ini, Transaksi Hari Ini, Total Produk, Stok Menipis
- Grafik penjualan (Chart.js bar chart, toggle minggu/bulan)
- Tabel transaksi terbaru

### Manajemen Produk
- CRUD produk (nama, harga, stok)
- Search, sort (klik header kolom), pagination (20/item per halaman)
- Export stok ke XLS
- Produk stok habis tampil gelap di POS
- Produk stok <= 3 ada indikator kuning

### Manajemen Transaksi (Admin)
- Filter tanggal dengan preset: Hari Ini, Minggu Ini, Bulan Ini, Bulan Lalu
- Search, sort, pagination
- View detail transaksi (items, subtotal, diskon, total, bayar, kembalian)
- **Refund**: batalkan transaksi, kembalikan stok otomatis
- **Export XLS**: laporan lengkap dengan ringkasan (omset, rata-rata, jumlah tunai/qris, refund)

### Import CSV
- Format: `Nama Barang,Harga,Stok` (header wajib)
- Preview data sebelum import
- Upsert by nama produk (case-insensitive)

### Manajemen Users
- CRUD users (username, password, role: kasir/admin)
- Search, sort, pagination
- Password di-hash SHA-256 (Web Crypto API)

### Cetak Struk
- Format thermal 48mm (Courier New monospace)
- Hidden iframe -> `window.print()`
- Cetak 2 salinan: original + copy (bertuliskan "*** COPY ***")
- Chrome `--kiosk-printing` skip dialog print
- Download struk PNG via screenshot

### QRIS Payment
- `paid_amount` otomatis = total, kembalian = 0

### PWA
- Service worker cache-first untuk aset statis
- Cache name harus dibump setelah update aset
- Deteksi update SW -> banner "Update tersedia" + tombol Refresh
- Manifest JSON (standalone display, portrait)
- Install prompt banner

## Database (IndexedDB)

### Object Stores
- `products` — nama, harga, stok
- `transactions` — total, diskon, metode bayar, shift_id, cashier
- `transaction_items` — item per transaksi
- `shifts` — buka/tutup, uang awal/akhir, selisih, status
- `users` — username, password_hash, role

### Indexes
- 8 index untuk query performance (name, username, created_at, status, shift_id, transaction_id, opened_at, role)

Database `naga_pos` dibuat otomatis saat pertama dibuka. User default di-seed (admin/kasir).

## Auth

- sessionStorage keys: `naga_kasir`, `naga_admin`, `naga_user`
- Login: cek ke IndexedDB `users` table -> fallback hardcoded
- Default: `kasir` / `kasir` dan `admin` / `nagaacc124`
- Logout: hapus sessionStorage, redirect ke login
- Password di-hash SHA-256 via Web Crypto API

## Backup

Export data via XLS dari admin panel:
- Products: Export stok ke XLS (produk management)
- Transactions: Export XLS laporan lengkap

Simpan file XLS secara periodik. IndexedDB bisa kehapus jika browser data di-clear.

## Struktur File

```
├── index.html              # Login
├── pos.html                # POS Kasir
├── admin.html              # Admin Panel
├── sw.js                   # Service Worker (cache-first)
├── manifest.json           # PWA manifest
├── vercel.json             # Vercel config (optional, static only)
├── assets/
│   ├── css/
│   │   ├── style.css           # Custom design system (2029 baris)
│   │   ├── fonts.css           # Inter @font-face
│   │   ├── bootstrap.min.css   # Bootstrap 5.3.3
│   │   └── bootstrap-icons.css # Bootstrap Icons 1.11.3
│   ├── js/
│   │   ├── db-local.js         # IndexedDB wrapper (db.* helpers)
│   │   ├── config.js           # Helpers: formatRupiah, dll
│   │   ├── auth.js             # Auth system
│   │   ├── toast.js            # Toast & confirm notifikasi
│   │   ├── pos.js              # POS logic
│   │   ├── admin.js            # Admin logic
│   │   ├── receipt.js          # Cetak struk thermal
│   │   ├── pwa-install.js      # Install banner
│   │   ├── bootstrap.bundle.min.js
│   │   ├── chart.umd.min.js
│   │   ├── xlsx.full.min.js
│   │   └── modern-screenshot.min.js
│   ├── fonts/
│   │   └── Inter-*.ttf         # Inter 400–900
│   └── icons/
│       └── icon-*.png/svg      # PWA icons
├── produk-previe-wsample.csv   # Sample CSV untuk import
└── supabase/
    └── schema.sql              # Legacy schema (referensi, tidak digunakan)
```
