import { test, expect } from '@playwright/test';

test.describe('KONTER POS End-to-End Flow', () => {
  test('Full Admin + Kasir flow (Settings, Categories, Products, Barcode, Auto Device Log, Shift, Refund)', async ({ page }) => {
    const consoleErrors = [];
    page.on('pageerror', err => consoleErrors.push(err.message));

    // 1. Login Admin
    await page.goto('/index.html');
    await expect(page.locator('.login-logo')).toContainText('KONTER POS');

    await page.click('button[data-bs-target="#tabAdmin"]');
    await page.fill('#adminUsername', 'admin');
    await page.fill('#adminPassword', 'admin123');
    await page.click('#tabAdmin button.login-btn');
    await page.waitForURL('**/admin.html');

    // 2. Pengaturan Konter (Rebranding dinamis)
    await page.click('.admin-sidebar a[data-page="settings"]');
    await page.fill('#setStoreName', 'BERKAH CELL');
    await page.fill('#setStoreAddress', 'Jl. Sudirman No. 99');
    await page.fill('#setStorePhone', '08123456789');
    await page.click('#page-settings button:has-text("Simpan Pengaturan")');
    await expect(page.locator('.admin-sidebar .sidebar-brand')).toHaveText('BERKAH CELL');

    // 3. Produk: Tambah Voucher (dengan modal & barcode) + TG (tanpa modal) + Hydrogel
    await page.click('.admin-sidebar a[data-page="products"]');

    // Add Voucher
    await page.click('#page-products button:has-text("Tambah Produk")');
    await page.fill('#productName', 'Voucher Telkomsel 3GB');
    await page.selectOption('#productCategory', { label: 'Voucher' });
    await page.fill('#productPrice', '15000');
    await page.fill('#productCostPrice', '13500');
    await page.fill('#productStock', '20');
    await page.fill('#productBarcode', '8990011223344');
    await page.click('#productModal button:has-text("Simpan")');
    await expect(page.locator('#productsBody')).toContainText('Voucher Telkomsel 3GB');

    // Add Tempered Glass (tanpa harga modal & tanpa barcode)
    await page.click('#page-products button:has-text("Tambah Produk")');
    await page.fill('#productName', 'TG Ceramic Matte');
    await page.selectOption('#productCategory', { label: 'Tempered Glass (Catat Tipe HP)' });
    await page.fill('#productPrice', '25000');
    await page.fill('#productStock', '10');
    await page.click('#productModal button:has-text("Simpan")');
    await expect(page.locator('#productsBody')).toContainText('TG Ceramic Matte');

    // Add Hydrogel
    await page.click('#page-products button:has-text("Tambah Produk")');
    await page.fill('#productName', 'Hydrogel Clear');
    await page.selectOption('#productCategory', { label: 'Hydrogel (Catat Tipe HP)' });
    await page.fill('#productPrice', '35000');
    await page.fill('#productCostPrice', '10000');
    await page.fill('#productStock', '15');
    await page.click('#productModal button:has-text("Simpan")');
    await expect(page.locator('#productsBody')).toContainText('Hydrogel Clear');

    // 4. Logout Admin & Login Kasir
    await page.click('.admin-sidebar a:has-text("Keluar")');
    await page.waitForURL('**/index.html');
    await expect(page.locator('.login-logo')).toHaveText('BERKAH CELL');

    await page.fill('#kasirUsername', 'kasir');
    await page.fill('#kasirPassword', 'kasir');
    await page.click('#tabKasir button.login-btn');
    await page.waitForURL('**/pos.html');

    // 5. Buka Toko (Shift)
    await page.click('#btnBukaToko');
    await page.fill('#openingCash', '100000');
    await page.click('#openShiftModal button:has-text("Buka Toko")');
    await expect(page.locator('#productGrid')).toContainText('TG Ceramic Matte');

    // 6. Filter Kategori di POS
    await page.click('#categoryFilterBar button:has-text("Tempered Glass")');
    await expect(page.locator('#productGrid')).toContainText('TG Ceramic Matte');
    await expect(page.locator('#productGrid')).not.toContainText('Voucher Telkomsel 3GB');
    await page.click('#categoryFilterBar button:has-text("Semua")');
    await expect(page.locator('#productGrid')).toContainText('Voucher Telkomsel 3GB');

    // 7. Barcode Scan + Enter -> Auto masuk keranjang
    await page.fill('#searchProduct', '8990011223344');
    await page.press('#searchProduct', 'Enter');
    await expect(page.locator('#cartItems')).toContainText('Voucher Telkomsel 3GB');

    // 8. Tambah TG Ceramic Matte -> input catatan tipe HP -> Bayar
    await page.click('.product-card:has-text("TG Ceramic Matte")');
    const noteInput = page.locator('.cart-note-input');
    await expect(noteInput).toBeVisible();
    await noteInput.fill('Redmi Note 12');

    // Total = 15.000 + 25.000 = 40.000
    await expect(page.locator('#cartTotal')).toHaveText('Rp40.000');
    await page.fill('#paidAmount', '50000');
    await expect(page.locator('#changeAmount')).toHaveText('Rp10.000');
    await page.click('.pos-cart-footer button:has-text("BAYAR")');
    await expect(page.locator('#successModal')).toBeVisible();
    await page.click('#successModal button:has-text("Transaksi Baru")');
    await expect(page.locator('#successModal')).toBeHidden();

    // 9. Auto-Tag Persamaan Tipe HP: cari "Redmi Note 12" di search POS
    await page.fill('#searchProduct', 'Redmi Note 12');
    await expect(page.locator('#productGrid')).toContainText('TG Ceramic Matte');
    await expect(page.locator('.device-match-badge')).toContainText('Redmi Note 12 (1x)');
    await page.fill('#searchProduct', '');

    // 10. Cek Riwayat Transaksi di POS
    await page.click('button:has-text("Riwayat")');
    await expect(page.locator('#historyModal')).toBeVisible();
    await expect(page.locator('#historyList')).toContainText('Redmi Note 12');
    await page.click('#historyModal button:has-text("Tutup")');
    await expect(page.locator('#historyModal')).toBeHidden();

    // 11. Tutup Toko (Shift)
    await page.click('#btnTutupToko');
    await page.fill('#closingCash', '140000');
    await expect(page.locator('#differenceDisplay')).toContainText('PAS');
    await page.click('#closeShiftModal button:has-text("Tutup Toko")');
    await expect(page.locator('#closeSuccessModal')).toBeVisible();
    await page.click('#closeSuccessModal button:has-text("Oke")');
    await expect(page.locator('#closeSuccessModal')).toBeHidden();

    // 12. Kembali ke Admin -> Verifikasi Laba, Log Tipe HP, dan Refund
    await page.click('a:has-text("Keluar")');
    await page.waitForURL('**/index.html');
    await page.click('button[data-bs-target="#tabAdmin"]');
    await page.fill('#adminUsername', 'admin');
    await page.fill('#adminPassword', 'admin123');
    await page.click('#tabAdmin button.login-btn');
    await page.waitForURL('**/admin.html');

    await expect(page.locator('#statTodaySales')).toHaveText('Rp40.000');
    await expect(page.locator('#statTodayProfit')).toContainText('Rp1.500');

    // Cek Log Tipe HP di Admin Produk
    await page.click('.admin-sidebar a[data-page="products"]');
    await page.click('#productsBody tr:has-text("TG Ceramic Matte") button[title="Log Tipe HP Terpasang"]');
    await expect(page.locator('#deviceLogsModal')).toBeVisible();
    await expect(page.locator('#deviceLogsList')).toContainText('Redmi Note 12');
    await expect(page.locator('#deviceLogsList')).toContainText('1x terpasang');
    await page.waitForTimeout(350);
    await page.click('#deviceLogsModal button:has-text("Tutup")');
    await expect(page.locator('#deviceLogsModal')).toBeHidden();

    // Cek Refund transaksi
    await page.click('.admin-sidebar a[data-page="transactions"]');
    await page.click('#transactionsBody button.btn-outline-warning');
    // Confirm dialog (toast.js confirm modal)
    await page.click('.confirm-ok');
    await expect(page.locator('#transactionsBody')).toContainText('Refund');

    expect(consoleErrors).toEqual([]);
  });
});
