<p align="center">
  <img src="logo.png" alt="Konter POS" width="96" />
</p>

<h1 align="center">Konter POS</h1>

<p align="center">
  <strong>Aplikasi Kasir & Manajemen Stok Full Offline untuk Konter HP</strong><br/>
  Dirancang khusus untuk operasional harian jualan <em>Voucher Data, Tempered Glass (TG), Hydrogel, Kartu Perdana, dan Aksesoris</em>.
</p>

<p align="center">
  <a href="https://github.com/engguh01/konter-pos/releases/latest">
    <img src="https://img.shields.io/github/v/release/engguh01/konter-pos?style=flat-square&color=FF6B00&label=Release" alt="Latest Release" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11-0F2744?style=flat-square&logo=windows" alt="Windows" />
  <img src="https://img.shields.io/badge/Engine-Tauri%202%20%2B%20SQLite-0F2744?style=flat-square" alt="Tauri 2 + SQLite" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Offline-198754?style=flat-square" alt="100% Offline" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-GPLv3-0F2744?style=flat-square" alt="GPLv3 License" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/engguh01/konter-pos/releases/latest">Download Installer</a> •
  <a href="#tampilan-aplikasi">Tampilan Aplikasi</a> •
  <a href="#fitur-utama">Fitur Utama</a> •
  <a href="#cara-install--mulai-pakai-windows">Cara Install</a> •
  <a href="#untuk-developer">Developer</a>
</p>

---

Dibangun dengan **Tauri 2 + SQLite lokal** sehingga langsung menjadi aplikasi desktop Windows (`.exe` / `.msi`) yang ringan, tanpa perlu internet, tanpa XAMPP/MySQL, dan nyaman dijalankan di laptop kasir standar (`1366×768`) hingga layar lebar.

## Tampilan Aplikasi

### POS Kasir
Filter chip kategori, pencarian nama/barcode/tipe HP, catatan tipe HP khusus TG & Hydrogel, serta tombol pecahan cepat (`Pas`, `10rb`, `20rb`, `50rb`, `100rb`).

![Layar POS Kasir](docs/screenshots/02-pos-kasir.png)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/03-admin-dashboard.png" alt="Dashboard Admin" />
      <br/><sub><b>Dashboard Admin</b> — Omset, Estimasi Laba, Grafik 7 Hari & Stok Menipis</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/04-admin-laporan.png" alt="Laporan Transaksi" />
      <br/><sub><b>Laporan Transaksi</b> — Preview Summary, Rekap Kategori & Ekspor XLS</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/05-admin-pengaturan.png" alt="Pengaturan Konter" />
      <br/><sub><b>Pengaturan</b> — Printer Thermal 58mm/80mm, Auto-Backup & Update</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/01-login.png" alt="Halaman Login" />
      <br/><sub><b>Halaman Login</b> — Akses terpisah untuk Kasir & Admin</sub>
    </td>
  </tr>
</table>

---

## Kenapa Dibuat Khusus untuk Konter HP?

Operasional konter HP punya kebiasaan kerja yang berbeda dari toko ritel biasa:

- **Persamaan TG & Hydrogel tercatat otomatis dari transaksi nyata.** Saat kasir menjual produk berkategori *Tempered Glass* atau *Hydrogel*, tersedia kolom catatan kecil opsional untuk menulis tipe HP yang dipasang (misalnya `Redmi Note 12`). Catatan itu otomatis menjadi log produk — lain kali ada pembeli mencari TG untuk `Redmi Note 12`, kasir cukup ketik tipe HP-nya di kolom pencarian dan produk yang pernah terpasang akan langsung muncul lengkap dengan jumlah pemasangannya.
- **Harga modal opsional.** Belum sempat input harga modal semua barang? Biarkan kosong saja. Untuk item yang modalnya sudah diisi, Dashboard, Laporan Transaksi, dan ekspor Excel akan otomatis menghitung estimasi labanya.
- **Nyaman manual maupun pakai barcode scanner.** Cari barang cepat lewat nama, filter kategori, atau tipe HP. Jika sudah memakai USB barcode scanner, tinggal scan + `Enter` di kolom pencarian untuk langsung masuk keranjang.
- **Cetak struk thermal 58mm & 80mm tanpa popup.** Mendukung **Direct Print ESC/POS** langsung ke printer thermal Windows (klik cetak langsung keluar kertas), opsi **cetak 2 rangkap (Original + Copy) dengan jeda 3 detik** agar kasir sempat menyobek struk pertama, kontrol **Cash Drawer RJ11**, serta simpan struk ke gambar PNG via dialog *Save As* native.
- **Data aman di 1 file SQLite (`.db`) + Auto-Backup terjadwal.** Backup dan restore manual cukup 1 klik, atau aktifkan **Auto-Backup** ke folder pilihan (drive `D:\`, flashdisk, atau folder Google Drive Sync) dengan jadwal *Harian*, *Setiap 6 Jam*, atau *otomatis saat Tutup Toko* lengkap dengan rotasi file lama.

---

## Fitur Utama

| Modul | Kemampuan |
|---|---|
| **POS Kasir** | Keranjang belanja, diskon (`Rp` / `%`), pembayaran **Tunai & QRIS**, tombol uang cepat (`Pas`, `10rb`–`100rb`), filter chip kategori, pencarian nama/barcode/tipe HP, catatan tipe HP, riwayat transaksi shift berjalan, serta cetak ulang & download struk PNG. |
| **Manajemen Shift** | Buka toko (uang modal laci), guard otomatis jika shift kemarin belum ditutup, tutup toko dengan hitung selisih kas (*Pas / Lebih / Kurang*), backup shift Excel, dan rekap riwayat shift di Admin. |
| **Produk & Kategori** | Tambah/edit/soft-delete produk (riwayat laporan tetap utuh), kelola kategori & flag *Catat Tipe HP*, lihat/hapus log tipe HP produk, impor massal via CSV (contoh tersedia di [dummy-produk-konter.csv](dummy-produk-konter.csv)), serta ekspor stok ke `.xlsx`. |
| **Daftar & Laporan Transaksi** | Menu terpisah untuk **Daftar Transaksi** (cari, urutkan, detail, cetak/download, refund otomatis kembalikan stok) dan **Laporan Transaksi** (preview summary omset, laba, Tunai/QRIS, rekap per kategori, preview item terjual, filter tanggal & kategori, serta **Ekspor Excel multi-tab** yang otomatis membuat tab tersendiri untuk tiap kategori). |
| **Pengaturan & Auto-Update** | Atur nama konter, alamat, nomor WA, footer struk, batas stok menipis, mode printer ESC/POS (`58mm` / `80mm`), jadwal Auto-Backup `.db`, serta cek & pasang pembaruan aplikasi lengkap dengan changelog langsung dari dalam program. |

---

## Cara Install & Mulai Pakai (Windows)

1. Buka halaman [**Releases**](https://github.com/engguh01/konter-pos/releases/latest) di repositori ini.
2. Unduh installer Windows terbaru (`.exe` atau `.msi`) lalu jalankan seperti biasa.
3. Login menggunakan akun bawaan:
   - **Admin:** `admin` / `admin123`
   - **Kasir:** `kasir` / `kasir`
4. Masuk ke **Admin → Pengaturan** untuk mengisi identitas konter, memilih printer thermal, dan mengaktifkan Auto-Backup. Ganti password bawaan di menu **Pengguna**.

### Update Aplikasi Otomatis
Saat ada versi baru dan PC tersambung ke internet, cukup klik **Cek Update Sekarang** di **Admin → Pengaturan** (atau ikon awan di header POS Kasir). Aplikasi akan menampilkan catatan perubahan (*changelog*), mengunduh pembaruan (~7 MB), dan restart otomatis — **seluruh data produk, shift, dan transaksi SQLite tetap aman**.

---

## Untuk Developer

### Preview Cepat di Browser (tanpa build Rust)
Database otomatis menggunakan fallback IndexedDB saat dibuka di browser biasa:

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

---

## Lisensi

Proyek ini dilisensikan di bawah [**GNU General Public License v3.0 (GPLv3)**](LICENSE) — Copyright © 2026 [engguh01](https://github.com/engguh01).

Anda bebas menggunakan, mempelajari, memodifikasi, dan membagikan aplikasi ini secara gratis. Setiap modifikasi atau distribusi ulang **wajib** menyertakan kode sumber lengkapnya di bawah lisensi GPLv3 yang sama (tidak diperbolehkan dijadikan produk tertutup / *closed-source*). Aset merek, logo (`logo.png`), dan animasi splash (`gesanika-splash.json`) tetap menjadi hak milik pemilik repositori.
