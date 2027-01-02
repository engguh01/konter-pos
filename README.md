<p align="center">
  <img src="logo.png" alt="Konter POS" width="96" />
</p>

<h1 align="center">Konter POS</h1>

<p align="center">
  <strong>Aplikasi Kasir & Manajemen Stok Full Offline untuk Konter HP</strong><br/>
  Dirancang khusus untuk operasional harian jualan <em>Voucher Data, Tempered Glass (TG), Hydrogel, Kartu Perdana, dan Aksesoris</em> — lengkap dengan akses <strong>HP & Tablet via WiFi lokal (LAN)</strong>.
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
  <img src="https://img.shields.io/badge/Engine-Tauri%202%20%2B%20SQLite-0F2744?style=flat-square" alt="Tauri 2 + SQLite" />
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

> ### Coba Live Demo (Tanpa Install!)
> Penasaran seperti apa alurnya sebelum install di PC konter? Langsung coba **Live Demo interaktif** di browser PC maupun HP:
>
> **👉 [https://gesanika.github.io/konter-pos/](https://gesanika.github.io/konter-pos/)**
>
> - **Login Kasir:** `kasir` / `kasir`
> - **Login Admin:** `admin` / `admin123`
> - Sudah otomatis terisi data contoh produk konter, shift aktif, transaksi 7 hari terakhir, log tipe HP, dan Kas Keluar — bebas diutak-atik (data tersimpan di browser Anda sendiri).

---

Dibangun dengan **Tauri 2 + Rust + SQLite lokal** sehingga langsung menjadi aplikasi desktop Windows (`.exe` / `.msi`) yang ringan, tanpa perlu internet, tanpa XAMPP/MySQL, nyaman dijalankan di laptop kasir standar (`1366×768`), dan bisa langsung diakses dari **HP atau Tablet di WiFi yang sama** lewat server LAN bawaan.

## Tampilan Aplikasi

### POS Kasir (Desktop & Mobile)
Filter chip kategori, pencarian nama/barcode/tipe HP, catatan tipe HP khusus TG & Hydrogel, tombol **Kas Keluar**, shortcut keyboard (`F2`, `F8`, `F9`), serta tombol pecahan cepat (`Pas`, `10rb`, `20rb`, `50rb`, `100rb`).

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

## Spesifikasi Minimal

Konter POS dirancang ringan agar tetap lancar di komputer kasir lawas maupun laptop harian:

| Komponen | PC / Laptop Kasir (Host Utama) | HP / Tablet (Akses via Mode LAN) |
|---|---|---|
| **Sistem Operasi** | Windows 10 / Windows 11 (64-bit) | Android 8+ atau iOS 14+ |
| **Prosesor (CPU)** | Dual-Core (Intel Celeron / Pentium / Core i3 atau setara) | Bebas (smartphone/tablet standar) |
| **RAM** | Minimal **2 GB** *(rekomendasi 4 GB)* | Minimal **2 GB** |
| **Penyimpanan** | Minimal **100 MB** ruang kosong | 0 MB *(buka lewat browser, tanpa install)* |
| **Resolusi Layar** | Minimal **1280×720** *(optimal di 1366×768 ke atas)* | Semua ukuran layar HP & Tablet |
| **Browser / Runtime** | Microsoft Edge WebView2 *(sudah terpasang bawaan di Windows 10/11)* | Chrome, Edge, atau Safari |
| **Jaringan** | **100% Offline** *(WiFi/LAN hanya perlu jika ingin akses dari HP atau cek update)* | Terhubung ke **WiFi yang sama** dengan PC Host |
| **Perangkat Opsional** | Printer Thermal 58mm/80mm (USB/Bluetooth), Cash Drawer RJ11, USB Barcode Scanner | Printer Thermal Bluetooth + app **RawBT** *(khusus Android)*, atau cetak lewat printer PC |

---

## Kenapa Dibuat Khusus untuk Konter HP?

- **Persamaan TG & Hydrogel tercatat otomatis dari transaksi nyata.** Saat kasir menjual produk *Tempered Glass* atau *Hydrogel*, ada kolom opsional untuk menulis tipe HP yang dipasang (mis. `Redmi Note 12`). Catatan itu otomatis menjadi log produk — lain kali ada pembeli mencari TG untuk `Redmi Note 12`, kasir cukup ketik tipe HP-nya di pencarian dan produk yang pernah terpasang langsung muncul lengkap dengan jumlah pemasangannya.
- **Kas Keluar (Pengeluaran Kas Laci) praktis.** Ambil uang laci untuk bayar paket COD, token listrik, atau lakban? Klik **Kas Keluar** di POS, isi **Nominal + Keterangan** — otomatis memotong *Uang Diharapkan* saat Tutup Toko agar selisih kas tetap pas dan tercetak di struk shift.
- **Restok Cepat & Kartu Stok.** Kulakan voucher 50 pcs? Nggak perlu hitung manual `stok lama + baru` — klik tombol **`±`** di produk, pilih `+5` / `+10` / `+20` / `+50` / `+100` (atau minus untuk koreksi), dan setiap pergerakan stok (restok, jual, refund, koreksi) otomatis terekam di **Kartu Stok**.
- **Bisa dibuka bareng dari HP/Tablet di WiFi yang sama.** Server LAN bawaan langsung aktif dari dalam aplikasi PC (tanpa XAMPP/Node). Scan **QR Code**, langsung bisa transaksi kasir, pantau omset, dan cetak struk real-time ke database PC.
- **Cetak struk thermal 58mm & 80mm tanpa popup — dari PC maupun HP.** Direct Print ESC/POS Windows, cetak **2 rangkap (Original + Copy) dengan jeda 3 detik**, cetak **Struk Rekap Tutup Shift**, Cash Drawer RJ11, simpan struk PNG, serta cetak dari HP ke **Printer PC via LAN** atau **Bluetooth HP via RawBT Android**.

---

## Fitur Utama

| Modul | Kemampuan |
|---|---|
| **POS Kasir** | Keranjang belanja, diskon (`Rp` / `%`), pembayaran **Tunai & QRIS**, tombol uang cepat (`Pas`, `10rb`–`100rb`), **shortcut keyboard** (`F2` Cari, `F8` Bayar, `Enter` Bayar, `F9` Cetak, `Esc` Tutup), filter chip kategori, pencarian nama/barcode/tipe HP, catatan tipe HP, tombol **Kas Keluar**, riwayat transaksi shift berjalan, serta cetak ulang & download struk PNG. |
| **Akses Mobile (WiFi / LAN)** | Server HTTP + SQLite WAL bawaan di aplikasi PC, **QR Code offline** untuk akses instan dari browser HP/Tablet, sinkronisasi waktu otomatis dengan PC, full akses Kasir & Admin, serta UI mobile responsif siap *Add to Home Screen*. |
| **Cetak Struk PC & HP** | Direct Print **ESC/POS 58mm & 80mm** tanpa popup di Windows, cetak 2 rangkap (*Original + Copy*) dengan **jeda 3 detik**, **Cetak Struk Rekap Tutup Shift**, Cash Drawer RJ11, simpan struk PNG, serta mode cetak khusus HP (**Printer PC via LAN**, **Bluetooth HP via RawBT Android**, atau **Dialog Browser HP**). |
| **Manajemen Shift & Kas Keluar** | Buka toko (uang modal laci), guard otomatis jika shift kemarin belum ditutup, catat **Kas Keluar** (*Nominal + Keterangan*) yang otomatis memotong *Uang Diharapkan*, tutup toko dengan hitung selisih kas (*Pas / Lebih / Kurang*), **Cetak Struk Shift**, backup shift Excel, dan rekap shift di Admin. |
| **Produk, Restok & Kartu Stok** | Tambah/edit/soft-delete produk (riwayat laporan tetap utuh), **Restok Cepat (`±`)** dengan tombol `+5`–`+100` & **Riwayat Kartu Stok** otomatis, kelola kategori & flag *Catat Tipe HP*, lihat/hapus log tipe HP produk, impor massal CSV (contoh di [dummy-produk-konter.csv](dummy-produk-konter.csv)), serta ekspor stok ke `.xlsx`. |
| **Daftar & Laporan Transaksi** | Menu terpisah untuk **Daftar Transaksi** (cari, urutkan, detail, cetak/download, refund otomatis kembalikan stok) dan **Laporan Transaksi** (preview summary omset, laba, Tunai/QRIS, rekap per kategori, daftar pengeluaran kas, preview item terjual, serta **Ekspor Excel multi-tab** otomatis per kategori + tab `Pengeluaran Kas`). |
| **Pengaturan & Auto-Update** | Identitas konter & footer struk, batas stok menipis, printer ESC/POS (`58mm` / `80mm`), server LAN + QR Code, Auto-Backup `.db` terjadwal (Harian / 6 Jam / Tutup Toko), splash screen animasi Lottie 60fps, serta cek & pasang pembaruan aplikasi beserta changelog langsung dari dalam program. |

---

## Tutorial Lengkap Setup & Mode LAN (HP/Tablet)

Ikuti langkah berurutan ini dari awal sampai siap dipakai harian di PC dan HP/Tablet:

### Tahap 1 — Install di PC / Laptop Windows
1. Buka halaman [**Releases Terbaru**](https://github.com/gesanika/konter-pos/releases/latest) dan unduh file installer **`.exe`** (NSIS) atau **`.msi`**.
2. Jalankan file installer. Jika Windows menampilkan peringatan *Windows protected your PC (SmartScreen)*, klik **More info** → **Run anyway**.
3. Setelah selesai, buka **Konter POS** dari Desktop atau Start Menu.

### Tahap 2 — Login Awal & Amankan Akun
1. Masuk ke tab **Admin** menggunakan akun bawaan:
   - **Username:** `admin`
   - **Password:** `admin123`
   *(Akun kasir bawaan: `kasir` / `kasir`)*
2. Buka menu **Pengguna**, lalu **ubah password** akun `admin` dan `kasir` (Anda juga bisa menambah akun kasir baru per karyawan).

### Tahap 3 — Atur Identitas Konter, Printer Thermal & Auto-Backup
Masuk ke menu **Pengaturan**:
1. **Identitas Konter & Struk:** Isi Nama Konter, Alamat, No. HP/WA, dan teks Footer Struk.
2. **Printer Thermal:**
   - Pilih **Mode Cetak** → `Direct Print ESC/POS (Tanpa Popup)` agar cetak struk langsung keluar tanpa dialog Windows.
   - Pilih **Ukuran Kertas** (`58mm` atau `80mm`) dan pilih nama printer Windows Anda (klik tombol refresh jika printer baru dicolok).
   - Centang **Cetak 2 rangkap (Original + Copy)** jika ingin cetak rangkap dengan jeda otomatis 3 detik, dan centang **Cash Drawer RJ11** jika memakai laci kasir otomatis.
   - Klik **Simpan Pengaturan**, lalu klik **Tes Cetak ESC/POS** untuk memastikan kertas keluar rapi.
3. **Auto-Backup Database (Sangat Disarankan):**
   - Aktifkan switch **Aktifkan Auto-Backup Otomatis**, klik **Pilih** lalu arahkan ke folder aman (misalnya `D:\Backup-Konter-POS`, flashdisk, atau folder Google Drive Sync).
   - Pilih jadwal (`Harian`, `Setiap 6 Jam`, atau `Setiap Tutup Toko`) lalu klik **Simpan Jadwal**.

### Tahap 4 — Masukkan Daftar Produk
1. Buka menu **Produk** → klik **Tambah Produk** untuk input satu per satu (harga modal & barcode bersifat opsional).
2. Jika barang sudah banyak, buka menu **Impor CSV** untuk mengunggah banyak produk sekaligus (lihat format contoh di [dummy-produk-konter.csv](dummy-produk-konter.csv)).
3. Untuk menambah stok saat kulakan berikutnya, cukup klik tombol hijau **`±`** pada baris produk.

### Tahap 5 — Aktifkan Mode LAN untuk Akses via HP / Tablet
Agar kasir atau owner bisa membuka Konter POS dari HP/Tablet secara real-time ke database PC:

1. **Pastikan PC & HP/Tablet terhubung ke jaringan WiFi / Router yang sama.**
   *(Di Windows, pastikan profil WiFi diset ke **Private network** agar perangkat lain di WiFi yang sama bisa mengakses PC: Settings → Network & internet → Wi-Fi → pilih jaringan Anda → **Private network**.)*
2. Di aplikasi PC, buka **Admin → Pengaturan** → cari kartu **Akses HP / Jaringan Lokal (LAN)**.
3. Aktifkan switch **Aktifkan Akses dari HP (WiFi Sama)** *(Port bawaan `8787` biasanya sudah aman; klik **Terapkan** jika mengubah port)*.
4. Jika muncul popup **Windows Defender Firewall**, centang **Private networks** lalu klik **Allow access** *(cukup sekali saja)*.
5. Kotak hijau **Server LAN Aktif** akan muncul lengkap dengan alamat IP (mis. `http://192.168.1.15:8787`) dan **QR Code**.
6. **Buka di HP / Tablet:**
   - Scan **QR Code** pakai kamera HP/Tablet (atau ketik alamat `http://192.168.x.x:8787` di Chrome/Safari).
   - Login seperti biasa (Kasir atau Admin). Semua transaksi, stok, shift, dan kas keluar otomatis sinkron real-time dengan PC!
   - **Tips agar terasa seperti aplikasi native:** di Chrome Android klik menu **`⋮`** → **Tambahkan ke layar utama (Add to Home Screen)** *(di Safari iOS: tombol Share → **Add to Home Screen**)*.
7. **Atur Printer di HP / Tablet:**
   - Di halaman POS HP, klik ikon **Printer** di header atas (atau di *Admin → Pengaturan → Mode Cetak dari HP*), lalu pilih:
     - **Cetak ke Printer PC (via WiFi/LAN)** — paling praktis, klik cetak di HP langsung keluar di printer thermal kasir PC.
     - **Bluetooth HP (via RawBT Android)** — untuk cetak langsung ke printer Bluetooth yang terhubung ke HP Android (cukup install aplikasi gratis **RawBT** dari Play Store lalu hubungkan printer Bluetooth-nya sekali).
     - **Dialog Print Browser HP**.

> **Troubleshooting jika HP tidak bisa membuka link LAN:**
> - Pastikan aplikasi **Konter POS di PC dalam keadaan terbuka** (karena PC bertindak sebagai server).
> - Pastikan HP tidak sedang memakai data seluler / VPN dan terhubung ke WiFi yang sama dengan PC.
> - Pastikan profil jaringan WiFi di Windows adalah **Private** dan Windows Firewall mengizinkan `Konter POS` (port `8787`).

### Tahap 6 — Operasional Harian & Update Aplikasi
1. **Buka Toko** di pagi hari (masukkan uang modal awal di laci).
2. Layani transaksi di **POS Kasir** *(di PC bisa pakai shortcut `F2` Cari → `Enter` → `F8` Bayar → `F9` Cetak)*. Jika ada pengeluaran dari laci (COD, listrik, dll.), catat lewat tombol **Kas Keluar**.
3. Di akhir shift, klik **Tutup Toko** → masukkan uang fisik di laci → klik **Cetak Struk Shift** (untuk dilipat bersama uang setoran) dan/atau **Download Backup XLS**.
4. **Update Aplikasi:** Saat PC tersambung internet, klik **Cek Update Sekarang** di **Admin → Pengaturan** (atau ikon awan di header POS). Aplikasi otomatis mengunduh versi terbaru dan restart tanpa menghapus data Anda.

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
