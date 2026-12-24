# KONTER POS

Aplikasi Point of Sale (POS) dan manajemen stok **full offline** berbasis **Tauri 2 + SQLite**, khusus untuk konter HP (Voucher, Tempered Glass, Hydrogel, Aksesoris).

## Fitur Utama

* **Desktop Windows App (Tauri 2 + SQLite):** 100% offline, database tersimpan permanen di 1 file `.db` lokal (bukan cache browser), dilengkapi tombol **Backup & Restore `.db`** 1-klik.
* **Kategori Produk & Filter Cepat:** Kategori bawaan (`Voucher`, `Tempered Glass`, `Hydrogel`, `Aksesoris`, `Lainnya`) + kelola kategori di Admin & chip filter cepat di POS Kasir.
* **Log Tag Persamaan Tipe HP Otomatis (TG & Hydrogel):** Saat kasir menjual produk TG/Hydrogel, muncul kolom catatan opsional *"Tipe HP dipasang"*. Catatan ini otomatis tercatat ke log persamaan produk, sehingga saat kasir mencari tipe HP di POS, sistem menampilkan TG/Hydrogel yang pernah terpasang lengkap dengan jumlah pemakaiannya.
* **Harga Modal Opsional:** Harga modal tidak wajib diisi; jika diisi, Dashboard & Export Excel otomatis menampilkan estimasi laba.
* **Siap Barcode Scanner:** Kolom barcode/SKU opsional di produk; tekan `Enter` saat scan barcode di kolom search POS otomatis menambahkan item ke keranjang.
* **Pengaturan Konter Dinamis:** Nama konter, alamat, no. HP, footer struk, batas stok menipis, dan opsi cetak 1x/2x rangkap bisa diubah langsung dari menu Pengaturan Admin.
* **Manajemen Shift, Refund, Import CSV, Export XLS, & Struk Thermal 48mm.**

## Login Default

* **Admin:** `admin` / `admin123`
* **Kasir:** `kasir` / `kasir`

*(Segera ubah password di menu **Admin → Pengguna** setelah pertama kali login.)*

## Menjalankan Preview di Browser (Mode Dev Cepat)

Database otomatis fallback ke IndexedDB jika dibuka di browser:

```bash
cd dist
python3 -m http.server 57319
# Buka http://localhost:57319
```

## Build Installer Windows (.exe / .msi)

### Opsi 1: Otomatis via GitHub Actions (Tanpa Install Rust Lokal)
1. Buka tab **Actions** di repository GitHub ini.
2. Pilih workflow **Build Windows Installer (Tauri)** → klik **Run workflow**.
3. Setelah selesai, download artifact `konter-pos-windows-installer` (berisi installer `.exe` dan `.msi`).

### Opsi 2: Build Lokal di Windows
Prasyarat: Node.js 20+, Rust (`rustup`), dan Microsoft Visual Studio C++ Build Tools.

```bash
npm install
npm run dev    # jalankan mode desktop dev
npm run build  # build installer .exe & .msi di src-tauri/target/release/bundle/
```
