<p align="center">
  <img src="logo.png" alt="Konter POS" width="96" />
</p>

<h1 align="center">Konter POS</h1>

<p align="center">
  <strong>Aplikasi Kasir & Stok Full Offline untuk Konter HP</strong><br/>
  Dibuat khusus untuk jualan harian <em>Voucher Data, Tempered Glass (TG), Hydrogel, Kartu Perdana, dan Aksesoris</em>. Bisa langsung dibuka bareng dari <strong>HP atau Tablet lewat WiFi lokal (LAN)</strong>.
</p>

<p align="center">
  <a href="https://gesanika.github.io/konter-pos/">
    <img src="https://img.shields.io/badge/LIVE%20DEMO-Coba%20Sekarang%20di%20Browser-FF6B00?style=for-the-badge&logo=githubpages&logoColor=white" alt="Coba Live Demo" />
  </a>
  <a href="https://github.com/gesanika/konter-pos/releases/latest">
    <img src="https://img.shields.io/github/v/release/gesanika/konter-pos?style=for-the-badge&color=0F2744&label=Download%20Windows" alt="Latest Release" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20%2B%20Mobile%20LAN-0F2744?style=flat-square&logo=windows" alt="Windows + Mobile LAN" />
  <img src="https://img.shields.io/badge/Engine-Tauri%202%20%2B%20SQLite-0F2744?style=flat-square&logo=sqlite&logoColor=white" alt="Tauri 2 + SQLite" />
  <img src="https://img.shields.io/badge/Mode-100%25%20Offline-198754?style=flat-square" alt="100% Offline" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-GPLv3-0F2744?style=flat-square" alt="GPLv3 License" />
  </a>
</p>

<p align="center">
  <a href="#coba-live-demo">Live Demo</a> •
  <a href="#tampilan-aplikasi">Tampilan</a> •
  <a href="#spesifikasi-minimal">Spek Minimal</a> •
  <a href="#fitur-utama">Fitur Utama</a> •
  <a href="#tutorial-lengkap-setup--mode-lan-hptablet">Tutorial Setup & LAN</a> •
  <a href="#untuk-developer">Developer</a>
</p>

---

> ### Coba Live Demo Dulu (Tanpa Install!)
> Mau lihat tampilan dan alurnya sebelum pasang di PC konter? Langsung buka versi **Live Demo** lewat browser PC atau HP:
>
> **👉 [https://gesanika.github.io/konter-pos/](https://gesanika.github.io/konter-pos/)**
>
> - **Login Kasir:** `kasir` / `kasir`
> - **Login Admin:** `admin` / `admin123`
> - Di dalam demo sudah ada data contoh produk konter, shift aktif, transaksi 7 hari terakhir, log tipe HP, dan contoh Kas Keluar. Silakan coba transaksi atau ekspor laporan sepuasnya (datanya cuma tersimpan di browser Anda sendiri).

---

Konter POS dibangun pakai **Tauri 2 + Rust + SQLite lokal**. Hasilnya langsung berupa aplikasi desktop Windows (`.exe` / `.msi`) yang ringan, jalan 100% tanpa internet, nggak perlu install XAMPP atau MySQL, pas di layar laptop kasir (`1366x768`), dan sudah punya server LAN bawaan biar bisa diakses dari **HP atau Tablet** di WiFi yang sama.

## Tampilan Aplikasi

### POS Kasir (Desktop & Mobile)
Ada filter chip kategori, pencarian nama/barcode/tipe HP, kolom catatan tipe HP untuk TG & Hydrogel, tombol **Kas Keluar**, shortcut keyboard (`F2`, `F8`, `F9`), dan tombol uang cepat (`Pas`, `10rb`, `20rb`, `50rb`, `100rb`).

<table>
  <tr>
    <td width="72%" align="center">
      <img src="docs/screenshots/02-pos-kasir.png" alt="Layar POS Kasir Desktop" />
      <br/><sub><b>POS Kasir Desktop</b> (nyaman di layar 1366x768 sampai Full HD)</sub>
    </td>
    <td width="28%" align="center">
      <img src="docs/screenshots/06-mobile-pos.png" alt="Layar POS Kasir Mobile" />
      <br/><sub><b>POS Kasir Mobile (LAN)</b> (siap Add to Home Screen)</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/03-admin-dashboard.png" alt="Dashboard Admin" />
      <br/><sub><b>Dashboard Admin:</b> Omset, Estimasi Laba, Grafik 7 Hari & Stok Menipis</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/04-admin-laporan.png" alt="Laporan Transaksi" />
      <br/><sub><b>Laporan Transaksi:</b> Preview Summary, Rekap Kategori & Ekspor XLS</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/05-admin-pengaturan.png" alt="Pengaturan Konter" />
      <br/><sub><b>Pengaturan:</b> Server LAN HP, Printer 58mm/80mm, Auto-Backup & Update</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/01-login.png" alt="Halaman Login" />
      <br/><sub><b>Halaman Login:</b> Akses terpisah untuk Kasir & Admin</sub>
    </td>
  </tr>
</table>

---

## Spesifikasi Minimal

Aplikasinya dibuat ringan supaya tetap lancar di PC kasir lama maupun laptop standar:

| Komponen | PC / Laptop Kasir (Host Utama) | HP / Tablet (Akses via Mode LAN) |
|---|---|---|
| **Sistem Operasi** | Windows 10 / Windows 11 (64-bit) | Android 8+ atau iOS 14+ |
| **Prosesor (CPU)** | Dual-Core (Intel Celeron / Pentium / Core i3 atau setara) | Bebas (HP/tablet standar) |
| **RAM** | Minimal **2 GB** *(disarankan 4 GB)* | Minimal **2 GB** |
| **Penyimpanan** | Minimal **100 MB** ruang kosong | 0 MB *(cukup buka dari browser, tanpa install)* |
| **Resolusi Layar** | Minimal **1280x720** *(paling pas di 1366x768 ke atas)* | Semua ukuran layar HP & Tablet |
| **Runtime / Browser** | Microsoft Edge WebView2 *(sudah bawaan di Windows 10/11)* | Chrome, Edge, atau Safari |
| **Koneksi** | **100% Offline** *(WiFi cuma butuh untuk akses HP atau cek update)* | Harus di **WiFi yang sama** dengan PC Host |
| **Perangkat Tambahan** | Printer Thermal 58mm/80mm (USB/Bluetooth), Cash Drawer RJ11, USB Barcode Scanner | Printer Bluetooth + aplikasi **RawBT** *(Android)*, atau numpang cetak ke printer PC |

---

## Kenapa Dibuat Khusus untuk Konter HP?

Kerjaan harian di konter HP agak beda dari toko kelontong biasa:

- **Persamaan TG & Hydrogel nggak perlu dikarang dari awal.** Waktu kasir jual produk berkategori *Tempered Glass* atau *Hydrogel*, ada kolom kecil opsional buat nulis tipe HP yang baru dipasang (misalnya `Redmi Note 12`). Catatan itu otomatis masuk ke log produk. Besok-besok ada pembeli cari TG buat `Redmi Note 12`, kasir tinggal ketik tipe HP-nya di kolom cari, produk yang pernah terpasang langsung muncul lengkap dengan jumlah pemasangannya.
- **Kas Keluar (Pengeluaran Kas Laci) tinggal catat.** Ambil uang laci buat bayar paket COD, token listrik, atau beli lakban? Klik **Kas Keluar** di POS, ketik **Nominal + Keterangan**. Nanti waktu Tutup Toko, uang yang diharapkan otomatis terpotong biar selisih kas tetap pas dan ikut tercetak di struk shift.
- **Restok Cepat & Kartu Stok.** Habis kulakan voucher 50 pcs? Nggak usah hitung manual `stok lama + baru` di halaman edit. Klik tombol **`±`** di baris produk, tinggal pencet `+5`, `+10`, `+20`, `+50`, atau `+100` (bisa juga angka minus untuk koreksi stok). Semua pergerakan stok dari restok, penjualan, refund, sampai koreksi otomatis tercatat di **Kartu Stok**.
- **Bisa dibuka bareng dari HP atau Tablet lewat WiFi konter.** Di dalam aplikasi PC sudah tertanam server LAN (nggak perlu install XAMPP/Node). Tinggal nyalakan switch di Pengaturan lalu scan **QR Code** pakai HP. Semua transaksi, stok, dan laporan langsung sinkron real-time ke database PC.
- **Cetak struk thermal 58mm & 80mm tanpa popup, dari PC maupun HP.** Sudah mendukung **Direct Print ESC/POS** langsung ke printer Windows, cetak **2 rangkap (Original + Copy) dengan jeda 3 detik** supaya kasir sempat menyobek struk pertama, **Cetak Struk Rekap Tutup Shift**, buka laci kasir RJ11, simpan struk PNG, sampai cetak dari HP ke **Printer PC via LAN** atau **Bluetooth HP via RawBT Android**.

---

## Fitur Utama

| Modul | Kemampuan |
|---|---|
| **POS Kasir** | Keranjang belanja, diskon (`Rp` / `%`), bayar **Tunai & QRIS**, tombol uang cepat (`Pas`, `10rb` sampai `100rb`), **shortcut keyboard** (`F2` Cari, `F8` Bayar, `Enter` Bayar, `F9` Cetak, `Esc` Tutup), filter kategori, pencarian nama/barcode/tipe HP, catatan tipe HP, tombol **Kas Keluar**, riwayat transaksi shift berjalan, serta cetak ulang & download struk PNG. |
| **Akses Mobile (WiFi / LAN)** | Server HTTP + SQLite WAL bawaan di aplikasi PC, **QR Code offline** untuk buka langsung di browser HP/Tablet, jam HP otomatis sinkron ke PC, full akses Kasir & Admin, plus tampilan mobile yang siap dijadikan shortcut *Add to Home Screen*. |
| **Cetak Struk PC & HP** | Direct Print **ESC/POS 58mm & 80mm** tanpa popup di Windows, cetak 2 rangkap (*Original + Copy*) dengan **jeda 3 detik**, **Cetak Struk Rekap Tutup Shift**, Cash Drawer RJ11, simpan struk PNG, dan pilihan printer khusus HP (**Printer PC via LAN**, **Bluetooth HP via RawBT Android**, atau **Dialog Browser HP**). |
| **Shift & Kas Keluar** | Buka toko (input modal laci), peringatan otomatis kalau shift kemarin lupa ditutup, catat **Kas Keluar** (*Nominal + Keterangan*) yang langsung memotong *Uang Diharapkan*, tutup toko dengan hitung selisih kas (*Pas / Lebih / Kurang*), **Cetak Struk Shift**, backup shift Excel, dan rekap shift di Admin. |
| **Produk, Restok & Kartu Stok** | Tambah/edit/soft-delete produk (riwayat laporan tetap aman), **Restok Cepat (`±`)** pakai tombol cepat & **Riwayat Kartu Stok**, atur kategori & flag *Catat Tipe HP*, kelola log tipe HP produk, impor massal CSV (contoh ada di [dummy-produk-konter.csv](dummy-produk-konter.csv)), dan ekspor stok ke `.xlsx`. |
| **Daftar & Laporan Transaksi** | Menu terpisah untuk **Daftar Transaksi** (cari, urutkan, lihat detail, cetak/download, refund otomatis kembalikan stok) dan **Laporan Transaksi** (preview ringkasan omset, laba, Tunai/QRIS, rekap per kategori, daftar kas keluar, preview item terjual, serta **Ekspor Excel multi-tab** yang otomatis bikin tab sendiri per kategori + tab `Pengeluaran Kas`). |
| **Pengaturan & Auto-Update** | Ubah nama konter, alamat, nomor WA, footer struk, batas stok menipis, printer ESC/POS (`58mm` / `80mm`), server LAN + QR Code, Auto-Backup `.db` terjadwal (Harian / 6 Jam / Tutup Toko), splash screen animasi Lottie 60fps, serta cek & pasang update aplikasi lengkap dengan changelog langsung dari dalam program. |

---

## Tutorial Lengkap Setup & Mode LAN (HP/Tablet)

Ikuti langkah ini dari awal sampai aplikasi siap jalan di PC dan bisa diakses bareng dari HP atau Tablet:

### 1. Download & Install di PC Windows
1. Buka halaman [**Releases Terbaru**](https://github.com/gesanika/konter-pos/releases/latest) lalu download file installer **`.exe`** (NSIS) atau **`.msi`**.
2. Jalankan installer seperti biasa. Kalau muncul peringatan *Windows protected your PC (SmartScreen)*, klik **More info** lalu pilih **Run anyway**.
3. Setelah selesai, buka **Konter POS** dari Desktop atau Start Menu.

### 2. Login Awal & Ganti Password
1. Masuk ke tab **Admin** pakai akun bawaan:
   - **Username:** `admin`
   - **Password:** `admin123`
   *(Akun kasir bawaan: `kasir` / `kasir`)*
2. Langsung buka menu **Pengguna**, lalu ganti password `admin` dan `kasir` demi keamanan. Anda juga bisa tambah akun kasir baru kalau karyawannya lebih dari satu.

### 3. Atur Info Konter, Printer Thermal & Auto-Backup
Buka menu **Pengaturan**:
1. **Identitas Konter & Struk:** Isi Nama Konter, Alamat, No. HP/WA, dan teks Footer Struk.
2. **Printer Thermal:**
   - Ubah **Mode Cetak** ke `Direct Print ESC/POS (Tanpa Popup)` biar klik cetak langsung keluar kertas.
   - Pilih **Ukuran Kertas** (`58mm` atau `80mm`) dan pilih nama printer Windows yang dipakai (klik tombol refresh kalau printer baru dicolok).
   - Centang **Cetak 2 rangkap (Original + Copy)** kalau mau cetak 2 kali dengan jeda 3 detik, dan centang **Cash Drawer RJ11** kalau pakai laci kasir otomatis.
   - Klik **Simpan Pengaturan**, lalu coba klik **Tes Cetak ESC/POS** untuk memastikan hasilnya sudah pas.
3. **Auto-Backup Database (Sangat Disarankan):**
   - Nyalakan switch **Aktifkan Auto-Backup Otomatis**, klik **Pilih** lalu arahkan ke folder aman (misalnya `D:\Backup-Konter-POS`, flashdisk, atau folder Google Drive Sync).
   - Pilih jadwalnya (`Harian`, `Setiap 6 Jam`, atau `Setiap Tutup Toko`) lalu klik **Simpan Jadwal**.

### 4. Masukkan Daftar Produk
1. Buka menu **Produk** lalu klik **Tambah Produk** untuk input satu per satu (harga modal & barcode boleh dikosongkan).
2. Kalau barangnya banyak, buka menu **Impor CSV** untuk unggah massal sekaligus (contoh formatnya ada di [dummy-produk-konter.csv](dummy-produk-konter.csv)).
3. Lain kali habis kulakan, tinggal klik tombol hijau **`±`** di baris produk untuk nambah stok cepat tanpa perlu edit manual.

### 5. Nyalakan Mode LAN untuk Akses via HP / Tablet
Supaya kasir atau pemilik konter bisa buka Konter POS dari HP/Tablet secara real-time ke database PC:

1. **Sambungkan PC dan HP/Tablet ke WiFi yang sama.**
   *(Di Windows, pastikan profil WiFi-nya adalah **Private network**: buka Settings -> Network & internet -> Wi-Fi -> klik jaringan WiFi Anda -> pilih **Private network**.)*
2. Di aplikasi PC, buka **Admin -> Pengaturan**, lalu lihat kartu **Akses HP / Jaringan Lokal (LAN)**.
3. Nyalakan switch **Aktifkan Akses dari HP (WiFi Sama)** *(port bawaan `8787` biasanya sudah langsung jalan; klik **Terapkan** kalau Anda ganti nomor port)*.
4. Saat pertama kali menyalakan, Windows Defender Firewall biasanya memunculkan popup izin. Centang **Private networks** lalu klik **Allow access** *(cukup sekali saja)*.
5. Kotak hijau **Server LAN Aktif** akan muncul bersama alamat IP (contoh: `http://192.168.1.15:8787`) dan **QR Code**.
6. **Buka dari HP / Tablet:**
   - Scan **QR Code** pakai kamera HP/Tablet, atau ketik alamat `http://192.168.x.x:8787` di Chrome/Safari.
   - Login seperti biasa (Kasir atau Admin). Semua transaksi, stok, shift, dan kas keluar langsung nyambung ke database PC.
   - **Biar makin enak dipakai seperti aplikasi:** di Chrome Android tekan tombol **`⋮`** lalu pilih **Tambahkan ke layar utama (Add to Home Screen)** *(di Safari iOS: tekan Share lalu pilih **Add to Home Screen**)*.
7. **Pilih Printer di HP / Tablet:**
   - Di halaman POS HP, ketuk ikon **Printer** di pojok atas (atau lewat *Admin -> Pengaturan -> Mode Cetak dari HP*), lalu pilih sesuai kebutuhan:
     - **Cetak ke Printer PC (via WiFi/LAN):** paling praktis, klik cetak di HP langsung keluar dari printer thermal yang colok di PC kasir.
     - **Bluetooth HP (via RawBT Android):** kalau mau cetak langsung ke printer Bluetooth yang terhubung ke HP Android. Cukup install aplikasi gratis **RawBT** dari Play Store lalu sambungkan printer Bluetooth-nya sekali saja.
     - **Dialog Print Browser HP.**

> **Kalau HP belum bisa membuka link LAN, cek 3 hal ini:**
> - Aplikasi **Konter POS di PC harus tetap terbuka** karena PC yang jadi servernya.
> - Pastikan HP tidak sedang memakai data seluler atau VPN, dan benar-benar di WiFi yang sama dengan PC.
> - Pastikan profil WiFi di Windows sudah **Private network** dan Windows Firewall mengizinkan `Konter POS` (port `8787`).

### 6. Alur Pakai Harian & Update Aplikasi
1. Pagi hari klik **Buka Toko** dan masukkan uang modal awal di laci.
2. Layani transaksi di **POS Kasir** *(di PC bisa pakai shortcut `F2` Cari -> `Enter` -> `F8` Bayar -> `F9` Cetak)*. Kalau ada pengeluaran dari laci (COD, listrik, dll.), langsung catat di tombol **Kas Keluar**.
3. Malam hari klik **Tutup Toko**, hitung uang fisik di laci, lalu klik **Cetak Struk Shift** (buat dilipat bareng uang setoran) atau **Download Backup XLS**.
4. **Update Aplikasi:** Kalau ada versi baru dan PC sedang terhubung internet, cukup klik **Cek Update Sekarang** di **Admin -> Pengaturan** (atau ikon awan di header POS). Aplikasi akan mengunduh pembaruan dan restart otomatis tanpa menghapus data yang sudah ada.

---

## Untuk Developer

### Preview Cepat di Browser (tanpa build Rust)
Database otomatis fallback ke IndexedDB saat dibuka di browser biasa:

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

Proyek ini dirilis dengan lisensi [**GNU General Public License v3.0 (GPLv3)**](LICENSE). Copyright © 2026 [gesanika](https://github.com/gesanika).

Anda bebas memakai, mempelajari, memodifikasi, dan membagikan aplikasi ini secara gratis. Setiap modifikasi atau distribusi ulang **wajib** menyertakan kode sumber lengkapnya di bawah lisensi GPLv3 yang sama (tidak boleh dijadikan produk tertutup / *closed-source*). Aset merek, logo (`logo.png`), dan animasi splash (`gesanika-splash.json`) tetap menjadi hak milik pemilik repositori.
