<p align="center">
  <img src="logo.png" alt="Konter POS" width="96" />
</p>

# Konter POS

Aplikasi kasir dan stok barang **full offline** untuk Windows, dibuat khusus buat operasional konter HP yang sehari-hari jualan **voucher data, tempered glass (TG), hydrogel, dan aksesoris**.

Dibangun pakai **Tauri 2 + SQLite lokal** — jadi bentuknya langsung aplikasi desktop Windows (`.exe` / `.msi`), tidak butuh internet, tidak perlu install XAMPP/MySQL, dan ringan dijalankan di PC atau laptop kasir spek standar.

---

## Kenapa dibuat seperti ini?

Konter HP punya kebiasaan kerja yang sedikit beda dari toko kelontong biasa:

- **Persamaan TG & Hydrogel tidak perlu dikarang dari awal.** Waktu kasir menjual produk berkategori *Tempered Glass* atau *Hydrogel*, ada kolom kecil opsional buat ngetik tipe HP yang baru saja dipasang (misalnya `Redmi Note 12`). Catatan itu otomatis masuk ke log produk. Lain kali ada pembeli cari TG buat `Redmi Note 12`, kasir tinggal ketik tipe HP-nya di kolom cari — produk yang pernah terpasang akan langsung muncul lengkap dengan catatan sudah berapa kali terpasang.
- **Harga modal tidak wajib diisi.** Kalau belum sempat input modal semua barang, biarkan kosong saja. Untuk barang yang modalnya sudah diisi (misalnya voucher yang marginnya tipis), Dashboard dan laporan Excel akan otomatis menghitung estimasi labanya.
- **Input manual oke, scanner barcode juga siap.** Belum punya scanner? Cari manual pakai nama barang dan filter kategori (`Voucher`, `Tempered Glass`, `Hydrogel`, `Aksesoris`) tetap cepat. Kalau nanti sudah pakai USB barcode scanner, tinggal scan + `Enter` di kolom pencarian, barang langsung masuk keranjang.
- **Cetak struk thermal langsung tanpa popup.** Selain cetak lewat dialog Windows biasa dan simpan struk PNG (via dialog Save As native, buat dikirim ke WA), ada mode **Direct Print ESC/POS** untuk printer thermal 58mm — klik cetak langsung keluar kertas, plus opsi buka laci kasir otomatis (Cash Drawer RJ11).
- **Database aman di 1 file `.db` + Auto-Backup terjadwal.** Data tidak menumpang di cache browser. Anda bisa backup/restore manual 1-klik, atau aktifkan **Auto-Backup** ke folder pilihan (drive `D:\`, flashdisk, atau folder Google Drive Sync) dengan jadwal Harian, Setiap 6 Jam, atau otomatis setiap kali Tutup Toko — lengkap dengan rotasi hapus otomatis file backup lama.

---

## Fitur yang Tersedia

- **POS Kasir:** keranjang, diskon (Rp / %), pembayaran Tunai & QRIS, hitung kembalian, filter chip kategori, pencarian nama/barcode/tipe HP, serta riwayat transaksi shift berjalan.
- **Manajemen Shift:** buka toko (uang modal laci), tutup toko (hitung selisih kas pas/lebih/kurang), backup shift Excel, dan rekap shift di Admin.
- **Manajemen Barang & Kategori:** tambah/edit/hapus produk, atur kategori mana yang perlu mencatat tipe HP, lihat & hapus log tipe HP kalau kasir salah ketik, impor massal via CSV (tersedia contoh [dummy-produk-konter.csv](dummy-produk-konter.csv)), dan ekspor stok ke Excel (`.xlsx`).
- **Transaksi, Refund & Laporan Per Kategori (Excel 3 Sheet):** filter per tanggal (waktu lokal WIB/WITA/WIT) dan per **Kategori** (misal *Hydrogel only*, *Tempered Glass only*, *Voucher only*), refund transaksi yang otomatis mengembalikan stok, serta ekspor laporan penjualan Excel berisi **Sheet Penjualan**, **Sheet Detail Item**, dan **Sheet Rekap Kategori** otomatis.
- **Pengaturan Konter & Auto-Update:** ubah nama konter, alamat, nomor WA, teks footer struk, batas stok menipis, mode printer ESC/POS, jadwal Auto-Backup `.db`, dan cek update aplikasi beserta changelog langsung dari dalam program.

---

## Cara Install & Mulai Pakai (Windows)

1. Buka halaman [**Releases**](https://github.com/engguh01/konter-pos/releases) di repo ini.
2. Download installer Windows terbaru (`.exe` atau `.msi`) lalu jalankan seperti biasa.
3. Login pakai akun bawaan:
   - **Admin:** `admin` / `admin123`
   - **Kasir:** `kasir` / `kasir`
4. Masuk ke **Admin → Pengaturan** untuk mengganti nama konter, alamat, printer thermal, dan folder auto-backup. Jangan lupa ganti password default di menu **Pengguna**.

### Update Aplikasi
Kalau ada versi baru, cukup klik **Cek Update Sekarang** di menu **Admin → Pengaturan** (atau ikon awan di header kasir) saat PC tersambung internet. Aplikasi akan menampilkan changelog versi terbaru, mengunduh pembaruan (~7 MB), dan restart otomatis — **data stok dan transaksi di SQLite tetap aman**.

---

## Untuk Developer

### Preview Cepat di Browser (tanpa build Rust)
Database otomatis fallback ke IndexedDB kalau dibuka di browser biasa:

```bash
cd dist
python3 -m http.server 57319
# Buka http://localhost:57319
```

### Build Lokal (Windows)
Prasyarat: Node.js 20+, Rust (`rustup`), dan Visual Studio C++ Build Tools:

```bash
npm install
npx tauri icon logo.png
npm run dev     # mode development desktop
npm run build   # build installer .exe & .msi
```
