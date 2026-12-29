<p align="center">
  <img src="logo.png" alt="Konter POS" width="96" />
</p>

<h1 align="center">Konter POS</h1>

<p align="center">
  <strong>Aplikasi Kasir & Manajemen Stok Full Offline untuk Konter HP</strong><br/>
  Dirancang khusus untuk operasional harian jualan <em>Voucher Data, Tempered Glass (TG), Hydrogel, Kartu Perdana, dan Aksesoris</em> — lengkap dengan akses <strong>HP via WiFi lokal (LAN)</strong>.
</p>

<p align="center">
  <a href="https://gesanika.github.io/konter-pos/">
    <img src="https://img.shields.io/badge/Live%20Demo-Coba%20Sekarang-FF6B00?style=flat-square&logo=githubpages&logoColor=white" alt="Live Demo" />
  </a>
  <a href="https://github.com/gesanika/konter-pos/releases/latest">
    <img src="https://img.shields.io/github/v/release/gesanika/konter-pos?style=flat-square&color=0F2744&label=Release" alt="Latest Release" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%2B%20Mobile%20LAN-0F2744?style=flat-square&logo=windows" alt="Windows + Mobile LAN" />
  <img src="https://img.shields.io/badge/Engine-Tauri%202%20%2B%20SQLite-0F2744?style=flat-square" alt="Tauri 2 + SQLite" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Offline-198754?style=flat-square" alt="100% Offline" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-GPLv3-0F2744?style=flat-square" alt="GPLv3 License" />
  </a>
</p>

<p align="center">
  <a href="https://gesanika.github.io/konter-pos/"><strong>Live Demo</strong></a> •
  <a href="https://github.com/gesanika/konter-pos/releases/latest">Download Installer</a> •
  <a href="#tampilan-aplikasi">Tampilan Aplikasi</a> •
  <a href="#fitur-utama">Fitur Utama</a> •
  <a href="#akses-dari-hp-wifi--lan">Akses Mobile (LAN)</a> •
  <a href="#cara-install--mulai-pakai-windows">Cara Install</a> •
  <a href="#untuk-developer">Developer</a>
</p>

---

Dibangun dengan **Tauri 2 + Rust + SQLite lokal** sehingga langsung menjadi aplikasi desktop Windows (`.exe` / `.msi`) yang ringan, tanpa perlu internet, tanpa XAMPP/MySQL, nyaman dijalankan di laptop kasir standar (`1366×768`), dan bisa langsung diakses dari **HP di WiFi yang sama** lewat server LAN bawaan.

## Tampilan Aplikasi

### POS Kasir (Desktop & Mobile)
Filter chip kategori, pencarian nama/barcode/tipe HP, catatan tipe HP khusus TG & Hydrogel, tombol **Kas Keluar**, serta tombol pecahan cepat (`Pas`, `10rb`, `20rb`, `50rb`, `100rb`).

<table>
  <tr>
    <td width="72%" align="center">
      <img src="docs/screenshots/02-pos-kasir.png" alt="Layar POS Kasir Desktop" />
      <br/><sub><b>POS Kasir Desktop</b> — Optimal di layar 1366×768 hingga Full HD</sub>
    </td>
    <td width="28%" align="center">
      <img src="docs/screenshots/06-mobile-pos.png" alt="Layar POS Kasir Mobile" />
      <br/><sub><b>POS Kasir Mobile (LAN)</b> — Touch-friendly & siap Add to Home Screen</sub>
    </td>
  </tr>
</table>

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
      <br/><sub><b>Pengaturan</b> — Server LAN HP, Printer 58mm/80mm, Auto-Backup & Update</sub>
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
- **Kas Keluar (Pengeluaran Kas Laci) praktis.** Ambil uang dari laci buat bayar paket COD, token listrik, atau lakban? Cukup klik **Kas Keluar** di POS, isi **Nominal + Keterangan** — otomatis memotong *Uang Diharapkan* saat Tutup Toko agar selisih kas tetap pas dan tercatat rapi di Detail Shift & Laporan Excel.
- **Bisa dibuka bareng dari HP di WiFi yang sama.** Aplikasi PC sudah dilengkapi server LAN built-in (tanpa install XAMPP/Node). Aktifkan switch di Pengaturan, scan **QR Code** pakai HP, langsung bisa transaksi kasir, pantau omset, dan cetak struk dari HP secara real-time ke database PC.
- **Cetak struk thermal 58mm & 80mm tanpa popup — dari PC maupun HP.** Mendukung **Direct Print ESC/POS** langsung ke printer thermal Windows, opsi **cetak 2 rangkap (Original + Copy) dengan jeda 3 detik**, kontrol **Cash Drawer RJ11**, serta pilihan cetak dari HP ke **Printer PC via LAN** atau **Bluetooth HP via RawBT Android**.
- **Harga modal opsional & data aman di 1 file SQLite (`.db`).** Modal boleh dikosongkan dan tetap otomatis menghitung estimasi laba untuk barang yang modalnya terisi. Tersedia backup/restore 1-klik serta **Auto-Backup terjadwal** (Harian, Setiap 6 Jam, atau otomatis saat Tutup Toko) dengan rotasi hapus otomatis file lama.

---

## Fitur Utama

| Modul | Kemampuan |
|---|---|
| **POS Kasir** | Keranjang belanja, diskon (`Rp` / `%`), pembayaran **Tunai & QRIS**, tombol uang cepat (`Pas`, `10rb`–`100rb`), filter chip kategori, pencarian nama/barcode/tipe HP, catatan tipe HP, tombol **Kas Keluar**, riwayat transaksi shift berjalan, serta cetak ulang & download struk PNG. |
| **Akses Mobile (WiFi / LAN)** | Server HTTP + SQLite WAL bawaan di aplikasi PC, QR Code offline untuk akses instan dari browser HP, sinkronisasi waktu otomatis dengan PC, full akses Kasir & Admin, serta UI mobile responsif siap *Add to Home Screen*. |
| **Cetak Struk PC & HP** | Direct Print **ESC/POS 58mm & 80mm** tanpa popup di Windows, cetak 2 rangkap (*Original + Copy*) dengan **jeda 3 detik**, Cash Drawer RJ11, simpan struk PNG, serta mode cetak khusus HP (**Printer PC via LAN**, **Bluetooth HP via RawBT Android**, atau **Dialog Browser HP**). |
| **Manajemen Shift & Kas Keluar** | Buka toko (uang modal laci), guard otomatis jika shift kemarin belum ditutup, catat **Kas Keluar** (*Nominal + Keterangan*) yang otomatis memotong *Uang Diharapkan*, tutup toko dengan hitung selisih kas (*Pas / Lebih / Kurang*), backup shift Excel, dan rekap shift di Admin. |
| **Produk & Kategori** | Tambah/edit/soft-delete produk (riwayat laporan tetap utuh), kelola kategori & flag *Catat Tipe HP*, lihat/hapus log tipe HP produk, impor massal via CSV (contoh di [dummy-produk-konter.csv](dummy-produk-konter.csv)), serta ekspor stok ke `.xlsx`. |
| **Daftar & Laporan Transaksi** | Menu terpisah untuk **Daftar Transaksi** (cari, urutkan, detail, cetak/download, refund otomatis kembalikan stok) dan **Laporan Transaksi** (preview summary omset, laba, Tunai/QRIS, rekap per kategori, daftar pengeluaran kas, preview item terjual, serta **Ekspor Excel multi-tab** otomatis per kategori + tab `Pengeluaran Kas`). |
| **Pengaturan & Auto-Update** | Identitas konter & footer struk, batas stok menipis, printer ESC/POS (`58mm` / `80mm`), server LAN + QR Code, Auto-Backup `.db` terjadwal, splash screen animasi Lottie 60fps, serta cek & pasang pembaruan aplikasi beserta changelog langsung dari dalam program. |

---

## Akses dari HP (WiFi / LAN)

1. Buka **Admin → Pengaturan → Akses HP / Jaringan Lokal (LAN)** di PC Windows.
2. Aktifkan switch **Aktifkan Akses dari HP (WiFi Sama)** *(jika muncul popup Windows Firewall pertama kali, klik **Allow**)*.
3. Scan **QR Code** yang muncul pakai kamera HP (pastikan HP & PC terhubung ke WiFi yang sama).
4. *(Opsional)* Di browser HP, pilih **Tambahkan ke Layar Utama (Add to Home Screen)** agar tampil full-screen seperti aplikasi native.
5. Untuk cetak struk dari HP, klik ikon **Printer** di header POS (atau di **Admin → Pengaturan**) lalu pilih:
   - **Cetak ke Printer PC (via WiFi/LAN)** — langsung keluar di printer thermal kasir PC.
   - **Bluetooth HP (via RawBT Android)** — cetak langsung ke printer Bluetooth yang terhubung di HP Android (pasang aplikasi gratis *RawBT* di Play Store).
   - **Dialog Print Browser HP**.

---

## Cara Install & Mulai Pakai (Windows)

1. Buka halaman [**Releases**](https://github.com/gesanika/konter-pos/releases/latest) di repositori ini.
2. Unduh installer Windows terbaru (`.exe` atau `.msi`) lalu jalankan seperti biasa.
3. Login menggunakan akun bawaan:
   - **Admin:** `admin` / `admin123`
   - **Kasir:** `kasir` / `kasir`
4. Masuk ke **Admin → Pengaturan** untuk mengisi identitas konter, memilih printer thermal, dan mengaktifkan Auto-Backup / Akses LAN. Ganti password bawaan di menu **Pengguna**.

### Update Aplikasi Otomatis
Saat ada versi baru dan PC tersambung ke internet, cukup klik **Cek Update Sekarang** di **Admin → Pengaturan** (atau ikon awan di header POS Kasir). Aplikasi akan menampilkan catatan perubahan (*changelog*), mengunduh pembaruan, dan restart otomatis — **seluruh data produk, shift, pengeluaran kas, dan transaksi SQLite tetap aman**.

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

Proyek ini dilisensikan di bawah [**GNU General Public License v3.0 (GPLv3)**](LICENSE) — Copyright © 2026 [gesanika](https://github.com/gesanika).

Anda bebas menggunakan, mempelajari, memodifikasi, dan membagikan aplikasi ini secara gratis. Setiap modifikasi atau distribusi ulang **wajib** menyertakan kode sumber lengkapnya di bawah lisensi GPLv3 yang sama (tidak diperbolehkan dijadikan produk tertutup / *closed-source*). Aset merek, logo (`logo.png`), dan animasi splash (`gesanika-splash.json`) tetap menjadi hak milik pemilik repositori.
