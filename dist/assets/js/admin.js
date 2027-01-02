// KONTER POS - Admin Logic
let salesChart = null;
let csvData = [];
let allCategories = [];

// Transactions state
let allTransactions = [];
let transSortCol = 'created_at';
let transSortDir = 'desc';
let transPage = 1;
const TRANS_PER_PAGE = 20;
let transItemsMap = {};
let transItemsRawMap = {};

// Products state
let allProducts = [];
let prodSortCol = 'name';
let prodSortDir = 'asc';
let prodPage = 1;
const PROD_PER_PAGE = 20;

// Users state
let allUsers = [];
let userSortCol = 'id';
let userSortDir = 'asc';
let userPage = 1;
const USER_PER_PAGE = 20;

// Transactions search term
let transSearchTerm = '';

// Shifts state
let allShifts = [];
let shiftSortCol = 'opened_at';
let shiftSortDir = 'desc';
let shiftPage = 1;
const SHIFT_PER_PAGE = 20;

// Auth check
document.addEventListener('DOMContentLoaded', () => {
  if (!checkAdminAuth()) return;
  initAdmin();
});

// Navigation (desktop + mobile offcanvas)
function navigateAdminPage(target) {
  document.querySelectorAll('.nav-link[data-page]').forEach(l => l.classList.remove('active'));
  document.querySelectorAll(`.nav-link[data-page="${target}"]`).forEach(l => l.classList.add('active'));
  document.querySelectorAll('.admin-page').forEach(p => p.style.display = 'none');
  const pageEl = document.getElementById('page-' + target);
  if (pageEl) pageEl.style.display = 'block';
  if (target === 'settings') loadSettingsPage();
  if (target === 'reports') loadReportPreview();
}

function openReportsPage() {
  navigateAdminPage('reports');
}

document.querySelectorAll('.nav-link[data-page]').forEach(link => {
  link.addEventListener('click', function (e) {
    e.preventDefault();
    navigateAdminPage(this.dataset.page);
  });
});

// Init
async function initAdmin() {
  try {
    await db.init();
    await loadStoreInfo();
  } catch (err) {
    document.querySelector('.admin-content').innerHTML =
      '<div class="text-center text-danger py-5"><i class="bi bi-exclamation-triangle" style="font-size:3rem;"></i><p class="mt-3">Gagal mengakses database lokal: ' + escapeHtml(err.message) + '.</p></div>';
    return;
  }
  await loadCategories();
  loadDashboard();
  loadProductsTable();
  loadTransactionsTable();
  loadShiftsTable();
  loadUsersTable();
  loadSettingsPage();
  initTableSorts();
  setupRupiahInputs();
  startAutoBackupScheduler();
}

// ===================== CATEGORIES =====================
async function loadCategories() {
  try {
    allCategories = await db.getCategories();
    populateCategoryDropdowns();
  } catch (err) {
    console.error('Load categories error:', err);
  }
}

function populateCategoryDropdowns() {
  const filterSel = document.getElementById('prodCategoryFilter');
  const transCatSel = document.getElementById('transCategoryFilter');
  const formSel = document.getElementById('productCategory');
  const prevFilter = filterSel ? filterSel.value : 'all';
  const prevTransCat = transCatSel ? transCatSel.value : 'all';

  if (filterSel) {
    filterSel.innerHTML = '<option value="all">Semua Kategori</option>' +
      allCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    filterSel.value = prevFilter || 'all';
  }
  if (transCatSel) {
    transCatSel.innerHTML = '<option value="all">Semua Kategori</option>' +
      allCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    transCatSel.value = prevTransCat || 'all';
  }
  if (formSel) {
    formSel.innerHTML = '<option value="">-- Tanpa Kategori --</option>' +
      allCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}${c.is_device_tracked ? ' (Catat Tipe HP)' : ''}</option>`).join('');
  }
}

async function showCategoriesModal() {
  await loadCategories();
  renderCategoriesModalList();
  document.getElementById('newCategoryName').value = '';
  document.getElementById('newCategoryTracked').checked = false;
  new bootstrap.Modal(document.getElementById('categoriesModal')).show();
}

function renderCategoriesModalList() {
  const list = document.getElementById('categoriesList');
  if (!allCategories.length) {
    list.innerHTML = '<div class="text-center text-muted py-3 small">Belum ada kategori</div>';
    return;
  }
  list.innerHTML = allCategories.map(c => `
    <div class="list-group-item d-flex justify-content-between align-items-center px-1">
      <div>
        <div class="fw-semibold">${escapeHtml(c.name)}</div>
        <div class="form-check form-switch mt-1">
          <input class="form-check-input" type="checkbox" id="catTrack_${c.id}" ${c.is_device_tracked ? 'checked' : ''} onchange="toggleCategoryTracked(${c.id}, this.checked)">
          <label class="form-check-label small text-muted" for="catTrack_${c.id}">Catat tipe HP di kasir</label>
        </div>
      </div>
      <button class="btn btn-sm btn-outline-danger" onclick="deleteCategoryFromModal(${c.id}, '${escapeHtml(c.name).replace(/'/g, "\\'")}')">
        <i class="bi bi-trash3"></i>
      </button>
    </div>
  `).join('');
}

async function addCategoryFromModal() {
  const name = document.getElementById('newCategoryName').value.trim();
  const tracked = document.getElementById('newCategoryTracked').checked;
  if (!name) { showToast('Nama kategori harus diisi', 'warning'); return; }
  try {
    await db.addCategory(name, tracked);
    document.getElementById('newCategoryName').value = '';
    document.getElementById('newCategoryTracked').checked = false;
    await loadCategories();
    renderCategoriesModalList();
    loadProductsTable();
    showToast('Kategori ditambahkan', 'success');
  } catch (err) {
    showToast('Gagal menambah kategori: ' + err.message, 'error');
  }
}

async function toggleCategoryTracked(id, isTracked) {
  try {
    await db.updateCategory(id, { is_device_tracked: isTracked ? 1 : 0 });
    await loadCategories();
    loadProductsTable();
  } catch (err) {
    showToast('Gagal update kategori: ' + err.message, 'error');
  }
}

async function deleteCategoryFromModal(id, name) {
  if (!(await showConfirm(`Hapus kategori "${name}"? Produk dalam kategori ini tetap aman.`))) return;
  try {
    await db.deleteCategory(id);
    await loadCategories();
    renderCategoriesModalList();
    loadProductsTable();
    showToast('Kategori dihapus', 'success');
  } catch (err) {
    showToast('Gagal menghapus kategori: ' + err.message, 'error');
  }
}

// ===================== DASHBOARD =====================
async function loadDashboard() {
  try {
    const today = toLocalDateString();
    const todaySales = await db.getDailySales(today);

    const totalToday = todaySales.reduce((sum, t) => sum + t.total_amount, 0);
    const countToday = todaySales.length;

    document.getElementById('statTodaySales').textContent = formatRupiah(totalToday);
    document.getElementById('statTodayCount').textContent = countToday;

    // Hitung estimasi laba hari ini hanya untuk item yang punya harga modal
    const profitEl = document.getElementById('statTodayProfit');
    if (todaySales.length > 0) {
      const items = await db.getTransactionItemsBatch(todaySales.map(t => t.id));
      let profit = 0;
      let countedItems = 0;
      items.forEach(it => {
        if (it.cost_price !== null && it.cost_price !== undefined) {
          profit += (it.price - it.cost_price) * it.quantity;
          countedItems++;
        }
      });
      profitEl.textContent = countedItems > 0 ? `Est. Laba: ${formatRupiah(profit)}` : '';
    } else {
      profitEl.textContent = '';
    }

    const productsList = await db.getProducts();
    const threshold = STORE_INFO.lowStockThreshold || 3;
    document.getElementById('statTotalProducts').textContent = productsList.length;
    document.getElementById('statLowStock').textContent = productsList.filter(p => p.stock <= threshold).length;

    const recentTrans = await db.getTransactions(5);
    renderRecentTransactions(recentTrans);

    loadChart('week');
  } catch (err) {
    console.error('Dashboard error:', err);
  }
}

function renderRecentTransactions(trans) {
  const tbody = document.getElementById('recentTransactionsBody');
  if (!trans.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">Belum ada transaksi</td></tr>';
    return;
  }
  tbody.innerHTML = trans.map(t => `
    <tr>
      <td>#${String(t.id).padStart(6, '0')}</td>
      <td>${formatRupiah(t.total_amount)}</td>
      <td><span class="badge bg-${t.status === 'completed' ? 'success' : 'secondary'}">${t.status === 'completed' ? 'Selesai' : 'Refund'}</span></td>
    </tr>
  `).join('');
}

async function loadChart(range) {
  document.querySelectorAll('[data-range]').forEach(b => b.classList.remove('active'));
  document.querySelector(`[data-range="${range}"]`).classList.add('active');

  try {
    let labels, data;

    if (range === 'week') {
      const base = (typeof db !== 'undefined' && db.now) ? db.now() : new Date();
      const endDate = new Date(base.getFullYear(), base.getMonth(), base.getDate());
      const startDate = new Date(endDate);
      startDate.setDate(startDate.getDate() - 6);

      const from = toLocalDateString(startDate) + 'T00:00:00';
      const to = toLocalDateString(endDate) + 'T23:59:59.999Z';
      const allSales = await db.getSalesSummary(from, to);

      const map = {};
      allSales.forEach(t => {
        const day = toLocalDateString(t.created_at);
        map[day] = (map[day] || 0) + t.total_amount;
      });

      const days = [];
      const values = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(endDate);
        d.setDate(d.getDate() - i);
        const dateStr = toLocalDateString(d);
        days.push(d.toLocaleDateString('id-ID', { weekday: 'short' }));
        values.push(map[dateStr] || 0);
      }
      labels = days;
      data = values;
    } else {
      const base = (typeof db !== 'undefined' && db.now) ? db.now() : new Date();
      const months = [];
      const values = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        months.push(d.toLocaleDateString('id-ID', { month: 'short' }));

        const firstDay = `${year}-${month}-01T00:00:00`;
        const lastDay = toLocalDateString(new Date(year, d.getMonth() + 1, 0)) + 'T23:59:59.999Z';
        const sales = await db.getSalesSummary(firstDay, lastDay);
        values.push(sales.reduce((sum, t) => sum + t.total_amount, 0));
      }
      labels = months;
      data = values;
    }

    renderChart(labels, data);
  } catch (err) {
    console.error('Chart error:', err);
  }
}

function renderChart(labels, data) {
  const ctx = document.getElementById('salesChart').getContext('2d');
  if (salesChart) salesChart.destroy();
  salesChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Penjualan',
        data,
        backgroundColor: 'rgba(15, 39, 68, 0.82)',
        borderColor: '#0F2744',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: val => 'Rp' + val.toLocaleString('id-ID') }
        }
      }
    }
  });
}

// ===================== PRODUCTS =====================
async function loadProductsTable() {
  try {
    allProducts = await db.getProducts();
    prodPage = 1;
    renderProductsTable();
  } catch (err) {
    console.error('Load products error:', err);
  }
}

function renderProductsTable() {
  const s = document.getElementById('prodSearch').value.trim().toLowerCase();
  const catFilter = document.getElementById('prodCategoryFilter').value;
  const threshold = STORE_INFO.lowStockThreshold || 3;

  let filtered = allProducts;
  if (catFilter && catFilter !== 'all') {
    const cid = parseInt(catFilter, 10);
    filtered = filtered.filter(p => p.category_id === cid);
  }
  if (s) {
    filtered = filtered.filter(p => {
      const deviceText = (p.device_logs || []).map(l => l.device_name).join(' ');
      return [
        '#' + String(p.id).padStart(4, '0'),
        p.name,
        p.category_name || '',
        p.barcode || '',
        deviceText,
        formatRupiah(p.price),
        String(p.stock)
      ].some(f => f.toLowerCase().includes(s));
    });
  }

  filtered.sort((a, b) => {
    let va = a[prodSortCol];
    let vb = b[prodSortCol];
    if (prodSortCol === 'updated_at') {
      va = new Date(va || a.created_at || 0).getTime();
      vb = new Date(vb || b.created_at || 0).getTime();
    }
    if (va == null) va = prodSortCol === 'cost_price' ? -1 : '';
    if (vb == null) vb = prodSortCol === 'cost_price' ? -1 : '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return prodSortDir === 'asc' ? -1 : 1;
    if (va > vb) return prodSortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(filtered.length / PROD_PER_PAGE) || 1;
  if (prodPage > totalPages) prodPage = totalPages;
  const start = (prodPage - 1) * PROD_PER_PAGE;
  const pageData = filtered.slice(start, start + PROD_PER_PAGE);
  const tbody = document.getElementById('productsBody');

  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Tidak ada produk</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(p => {
      const logCount = (p.device_logs || []).length;
      const barcodeSub = p.barcode ? `<div class="small text-muted font-monospace"><i class="bi bi-upc"></i> ${escapeHtml(p.barcode)}</div>` : '';
      const logBtn = (p.is_device_tracked || logCount > 0)
        ? ` <button class="btn btn-sm btn-outline-info" title="Log Tipe HP Terpasang" onclick="showDeviceLogsModal(${p.id})"><i class="bi bi-phone"></i>${logCount ? ' ' + logCount : ''}</button>`
        : '';
      const costText = (p.cost_price !== null && p.cost_price !== undefined)
        ? formatRupiah(p.cost_price)
        : '<span class="text-muted">-</span>';
      return `<tr>
        <td>${p.id}</td>
        <td>
          <div class="fw-semibold">${escapeHtml(p.name)}</div>
          ${barcodeSub}
        </td>
        <td><span class="badge bg-light text-dark border">${escapeHtml(p.category_name || 'Tanpa Kategori')}</span></td>
        <td>${formatRupiah(p.price)}</td>
        <td>${costText}</td>
        <td><span class="stock-badge ${p.stock <= 0 ? 'stock-empty' : p.stock <= threshold ? 'stock-low' : 'stock-available'}">${p.stock}</span></td>
        <td>${new Date(p.updated_at || p.created_at || Date.now()).toLocaleDateString('id-ID')}</td>
        <td class="text-nowrap">
          <button class="btn btn-sm btn-outline-success" title="Restok & Kartu Stok" onclick="showRestockModal(${p.id})"><i class="bi bi-plus-slash-minus"></i></button>
          <button class="btn btn-sm btn-outline-primary" title="Ubah Produk" onclick="editProduct(${p.id})"><i class="bi bi-pencil"></i></button>${logBtn}
          <button class="btn btn-sm btn-outline-danger" title="Hapus Produk" onclick="deleteProduct(${p.id})"><i class="bi bi-trash3"></i></button>
        </td>
      </tr>`;
    }).join('');
  }
  renderSortArrows('productsTable', prodSortCol, prodSortDir);
  renderPaginationBar('prod', prodPage, totalPages, filtered.length, 'changeProdPage');
}

function changeProdPage(page) { prodPage = page; renderProductsTable(); }

function showAddProductModal() {
  populateCategoryDropdowns();
  document.getElementById('productModalTitle').textContent = 'Tambah Produk';
  document.getElementById('editProductId').value = '';
  document.getElementById('productName').value = '';
  document.getElementById('productCategory').value = '';
  document.getElementById('productPrice').value = '';
  document.getElementById('productCostPrice').value = '';
  document.getElementById('productStock').value = '0';
  document.getElementById('productBarcode').value = '';
  new bootstrap.Modal(document.getElementById('productModal')).show();
}

async function editProduct(id) {
  try {
    populateCategoryDropdowns();
    const product = await db.getProduct(id);
    document.getElementById('productModalTitle').textContent = 'Ubah Produk';
    document.getElementById('editProductId').value = id;
    document.getElementById('productName').value = product.name;
    document.getElementById('productCategory').value = product.category_id || '';
    document.getElementById('productPrice').value = product.price ? product.price.toLocaleString('id-ID') : '';
    document.getElementById('productCostPrice').value = (product.cost_price !== null && product.cost_price !== undefined) ? product.cost_price.toLocaleString('id-ID') : '';
    document.getElementById('productStock').value = product.stock;
    document.getElementById('productBarcode').value = product.barcode || '';
    new bootstrap.Modal(document.getElementById('productModal')).show();
  } catch (err) {
    showToast('Gagal memuat produk', 'error');
  }
}

async function saveProduct() {
  const id = document.getElementById('editProductId').value;
  const name = document.getElementById('productName').value.trim();
  const category_id = document.getElementById('productCategory').value || null;
  const price = rupiahValue('productPrice');
  const cost_price = rupiahValueNullable('productCostPrice');
  const stock = parseInt(document.getElementById('productStock').value, 10) || 0;
  const barcode = document.getElementById('productBarcode').value.trim() || null;

  if (!name) { showToast('Nama produk harus diisi', 'warning'); return; }
  if (price <= 0) { showToast('Harga jual harus lebih dari 0', 'warning'); return; }
  if (stock < 0) { showToast('Stok tidak valid', 'warning'); return; }

  try {
    if (id) {
      await db.updateProduct(parseInt(id, 10), { name, category_id, price, cost_price, stock, barcode });
    } else {
      await db.addProduct({ name, category_id, price, cost_price, stock, barcode });
    }
    bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
    loadProductsTable();
    loadDashboard();
    showToast('Produk tersimpan', 'success');
  } catch (err) {
    showToast('Gagal menyimpan: ' + err.message, 'error');
  }
}

async function deleteProduct(id) {
  if (!(await showConfirm('Yakin ingin menghapus produk ini? Produk akan dihapus dari kasir, namun histori transaksi & kategorinya tetap aman.'))) return;
  try {
    await db.deleteProduct(id);
    loadProductsTable();
    loadDashboard();
  } catch (err) {
    showToast('Gagal menghapus: ' + err.message, 'error');
  }
}

// ── Quick Restock & Kartu Stok Modal ──
async function showRestockModal(productId) {
  const product = allProducts.find(p => p.id === productId) || await db.getProduct(productId);
  if (!product) return;
  document.getElementById('restockProductId').value = product.id;
  document.getElementById('restockProductName').textContent = product.name;
  document.getElementById('restockCurrentStock').textContent = 'Stok: ' + product.stock;
  document.getElementById('restockQty').value = '';
  document.getElementById('restockNote').value = '';
  await renderRestockHistory(product.id);
  new bootstrap.Modal(document.getElementById('restockModal')).show();
  setTimeout(() => document.getElementById('restockQty').focus(), 250);
}

function quickSetRestock(val) {
  const el = document.getElementById('restockQty');
  if (el) {
    el.value = String((parseInt(el.value, 10) || 0) + val);
    el.focus();
  }
}

async function submitRestock() {
  const id = parseInt(document.getElementById('restockProductId').value, 10);
  const qty = parseInt(document.getElementById('restockQty').value, 10);
  const note = document.getElementById('restockNote').value.trim();
  if (!id || !qty || isNaN(qty)) {
    showToast('Masukkan jumlah tambah/kurangi stok (tidak boleh 0)', 'warning');
    return;
  }
  const btn = document.getElementById('btnSubmitRestock');
  btn.disabled = true;
  try {
    const res = await db.restockProduct(id, qty, note, getCurrentUser() || 'admin');
    document.getElementById('restockCurrentStock').textContent = 'Stok: ' + res.stock_after;
    document.getElementById('restockQty').value = '';
    document.getElementById('restockNote').value = '';
    showToast(`Stok ${res.name} diperbarui (${res.stock_before} → ${res.stock_after})`, 'success');
    await renderRestockHistory(id);
    loadProductsTable();
    loadDashboard();
  } catch (err) {
    showToast('Gagal update stok: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function renderRestockHistory(productId) {
  const listEl = document.getElementById('restockHistoryList');
  try {
    const logs = await db.getStockLogs(productId, 20);
    if (!logs.length) {
      listEl.innerHTML = '<div class="text-center text-muted py-3">Belum ada riwayat pergerakan stok</div>';
      return;
    }
    const reasonBadge = r => {
      if (r === 'restok') return '<span class="badge bg-success">Restok</span>';
      if (r === 'penjualan') return '<span class="badge bg-primary">Jual</span>';
      if (r === 'refund') return '<span class="badge bg-info text-dark">Refund</span>';
      if (r === 'koreksi') return '<span class="badge bg-warning text-dark">Koreksi</span>';
      return '<span class="badge bg-secondary">Edit</span>';
    };
    listEl.innerHTML = logs.map(l => {
      const sign = l.change_qty > 0 ? '+' + l.change_qty : String(l.change_qty);
      const cls = l.change_qty > 0 ? 'text-success' : 'text-danger';
      return `<div class="list-group-item d-flex justify-content-between align-items-center px-1 py-2">
        <div>
          ${reasonBadge(l.reason)}
          <span class="ms-1">${escapeHtml(l.note || '-')}</span>
          <div class="text-muted" style="font-size:0.74rem;">${new Date(l.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} • ${escapeHtml(l.created_by || 'admin')}</div>
        </div>
        <div class="text-end text-nowrap">
          <div class="fw-bold ${cls}">${sign}</div>
          <div class="text-muted" style="font-size:0.72rem;">${l.stock_before} → ${l.stock_after}</div>
        </div>
      </div>`;
    }).join('');
  } catch (err) {
    listEl.innerHTML = '<div class="text-danger small py-2">Gagal memuat riwayat stok</div>';
  }
}

// ── Device Logs Modal ──
async function showDeviceLogsModal(productId) {
  const product = allProducts.find(p => p.id === productId) || await db.getProduct(productId);
  if (!product) return;
  document.getElementById('deviceLogProductName').textContent = product.name;
  await renderDeviceLogsModal(productId);
  new bootstrap.Modal(document.getElementById('deviceLogsModal')).show();
}

async function renderDeviceLogsModal(productId) {
  const logs = await db.getProductDeviceLogs(productId);
  const list = document.getElementById('deviceLogsList');
  if (!logs.length) {
    list.innerHTML = '<div class="text-center text-muted py-3 small">Belum ada catatan tipe HP untuk produk ini.<br>Kasir dapat mengisi tipe HP saat transaksi.</div>';
    return;
  }
  list.innerHTML = logs.map(l => `
    <div class="list-group-item d-flex justify-content-between align-items-center px-1">
      <div>
        <span class="fw-semibold">${escapeHtml(l.device_name)}</span>
        <span class="badge bg-primary ms-2">${l.usage_count}x terpasang</span>
        <div class="small text-muted">Terakhir: ${new Date(l.last_used_at).toLocaleDateString('id-ID')}</div>
      </div>
      <button class="btn btn-sm btn-outline-danger" title="Hapus log (jika salah ketik)" onclick="deleteDeviceLog(${l.id}, ${productId})">
        <i class="bi bi-trash3"></i>
      </button>
    </div>
  `).join('');
}

async function deleteDeviceLog(logId, productId) {
  try {
    await db.deleteProductDeviceLog(logId);
    await renderDeviceLogsModal(productId);
    loadProductsTable();
    showToast('Log tipe HP dihapus', 'success');
  } catch (err) {
    showToast('Gagal menghapus log: ' + err.message, 'error');
  }
}

// ===================== TRANSACTIONS =====================
let currentFilterFrom = '';
let currentFilterTo = '';
let currentFilterCategory = 'all';

function getSelectedCategoryInfo() {
  const sel = document.getElementById('transCategoryFilter');
  const val = sel ? sel.value : 'all';
  if (!val || val === 'all') return { id: 'all', name: 'Semua Kategori' };
  const cid = parseInt(val, 10);
  const found = allCategories.find(c => c.id === cid);
  return { id: cid, name: found ? found.name : 'Kategori #' + cid };
}

async function buildProductCategoryLookup() {
  const prods = await db.getProducts('', 'all', true);
  const map = {};
  prods.forEach(p => {
    map[p.id] = {
      category_id: p.category_id || null,
      category_name: p.category_name || 'Tanpa Kategori'
    };
  });
  return map;
}

function resolveItemCategory(item, prodCatMap) {
  if (item.product_id && prodCatMap[item.product_id]) {
    return prodCatMap[item.product_id];
  }
  // Fallback auto-mapping untuk item lama yang produknya sudah terlanjur dihapus sebelum fitur soft-delete
  const n = String(item.product_name || '').trim().toLowerCase();
  let guessed = null;
  if (n.includes('hydrogel') || n.includes('hidrogel') || n.includes('vivan bening')) {
    guessed = 'hydrogel';
  } else if (n.startsWith('vcr ') || n.includes('voucher')) {
    guessed = 'voucher';
  } else if (n.startsWith('sp ')) {
    guessed = 'kartu perdana';
  } else if (n.includes('tempered') || n.startsWith('tg ') || n.includes(' tg')) {
    guessed = 'tempered glass';
  } else if (n.includes('flashdisk') || n.includes('mmc') || n.includes('adaptor') || n.includes('kabel') || n.includes('charger')) {
    guessed = 'aksesoris';
  }
  if (guessed) {
    const cat = allCategories.find(c => (c.name || '').toLowerCase() === guessed);
    if (cat) return { category_id: cat.id, category_name: cat.name };
  }
  return { category_id: null, category_name: 'Tanpa Kategori' };
}

function setPreset(preset) {
  const now = (typeof db !== 'undefined' && db.now) ? db.now() : new Date();
  let from = '', to = '';

  switch (preset) {
    case 'today':
      from = to = toLocalDateString(now);
      break;
    case 'week': {
      const day = now.getDay();
      const monday = new Date(now);
      monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
      from = toLocalDateString(monday);
      to = toLocalDateString(now);
      break;
    }
    case 'month':
      from = toLocalDateString(new Date(now.getFullYear(), now.getMonth(), 1));
      to = toLocalDateString(now);
      break;
    case 'lastmonth': {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      from = toLocalDateString(first);
      to = toLocalDateString(last);
      break;
    }
  }

  document.getElementById('filterFrom').value = from;
  document.getElementById('filterTo').value = to;
  applyDateFilter();
}

function resetTransFilter() {
  document.getElementById('filterFrom').value = '';
  document.getElementById('filterTo').value = '';
  const catSel = document.getElementById('transCategoryFilter');
  if (catSel) catSel.value = 'all';
  applyDateFilter();
}

function applyDateFilter() {
  currentFilterFrom = document.getElementById('filterFrom').value;
  currentFilterTo = document.getElementById('filterTo').value;
  const catSel = document.getElementById('transCategoryFilter');
  currentFilterCategory = catSel ? catSel.value : 'all';
  loadReportPreview();
}

async function loadTransactionsTable() {
  try {
    const data = await db.getTransactions(5000);
    const prodCatMap = await buildProductCategoryLookup();
    transItemsMap = {};
    transItemsRawMap = {};

    if (data.length > 0) {
      const ids = data.map(t => t.id);
      const items = await db.getTransactionItemsBatch(ids);
      items.forEach(item => {
        const meta = resolveItemCategory(item, prodCatMap);
        const enriched = Object.assign({}, item, meta);
        if (!transItemsRawMap[item.transaction_id]) transItemsRawMap[item.transaction_id] = [];
        transItemsRawMap[item.transaction_id].push(enriched);
      });
      data.forEach(t => {
        const list = transItemsRawMap[t.id] || [];
        transItemsMap[t.id] = list.map(it => it.note ? `${it.product_name} (${it.note})` : it.product_name);
      });
    }

    allTransactions = data;
    transPage = 1;
    renderTransactionsTable();
  } catch (err) {
    console.error('Load transactions error:', err);
  }
}

// ===================== LAPORAN TRANSAKSI (PREVIEW SUMMARY) =====================
let reportPreviewItems = [];
let repItemPage = 1;
const REP_ITEMS_PER_PAGE = 20;

async function loadReportPreview() {
  try {
    const from = (document.getElementById('filterFrom')?.value || '').trim();
    const to = (document.getElementById('filterTo')?.value || '').trim();
    currentFilterFrom = from;
    currentFilterTo = to;
    const catInfo = getSelectedCategoryInfo();
    currentFilterCategory = String(catInfo.id);

    const rawData = (from || to)
      ? await db.getTransactionsByDate(from, to, 5000)
      : await db.getTransactions(5000);

    const prodCatMap = await buildProductCategoryLookup();
    const txById = {};
    rawData.forEach(t => { txById[t.id] = t; });

    const rawItems = rawData.length ? await db.getTransactionItemsBatch(rawData.map(t => t.id)) : [];
    const allEnriched = rawItems.map(it => Object.assign({}, it, resolveItemCategory(it, prodCatMap)));

    const filteredItems = catInfo.id === 'all'
      ? allEnriched
      : allEnriched.filter(it => it.category_id === catInfo.id);

    const txIdsWithCat = new Set(filteredItems.map(it => it.transaction_id));
    const data = catInfo.id === 'all' ? rawData : rawData.filter(t => txIdsWithCat.has(t.id));

    const completed = data.filter(t => t.status === 'completed');
    const refunded = data.filter(t => t.status === 'refunded');
    const completedIds = new Set(completed.map(t => t.id));
    const compItems = filteredItems.filter(it => completedIds.has(it.transaction_id));

    const totalOmset = catInfo.id === 'all'
      ? completed.reduce((s, t) => s + t.total_amount, 0)
      : compItems.reduce((s, it) => s + it.subtotal, 0);
    const totalQty = compItems.reduce((s, it) => s + it.quantity, 0);

    let estProfit = 0;
    let hasCost = false;
    compItems.forEach(it => {
      if (it.cost_price !== null && it.cost_price !== undefined) {
        estProfit += (it.price - it.cost_price) * it.quantity;
        hasCost = true;
      }
    });

    let tunaiCount = 0, tunaiTotal = 0, qrisCount = 0, qrisTotal = 0;
    if (catInfo.id === 'all') {
      completed.forEach(t => {
        if ((t.payment_method || 'tunai') === 'tunai') { tunaiCount++; tunaiTotal += t.total_amount; }
        else { qrisCount++; qrisTotal += t.total_amount; }
      });
    } else {
      compItems.forEach(it => {
        const pm = (txById[it.transaction_id]?.payment_method || 'tunai').toLowerCase();
        if (pm === 'tunai') { tunaiCount += it.quantity; tunaiTotal += it.subtotal; }
        else { qrisCount += it.quantity; qrisTotal += it.subtotal; }
      });
    }

    const periodeText = from && to ? `${from} s/d ${to}` : from ? `Dari ${from}` : to ? `Sampai ${to}` : 'Semua Periode';
    const expenses = await db.getExpensesByDate(from, to, 5000);
    const expenseTotal = expenses.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);

    document.getElementById('repPeriodeBadge').textContent = `${periodeText} • ${catInfo.name}`;
    const summaryParts = [];
    if (refunded.length) summaryParts.push(`Refund: ${refunded.length} trx`);
    if (expenseTotal > 0) summaryParts.push(`Kas Keluar: ${formatRupiah(expenseTotal)} (${expenses.length}x)`);
    document.getElementById('filterSummary').textContent = summaryParts.join(' • ');

    const expCard = document.getElementById('reportExpensesCard');
    if (expCard) {
      if (expenses.length) {
        expCard.classList.remove('d-none');
        document.getElementById('repExpenseTotalBadge').textContent = formatRupiah(expenseTotal);
        document.getElementById('reportExpensesBody').innerHTML = expenses.map(e => `<tr>
          <td>${new Date(e.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
          <td>${escapeHtml(e.description)}</td>
          <td>${escapeHtml(e.created_by || 'kasir')}</td>
          <td class="fw-bold text-danger">-${formatRupiah(e.amount)}</td>
        </tr>`).join('');
      } else {
        expCard.classList.add('d-none');
      }
    }

    document.getElementById('repLabelOmset').textContent = catInfo.id === 'all' ? 'Total Omset' : `Omset ${catInfo.name}`;
    document.getElementById('repOmset').textContent = formatRupiah(totalOmset);
    document.getElementById('repProfit').textContent = hasCost ? `Est. Laba: ${formatRupiah(estProfit)}` : 'Modal belum diisi';
    document.getElementById('repCount').textContent = `${completed.length} trx`;
    document.getElementById('repQty').textContent = `${totalQty} item terjual`;
    document.getElementById('repTunai').textContent = formatRupiah(tunaiTotal);
    document.getElementById('repTunaiSub').textContent = catInfo.id === 'all' ? `${tunaiCount} transaksi` : `${tunaiCount} item`;
    document.getElementById('repQris').textContent = formatRupiah(qrisTotal);
    document.getElementById('repQrisSub').textContent = catInfo.id === 'all' ? `${qrisCount} transaksi` : `${qrisCount} item`;

    // Render Rekap Per Kategori
    const allCompIds = new Set(rawData.filter(t => t.status === 'completed').map(t => t.id));
    const rekapMap = {};
    (catInfo.id === 'all' ? allEnriched : filteredItems).forEach(it => {
      if (!allCompIds.has(it.transaction_id)) return;
      const cName = it.category_name || 'Tanpa Kategori';
      if (!rekapMap[cName]) rekapMap[cName] = { id: it.category_id, qty: 0, omset: 0, tunai: 0, qris: 0, laba: 0, hasCost: false };
      rekapMap[cName].qty += it.quantity;
      rekapMap[cName].omset += it.subtotal;
      const pm = (txById[it.transaction_id]?.payment_method || 'tunai').toLowerCase();
      if (pm === 'tunai') rekapMap[cName].tunai += it.subtotal;
      else rekapMap[cName].qris += it.subtotal;
      if (it.cost_price !== null && it.cost_price !== undefined) {
        rekapMap[cName].laba += (it.price - it.cost_price) * it.quantity;
        rekapMap[cName].hasCost = true;
      }
    });

    const rekapBody = document.getElementById('reportRekapBody');
    const rekapKeys = Object.keys(rekapMap).sort((a, b) => rekapMap[b].omset - rekapMap[a].omset);
    if (!rekapKeys.length) {
      rekapBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">Tidak ada data penjualan pada filter ini</td></tr>';
    } else {
      rekapBody.innerHTML = rekapKeys.map(name => {
        const r = rekapMap[name];
        const clickable = r.id ? `style="cursor:pointer;" onclick="filterReportByCategory(${r.id})"` : '';
        return `<tr ${clickable}>
          <td class="fw-semibold">${escapeHtml(name)}</td>
          <td>${r.qty}</td>
          <td class="fw-bold">${formatRupiah(r.omset)}</td>
          <td>${formatRupiah(r.tunai)}</td>
          <td>${formatRupiah(r.qris)}</td>
          <td>${r.hasCost ? formatRupiah(r.laba) : '<span class="text-muted">-</span>'}</td>
        </tr>`;
      }).join('');
    }

    // Render Top 10 Produk Terlaris
    const prodAgg = {};
    compItems.forEach(it => {
      const key = String(it.product_name || 'Produk').trim();
      if (!prodAgg[key]) {
        prodAgg[key] = { name: key, category: it.category_name || 'Tanpa Kategori', qty: 0, omset: 0, laba: 0, hasCost: false };
      }
      prodAgg[key].qty += (parseInt(it.quantity, 10) || 0);
      prodAgg[key].omset += (parseInt(it.subtotal, 10) || 0);
      if (it.cost_price !== null && it.cost_price !== undefined) {
        prodAgg[key].laba += (it.price - it.cost_price) * it.quantity;
        prodAgg[key].hasCost = true;
      }
    });
    const top10 = Object.values(prodAgg)
      .sort((a, b) => (b.qty - a.qty) || (b.omset - a.omset))
      .slice(0, 10);
    const topBody = document.getElementById('reportTopProductsBody');
    if (topBody) {
      if (!top10.length) {
        topBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">Belum ada produk terjual pada filter ini</td></tr>';
      } else {
        topBody.innerHTML = top10.map((p, idx) => {
          const rankBadge = idx === 0
            ? '<span class="badge bg-warning text-dark">1</span>'
            : idx === 1
              ? '<span class="badge bg-secondary">2</span>'
              : idx === 2
                ? '<span class="badge" style="background:#cd7f32;color:#fff;">3</span>'
                : `<span class="text-muted fw-semibold">${idx + 1}</span>`;
          return `<tr>
            <td class="text-center">${rankBadge}</td>
            <td class="fw-semibold">${escapeHtml(p.name)}</td>
            <td><span class="badge bg-light text-dark border">${escapeHtml(p.category)}</span></td>
            <td class="fw-bold text-primary">${p.qty}</td>
            <td class="fw-bold">${formatRupiah(p.omset)}</td>
            <td>${p.hasCost ? formatRupiah(p.laba) : '<span class="text-muted">-</span>'}</td>
          </tr>`;
        }).join('');
      }
    }

    // Prepare Preview Detail Items (terbaru duluan)
    reportPreviewItems = compItems.map(it => {
      const t = txById[it.transaction_id] || {};
      return {
        tx_id: it.transaction_id,
        created_at: t.created_at || '',
        payment_method: t.payment_method || 'tunai',
        category_name: it.category_name || 'Tanpa Kategori',
        product_name: it.product_name,
        note: it.note || '',
        quantity: it.quantity,
        subtotal: it.subtotal
      };
    }).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

    repItemPage = 1;
    renderReportItemsTable();
  } catch (err) {
    console.error('Load report preview error:', err);
  }
}

function filterReportByCategory(catId) {
  const sel = document.getElementById('transCategoryFilter');
  if (sel) {
    sel.value = String(catId);
    applyDateFilter();
  }
}

function renderReportItemsTable() {
  const totalItems = reportPreviewItems.length;
  const totalPages = Math.ceil(totalItems / REP_ITEMS_PER_PAGE) || 1;
  if (repItemPage > totalPages) repItemPage = totalPages;
  const start = (repItemPage - 1) * REP_ITEMS_PER_PAGE;
  const pageData = reportPreviewItems.slice(start, start + REP_ITEMS_PER_PAGE);

  const tbody = document.getElementById('reportItemsBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Belum ada item terjual</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(it => `<tr>
      <td>#${String(it.tx_id).padStart(6, '0')}</td>
      <td>${it.created_at ? new Date(it.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</td>
      <td><span class="badge bg-light text-dark border">${escapeHtml(it.category_name)}</span></td>
      <td>
        ${escapeHtml(it.product_name)}
        ${it.note ? `<div class="small text-primary"><i class="bi bi-phone"></i> ${escapeHtml(it.note)}</div>` : ''}
      </td>
      <td>${it.quantity}</td>
      <td class="fw-semibold">${formatRupiah(it.subtotal)}</td>
      <td><span class="badge bg-${it.payment_method === 'tunai' ? 'info' : 'dark'}">${it.payment_method.toUpperCase()}</span></td>
    </tr>`).join('');
  }
  renderPaginationBar('repItem', repItemPage, totalPages, totalItems, 'changeRepItemPage');
}

function changeRepItemPage(page) {
  repItemPage = page;
  renderReportItemsTable();
}

function initTableSorts() {
  const tables = [
    { id: 'transactionsTable', getCol: () => transSortCol, getDir: () => transSortDir, col: v => { transSortCol = v; }, dir: v => { transSortDir = v; }, page: () => { transPage = 1; }, render: renderTransactionsTable, defaultDesc: 'created_at' },
    { id: 'productsTable', getCol: () => prodSortCol, getDir: () => prodSortDir, col: v => { prodSortCol = v; }, dir: v => { prodSortDir = v; }, page: () => { prodPage = 1; }, render: renderProductsTable, defaultDesc: null },
    { id: 'shiftsTable', getCol: () => shiftSortCol, getDir: () => shiftSortDir, col: v => { shiftSortCol = v; }, dir: v => { shiftSortDir = v; }, page: () => { shiftPage = 1; }, render: renderShiftsTable, defaultDesc: 'opened_at' },
    { id: 'usersTable', getCol: () => userSortCol, getDir: () => userSortDir, col: v => { userSortCol = v; }, dir: v => { userSortDir = v; }, page: () => { userPage = 1; }, render: renderUsersTable, defaultDesc: null }
  ];
  tables.forEach(t => {
    const el = document.getElementById(t.id);
    if (!el) return;
    el.querySelectorAll('th[data-sort]').forEach(th => {
      th.addEventListener('click', function () {
        const col = this.dataset.sort;
        if (t.getCol() === col) {
          t.dir(t.getDir() === 'asc' ? 'desc' : 'asc');
        } else {
          t.col(col);
          t.dir(col === t.defaultDesc ? 'desc' : 'asc');
        }
        t.page();
        t.render();
      });
    });
  });
}

function renderSortArrows(tableId, sortCol, sortDir) {
  document.querySelectorAll('#' + tableId + ' th[data-sort]').forEach(el => {
    el.classList.remove('sort-asc', 'sort-desc');
  });
  const active = document.querySelector('#' + tableId + ' th[data-sort="' + sortCol + '"]');
  if (active) active.classList.add('sort-' + sortDir);
}

function renderPaginationBar(prefix, page, totalPages, totalItems, changeFn) {
  const start = (page - 1) * 20 + 1;
  const end = Math.min(page * 20, totalItems);
  document.getElementById(prefix + 'PaginationInfo').textContent = totalItems ? start + '-' + end + ' dari ' + totalItems + ' hasil' : '';

  let html = '';
  if (totalItems) {
    html += '<span class="small text-muted me-2">Halaman ' + page + ' dari ' + totalPages + '</span>';
    html += '<button class="btn btn-sm btn-outline-primary me-1" onclick="' + changeFn + '(' + (page - 1) + ')" ' + (page <= 1 ? 'disabled' : '') + '><i class="bi bi-chevron-left"></i></button>';
    html += '<button class="btn btn-sm btn-outline-primary" onclick="' + changeFn + '(' + (page + 1) + ')" ' + (page >= totalPages ? 'disabled' : '') + '><i class="bi bi-chevron-right"></i></button>';
  }
  document.getElementById(prefix + 'PaginationBtns').innerHTML = html;
  document.getElementById(prefix + 'Summary').textContent = totalItems ? 'Total: ' + totalItems + ' data' : '';
}

function renderTransactionsTable() {
  const search = document.getElementById('transSearch').value.trim().toLowerCase();
  transSearchTerm = search;

  let filtered = allTransactions;
  if (search) {
    filtered = allTransactions.filter(t => {
      const names = (transItemsMap[t.id] || []).join(' ');
      const fields = [
        names,
        formatRupiah(t.total_amount),
        formatRupiah(t.discount),
        formatRupiah(t.paid_amount),
        t.payment_method || '',
        t.cashier_username || '-',
        t.status || '',
        new Date(t.created_at).toLocaleString('id-ID')
      ];
      return fields.some(f => f.toLowerCase().includes(search));
    });
  }

  filtered.sort((a, b) => {
    let va = a[transSortCol];
    let vb = b[transSortCol];
    if (transSortCol === 'created_at') { va = new Date(va).getTime(); vb = new Date(vb).getTime(); }
    if (va == null) va = '';
    if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return transSortDir === 'asc' ? -1 : 1;
    if (va > vb) return transSortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(filtered.length / TRANS_PER_PAGE) || 1;
  if (transPage > totalPages) transPage = totalPages;
  const start = (transPage - 1) * TRANS_PER_PAGE;
  const pageData = filtered.slice(start, start + TRANS_PER_PAGE);

  const tbody = document.getElementById('transactionsBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Tidak ada transaksi</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(t => {
      const items = transItemsMap[t.id] || [];
      const label = items.length > 3
        ? items.slice(0, 3).join(', ') + ' +' + (items.length - 3) + ' lainnya'
        : (items.join(', ') || '#' + String(t.id).padStart(6, '0'));
      return '<tr>' +
        '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + escapeHtml(items.join(', ')) + '">' + escapeHtml(label) + '</td>' +
        '<td>' + formatRupiah(t.total_amount) + '</td>' +
        '<td>' + formatRupiah(t.discount) + '</td>' +
        '<td>' + formatRupiah(t.paid_amount) + '</td>' +
        '<td><span class="badge bg-' + (t.payment_method === 'tunai' ? 'info' : 'dark') + '">' + t.payment_method.toUpperCase() + '</span></td>' +
        '<td>' + escapeHtml(t.cashier_username || '-') + '</td>' +
        '<td><span class="badge bg-' + (t.status === 'completed' ? 'success' : 'secondary') + '">' + (t.status === 'completed' ? 'Selesai' : 'Refund') + '</span></td>' +
        '<td>' + new Date(t.created_at).toLocaleString('id-ID') + '</td>' +
        '<td class="text-nowrap">' +
          '<button class="btn btn-sm btn-outline-success" onclick="downloadReceiptById(' + t.id + ')"><i class="bi bi-download"></i></button> ' +
          '<button class="btn btn-sm btn-outline-info" onclick="showTransactionDetail(' + t.id + ')"><i class="bi bi-eye"></i></button>' +
          (t.status === 'completed' ? ' <button class="btn btn-sm btn-outline-warning" onclick="refundTransaction(' + t.id + ')"><i class="bi bi-arrow-return-left"></i></button>' : '') +
        '</td>' +
      '</tr>';
    }).join('');
  }

  renderSortArrows('transactionsTable', transSortCol, transSortDir);
  renderPaginationBar('trans', transPage, totalPages, filtered.length, 'changePage');
}

function changePage(page) { transPage = page; renderTransactionsTable(); }

async function showTransactionDetail(id) {
  try {
    const trans = await db.getTransaction(id);
    const items = await db.getTransactionItems(id);

    const html = `
      <p><strong>ID:</strong> #${String(trans.id).padStart(6, '0')}</p>
      <p><strong>Tanggal:</strong> ${new Date(trans.created_at).toLocaleString('id-ID')}</p>
      <p><strong>Kasir:</strong> ${escapeHtml(trans.cashier_username || '-')}</p>
      <p><strong>Status:</strong> <span class="badge bg-${trans.status === 'completed' ? 'success' : 'secondary'}">${trans.status === 'completed' ? 'Selesai' : 'Refund'}</span></p>
      <hr>
      <table class="table table-sm">
        <thead><tr><th>Produk</th><th>Qty</th><th>Harga</th><th>Subtotal</th></tr></thead>
        <tbody>
          ${items.map(item => `
            <tr>
              <td>
                ${escapeHtml(item.product_name)}
                ${item.note ? `<div class="small text-primary"><i class="bi bi-phone"></i> ${escapeHtml(item.note)}</div>` : ''}
              </td>
              <td>${item.quantity}</td>
              <td>${formatRupiah(item.price)}</td>
              <td>${formatRupiah(item.subtotal)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <hr>
      <p><strong>Subtotal:</strong> ${formatRupiah(items.reduce((s, i) => s + i.subtotal, 0))}</p>
      <p><strong>Diskon:</strong> ${formatRupiah(trans.discount)}</p>
      <p><strong>Total:</strong> ${formatRupiah(trans.total_amount)}</p>
      <p><strong>Bayar (${trans.payment_method.toUpperCase()}):</strong> ${formatRupiah(trans.paid_amount)}</p>
      <p><strong>Kembali:</strong> ${formatRupiah(trans.change_amount)}</p>
      <hr>
      <div class="d-flex gap-2">
        <button class="btn btn-sm btn-primary" onclick="printReceiptFromDetail(${trans.id})">
          <i class="bi bi-printer"></i> Cetak
        </button>
        <button class="btn btn-sm btn-outline-primary" onclick="downloadReceiptById(${trans.id})">
          <i class="bi bi-download"></i> Download
        </button>
      </div>
    `;

    document.getElementById('transactionDetail').innerHTML = html;
    new bootstrap.Modal(document.getElementById('transactionModal')).show();
  } catch (err) {
    showToast('Gagal memuat detail transaksi', 'error');
  }
}

async function refundTransaction(id) {
  if (!(await showConfirm('Yakin ingin refund transaksi #' + String(id).padStart(6, '0') + '? Stok akan dikembalikan.'))) return;
  try {
    await db.refundTransaction(id);
    showToast('Transaksi berhasil direfund', 'success');
    loadTransactionsTable();
    loadDashboard();
    loadReportPreview();
  } catch (err) {
    showToast('Gagal refund: ' + err.message, 'error');
  }
}

// ===================== EXPORT XLS =====================
function safeSheetName(raw, usedSet) {
  let clean = String(raw || 'Kategori').replace(/[\\/?*\[\]:]/g, ' ').trim();
  if (!clean) clean = 'Kategori';
  clean = clean.slice(0, 31);
  let candidate = clean;
  let n = 2;
  while (usedSet.has(candidate.toLowerCase())) {
    const suffix = ' ' + n;
    candidate = clean.slice(0, 31 - suffix.length) + suffix;
    n++;
  }
  usedSet.add(candidate.toLowerCase());
  return candidate;
}

async function exportSalesXLS() {
  try {
    const fromEl = document.getElementById('filterFrom');
    const toEl = document.getElementById('filterTo');
    const from = (fromEl ? fromEl.value : currentFilterFrom) || '';
    const to = (toEl ? toEl.value : currentFilterTo) || '';
    const catInfo = getSelectedCategoryInfo();
    const rawData = (from || to)
      ? await db.getTransactionsByDate(from, to, 5000)
      : await db.getTransactions(5000);

    if (!rawData.length) {
      showToast('Tidak ada transaksi untuk diexport', 'warning');
      return;
    }

    const prodCatMap = await buildProductCategoryLookup();
    const rawItems = await db.getTransactionItemsBatch(rawData.map(t => t.id));
    const allEnrichedItems = rawItems.map(it => {
      const meta = resolveItemCategory(it, prodCatMap);
      return Object.assign({}, it, meta);
    });

    const filteredItems = catInfo.id === 'all'
      ? allEnrichedItems
      : allEnrichedItems.filter(it => it.category_id === catInfo.id);

    const itemsByTx = {};
    filteredItems.forEach(it => {
      if (!itemsByTx[it.transaction_id]) itemsByTx[it.transaction_id] = [];
      itemsByTx[it.transaction_id].push(it);
    });

    const data = catInfo.id === 'all'
      ? rawData
      : rawData.filter(t => (itemsByTx[t.id] || []).length > 0);

    if (!data.length) {
      showToast(`Tidak ada transaksi kategori ${catInfo.name} untuk diexport`, 'warning');
      return;
    }

    const completed = data.filter(t => t.status === 'completed');
    const refunded = data.filter(t => t.status === 'refunded');
    const completedIds = new Set(completed.map(t => t.id));
    const txById = {};
    rawData.forEach(t => { txById[t.id] = t; });

    const completedFilteredItems = filteredItems.filter(it => completedIds.has(it.transaction_id));
    const totalOmset = catInfo.id === 'all'
      ? completed.reduce((s, t) => s + t.total_amount, 0)
      : completedFilteredItems.reduce((s, it) => s + it.subtotal, 0);
    const totalQty = completedFilteredItems.reduce((s, it) => s + it.quantity, 0);
    const totalDiskon = completed.reduce((s, t) => s + t.discount, 0);
    const count = completed.length;
    const avg = count ? Math.round(totalOmset / count) : 0;
    const tunaiTrans = completed.filter(t => t.payment_method === 'tunai');
    const qrisTrans = completed.filter(t => t.payment_method === 'qris');
    let tunaiCount, tunaiTotal, qrisCount, qrisTotal;
    if (catInfo.id === 'all') {
      tunaiCount = tunaiTrans.length;
      tunaiTotal = tunaiTrans.reduce((s, t) => s + t.total_amount, 0);
      qrisCount = qrisTrans.length;
      qrisTotal = qrisTrans.reduce((s, t) => s + t.total_amount, 0);
    } else {
      const tunaiItems = completedFilteredItems.filter(it => (txById[it.transaction_id]?.payment_method || 'tunai') === 'tunai');
      const qrisItems = completedFilteredItems.filter(it => (txById[it.transaction_id]?.payment_method || 'tunai') === 'qris');
      tunaiCount = tunaiItems.reduce((s, it) => s + it.quantity, 0);
      tunaiTotal = tunaiItems.reduce((s, it) => s + it.subtotal, 0);
      qrisCount = qrisItems.reduce((s, it) => s + it.quantity, 0);
      qrisTotal = qrisItems.reduce((s, it) => s + it.subtotal, 0);
    }
    const refundTotal = refunded.reduce((s, t) => s + t.total_amount, 0);

    let estProfit = 0;
    let itemsWithCost = 0;
    filteredItems.forEach(it => {
      if (completedIds.has(it.transaction_id) && it.cost_price !== null && it.cost_price !== undefined) {
        estProfit += (it.price - it.cost_price) * it.quantity;
        itemsWithCost++;
      }
    });

    const periodeText = from && to ? `${from} s/d ${to}` : from ? `Dari ${from}` : to ? `Sampai ${to}` : 'Semua';
    const now = new Date().toLocaleString('id-ID');
    const storeSlug = STORE_INFO.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'konter-pos';
    const catSlug = catInfo.id === 'all' ? 'semua' : catInfo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const ws = XLSX.utils.aoa_to_sheet([]);
    XLSX.utils.sheet_add_aoa(ws, [
      [`LAPORAN PENJUALAN - ${STORE_INFO.name}`],
      [`Periode: ${periodeText}`],
      [`Kategori: ${catInfo.name}`],
      [`Diexport: ${now}`],
      [],
      ['RINGKASAN'],
      [catInfo.id === 'all' ? 'Total Omset' : `Omset Kategori (${catInfo.name})`, totalOmset],
      ['Total Qty Terjual', totalQty],
      ['Estimasi Laba (item bermodal)', itemsWithCost > 0 ? estProfit : 'Belum ada data modal'],
      ['Total Transaksi', count],
      ['Rata-rata per Transaksi', avg],
      ['Total Diskon (transaksi)', totalDiskon],
      [catInfo.id === 'all' ? 'Tunai (trx / Rp)' : `Tunai ${catInfo.name} (qty / Rp)`, tunaiCount + ' / ' + tunaiTotal],
      [catInfo.id === 'all' ? 'QRIS (trx / Rp)' : `QRIS ${catInfo.name} (qty / Rp)`, qrisCount + ' / ' + qrisTotal],
      ['Refund', refunded.length + ' / ' + refundTotal],
      [],
      ['DETAIL TRANSAKSI'],
      [],
    ], { origin: 'A1' });

    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }];

    const headers = [
      'ID Transaksi',
      catInfo.id === 'all' ? 'Daftar Item' : `Item (${catInfo.name})`,
      catInfo.id === 'all' ? 'Total' : `Subtotal ${catInfo.name}`,
      'Diskon', 'Bayar', 'Kembali', 'Metode', 'Kasir', 'Status', 'Tanggal'
    ];
    XLSX.utils.sheet_add_aoa(ws, [headers], { origin: { r: 18, c: 0 } });

    const rows = data.map(t => {
      const txItems = itemsByTx[t.id] || [];
      const itemSummary = txItems.map(it => {
        const notePart = it.note ? ` (${it.note})` : '';
        return `${it.product_name}${notePart} x${it.quantity}`;
      }).join(', ');
      const rowAmount = catInfo.id === 'all'
        ? t.total_amount
        : txItems.reduce((s, it) => s + it.subtotal, 0);
      return [
        '#' + String(t.id).padStart(6, '0'),
        itemSummary || '-',
        rowAmount,
        t.discount,
        t.paid_amount,
        t.change_amount,
        t.payment_method.toUpperCase(),
        t.cashier_username || '-',
        t.status,
        new Date(t.created_at).toLocaleString('id-ID')
      ];
    });
    XLSX.utils.sheet_add_aoa(ws, rows, { origin: { r: 19, c: 0 } });

    ws['!cols'] = [
      { wch: 14 }, { wch: 42 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
      { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 22 }
    ];

    // Sheet 2: Detail Item Terjual (1 baris per item)
    const itemHeaders = ['ID Transaksi', 'Tanggal', 'Status', 'Kategori', 'Nama Produk', 'Catatan Tipe HP', 'Qty', 'Harga Jual', 'Harga Modal', 'Subtotal', 'Est. Laba', 'Kasir', 'Metode'];
    const itemRows = filteredItems.map(it => {
      const t = txById[it.transaction_id] || {};
      const hasCost = it.cost_price !== null && it.cost_price !== undefined;
      const profit = (hasCost && t.status === 'completed') ? (it.price - it.cost_price) * it.quantity : '';
      return [
        '#' + String(it.transaction_id).padStart(6, '0'),
        t.created_at ? new Date(t.created_at).toLocaleString('id-ID') : '-',
        t.status || '-',
        it.category_name || 'Tanpa Kategori',
        it.product_name,
        it.note || '',
        it.quantity,
        it.price,
        hasCost ? it.cost_price : '',
        it.subtotal,
        profit,
        t.cashier_username || '-',
        (t.payment_method || '').toUpperCase()
      ];
    });
    const wsItems = XLSX.utils.aoa_to_sheet([itemHeaders, ...itemRows]);
    wsItems['!cols'] = [
      { wch: 14 }, { wch: 22 }, { wch: 11 }, { wch: 16 }, { wch: 30 }, { wch: 18 },
      { wch: 6 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }
    ];

    // Sheet 3: Rekap Per Kategori (hanya dari transaksi completed)
    const allCompletedIds = new Set(rawData.filter(t => t.status === 'completed').map(t => t.id));
    const rekapMap = {};
    const rekapSource = catInfo.id === 'all' ? allEnrichedItems : filteredItems;
    rekapSource.forEach(it => {
      if (!allCompletedIds.has(it.transaction_id)) return;
      const cName = it.category_name || 'Tanpa Kategori';
      if (!rekapMap[cName]) rekapMap[cName] = { qty: 0, omset: 0, tunai: 0, qris: 0, modal: 0, laba: 0, hasCost: false };
      rekapMap[cName].qty += it.quantity;
      rekapMap[cName].omset += it.subtotal;
      const pm = (txById[it.transaction_id]?.payment_method || 'tunai').toLowerCase();
      if (pm === 'tunai') rekapMap[cName].tunai += it.subtotal;
      else rekapMap[cName].qris += it.subtotal;
      if (it.cost_price !== null && it.cost_price !== undefined) {
        rekapMap[cName].modal += it.cost_price * it.quantity;
        rekapMap[cName].laba += (it.price - it.cost_price) * it.quantity;
        rekapMap[cName].hasCost = true;
      }
    });
    const rekapHeaders = ['Kategori', 'Total Qty Terjual', 'Total Omset', 'Omset Tunai', 'Omset QRIS', 'Total Modal (Tercatat)', 'Estimasi Laba'];
    const rekapRows = Object.keys(rekapMap).sort().map(name => {
      const r = rekapMap[name];
      return [name, r.qty, r.omset, r.tunai, r.qris, r.hasCost ? r.modal : '', r.hasCost ? r.laba : ''];
    });
    const wsRekap = XLSX.utils.aoa_to_sheet([rekapHeaders, ...rekapRows]);
    wsRekap['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 22 }, { wch: 16 }];

    const wb = XLSX.utils.book_new();
    const usedSheetNames = new Set(['penjualan', 'detail item', 'rekap kategori', 'pengeluaran kas']);
    XLSX.utils.book_append_sheet(wb, ws, 'Penjualan');
    XLSX.utils.book_append_sheet(wb, wsItems, 'Detail Item');
    XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Kategori');

    const periodExpenses = await db.getExpensesByDate(from, to, 5000);
    if (periodExpenses.length) {
      const expTotal = periodExpenses.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);
      const wsExp = XLSX.utils.aoa_to_sheet([
        [`PENGELUARAN KAS LACI - ${STORE_INFO.name}`],
        [`Periode: ${periodeText}`],
        ['Total Pengeluaran Kas', expTotal],
        [],
        ['Waktu', 'Keterangan', 'Nominal', 'Kasir'],
        ...periodExpenses.map(e => [
          new Date(e.created_at).toLocaleString('id-ID'),
          e.description,
          e.amount,
          e.created_by || 'kasir'
        ])
      ]);
      wsExp['!cols'] = [{ wch: 22 }, { wch: 38 }, { wch: 14 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, wsExp, 'Pengeluaran Kas');
    }

    // Jika pilih "Semua Kategori", buat tab Excel terpisah untuk masing-masing kategori yang terjual
    if (catInfo.id === 'all') {
      const itemsByCatName = {};
      allEnrichedItems.forEach(it => {
        const cName = it.category_name || 'Tanpa Kategori';
        if (!itemsByCatName[cName]) itemsByCatName[cName] = [];
        itemsByCatName[cName].push(it);
      });

      const catItemHeaders = ['ID Transaksi', 'Tanggal', 'Status', 'Nama Produk', 'Catatan Tipe HP', 'Qty', 'Harga Jual', 'Harga Modal', 'Subtotal', 'Est. Laba', 'Kasir', 'Metode'];
      Object.keys(itemsByCatName).sort().forEach(cName => {
        const list = itemsByCatName[cName];
        const compList = list.filter(it => allCompletedIds.has(it.transaction_id));
        const cQty = compList.reduce((s, it) => s + it.quantity, 0);
        const cOmset = compList.reduce((s, it) => s + it.subtotal, 0);
        let cTunaiQty = 0, cTunaiTotal = 0, cQrisQty = 0, cQrisTotal = 0;
        let cModal = 0, cLaba = 0, cHasCost = false;
        compList.forEach(it => {
          const pm = (txById[it.transaction_id]?.payment_method || 'tunai').toLowerCase();
          if (pm === 'tunai') {
            cTunaiQty += it.quantity;
            cTunaiTotal += it.subtotal;
          } else {
            cQrisQty += it.quantity;
            cQrisTotal += it.subtotal;
          }
          if (it.cost_price !== null && it.cost_price !== undefined) {
            cModal += it.cost_price * it.quantity;
            cLaba += (it.price - it.cost_price) * it.quantity;
            cHasCost = true;
          }
        });

        const wsCat = XLSX.utils.aoa_to_sheet([]);
        XLSX.utils.sheet_add_aoa(wsCat, [
          [`LAPORAN KATEGORI: ${cName.toUpperCase()} - ${STORE_INFO.name}`],
          [`Periode: ${periodeText}`],
          [],
          ['Total Qty Terjual', cQty],
          ['Total Omset', cOmset],
          ['Tunai (qty / Rp)', `${cTunaiQty} / ${cTunaiTotal}`],
          ['QRIS (qty / Rp)', `${cQrisQty} / ${cQrisTotal}`],
          ['Total Modal (Tercatat)', cHasCost ? cModal : 'Belum ada data modal'],
          ['Estimasi Laba', cHasCost ? cLaba : 'Belum ada data modal'],
          [],
          catItemHeaders
        ], { origin: 'A1' });

        wsCat['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 11 } }];

        const cRows = list.map(it => {
          const t = txById[it.transaction_id] || {};
          const hasCost = it.cost_price !== null && it.cost_price !== undefined;
          const profit = (hasCost && t.status === 'completed') ? (it.price - it.cost_price) * it.quantity : '';
          return [
            '#' + String(it.transaction_id).padStart(6, '0'),
            t.created_at ? new Date(t.created_at).toLocaleString('id-ID') : '-',
            t.status || '-',
            it.product_name,
            it.note || '',
            it.quantity,
            it.price,
            hasCost ? it.cost_price : '',
            it.subtotal,
            profit,
            t.cashier_username || '-',
            (t.payment_method || '').toUpperCase()
          ];
        });
        XLSX.utils.sheet_add_aoa(wsCat, cRows, { origin: { r: 11, c: 0 } });
        wsCat['!cols'] = [
          { wch: 14 }, { wch: 22 }, { wch: 11 }, { wch: 30 }, { wch: 18 },
          { wch: 6 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }
        ];

        XLSX.utils.book_append_sheet(wb, wsCat, safeSheetName(cName, usedSheetNames));
      });
    }

    await saveWorkbookXLSX(wb, `${storeSlug}-penjualan-${catSlug}-${periodeText.replace(/[^a-zA-Z0-9]/g, '-')}.xlsx`);
  } catch (err) {
    showToast('Gagal export: ' + err.message, 'error');
  }
}

async function exportStokXLS() {
  try {
    const data = await db.getProducts();
    const storeSlug = STORE_INFO.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'konter-pos';
    const rows = data.map(p => ({
      'ID': p.id,
      'Nama Produk': p.name,
      'Kategori': p.category_name || '',
      'Harga Jual': p.price,
      'Harga Modal': p.cost_price != null ? p.cost_price : '',
      'Stok': p.stock,
      'Barcode': p.barcode || '',
      'Log Tipe HP': (p.device_logs || []).map(l => `${l.device_name} (${l.usage_count}x)`).join(', ')
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stok');
    await saveWorkbookXLSX(wb, `${storeSlug}-stok.xlsx`);
  } catch (err) {
    showToast('Gagal export: ' + err.message, 'error');
  }
}

// ===================== IMPORT CSV =====================
function previewCSV() {
  const fileInput = document.getElementById('csvFileInput');
  const file = fileInput.files[0];
  if (!file) { showToast('Pilih file CSV terlebih dahulu', 'warning'); return; }

  const reader = new FileReader();
  reader.onload = function (e) {
    const text = e.target.result;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l);
    csvData = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVLine(lines[i]);
      if (cols.length >= 3) {
        const name = cols[0].replace(/^"(.*)"$/, '$1').trim();
        const price = parseInt(cols[1].replace(/[^0-9]/g, ''), 10) || 0;
        const stock = parseInt(cols[2].replace(/[^0-9]/g, ''), 10) || 0;
        const category = cols[3] ? cols[3].replace(/^"(.*)"$/, '$1').trim() : '';
        const costRaw = cols[4] ? cols[4].replace(/[^0-9]/g, '') : '';
        const cost_price = costRaw ? parseInt(costRaw, 10) : null;
        const barcode = cols[5] ? cols[5].replace(/^"(.*)"$/, '$1').trim() : null;
        if (name && price > 0) {
          csvData.push({ name, price, stock, category, cost_price, barcode, line: i });
        }
      }
    }

    let html = `<p class="mb-2">Ditemukan <strong>${csvData.length}</strong> produk untuk diimport:</p>
      <div class="table-responsive" style="max-height:300px;overflow-y:auto;">
      <table class="table table-sm table-bordered">
        <thead><tr><th>#</th><th>Nama</th><th>Kategori</th><th>Harga</th><th>Modal</th><th>Stok</th><th>Barcode</th></tr></thead>
        <tbody>`;
    csvData.forEach((d, idx) => {
      html += `<tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(d.name)}</td>
        <td>${escapeHtml(d.category || '-')}</td>
        <td>${formatRupiah(d.price)}</td>
        <td>${d.cost_price != null ? formatRupiah(d.cost_price) : '-'}</td>
        <td>${d.stock}</td>
        <td>${escapeHtml(d.barcode || '-')}</td>
      </tr>`;
    });
    html += `</tbody></table></div>`;
    document.getElementById('csvPreview').innerHTML = html;
    document.getElementById('importBtn').disabled = csvData.length === 0;
  };
  reader.readAsText(file);
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

async function importCSV() {
  if (!csvData.length) { showToast('Tidak ada data untuk diimport', 'warning'); return; }

  document.getElementById('importBtn').disabled = true;
  document.getElementById('importBtn').innerHTML = '<span class="spinner-border spinner-border-sm"></span> Mengimport...';

  let success = 0;
  let errors = 0;

  try {
    await loadCategories();
    const catByName = {};
    allCategories.forEach(c => { catByName[c.name.toLowerCase()] = c.id; });

    const existing = await db.getProducts();
    const existingMap = {};
    existing.forEach(p => { existingMap[p.name.toLowerCase()] = p; });

    for (const item of csvData) {
      try {
        let catId = null;
        if (item.category) {
          const ck = item.category.toLowerCase();
          if (catByName[ck]) {
            catId = catByName[ck];
          } else {
            const created = await db.addCategory(item.category, ck.includes('tg') || ck.includes('tempered') || ck.includes('hydrogel'));
            catByName[ck] = created.id;
            catId = created.id;
          }
        }
        const key = item.name.toLowerCase();
        if (existingMap[key]) {
          const upd = { price: item.price, stock: item.stock };
          if (catId !== null) upd.category_id = catId;
          if (item.cost_price !== null) upd.cost_price = item.cost_price;
          if (item.barcode) upd.barcode = item.barcode;
          await db.updateProduct(existingMap[key].id, upd);
        } else {
          await db.addProduct({
            name: item.name,
            price: item.price,
            stock: item.stock,
            category_id: catId,
            cost_price: item.cost_price,
            barcode: item.barcode
          });
        }
        success++;
      } catch (e) {
        errors++;
      }
    }

    showToast(`Import selesai! ${success} berhasil, ${errors} gagal.`, success > 0 ? 'success' : 'warning');
    document.getElementById('csvPreview').innerHTML = '';
    csvData = [];
    document.getElementById('importBtn').disabled = true;
    await loadCategories();
    loadProductsTable();
    loadDashboard();
  } catch (err) {
    showToast('Gagal import: ' + err.message, 'error');
  } finally {
    document.getElementById('importBtn').innerHTML = '<i class="bi bi-database"></i> Impor ke Database';
  }
}

// ===================== SHIFTS =====================
function formatShiftDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function loadShiftsTable() {
  try {
    const shifts = await db.getShifts(50);
    allShifts = await Promise.all(shifts.map(async s => {
      const sales = await db.getShiftSales(s.id);
      s.sales_total = sales.total;
      s.sales_count = sales.count;
      return s;
    }));
    shiftPage = 1;
    document.getElementById('shiftSearch').value = '';
    renderShiftsTable();
  } catch (err) {
    console.error('Load shifts error:', err);
  }
}

function renderShiftsTable() {
  const s = document.getElementById('shiftSearch').value.trim().toLowerCase();
  let filtered = allShifts;
  if (s) {
    filtered = allShifts.filter(sh => {
      const diff = sh.difference !== null ? sh.difference : 0;
      return ['#' + sh.id, sh.opened_by, sh.closed_by || '-', String(sh.opening_cash), String(diff), formatRupiah(sh.sales_total), String(sh.sales_count), formatShiftDate(sh.opened_at), formatShiftDate(sh.closed_at), sh.status].some(f => (f || '').toLowerCase().includes(s));
    });
  }
  filtered.sort((a, b) => {
    let va = a[shiftSortCol]; let vb = b[shiftSortCol];
    if (shiftSortCol === 'opened_at' || shiftSortCol === 'closed_at') { va = va ? new Date(va).getTime() : 0; vb = vb ? new Date(vb).getTime() : 0; }
    if (va == null) va = ''; if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return shiftSortDir === 'asc' ? -1 : 1;
    if (va > vb) return shiftSortDir === 'asc' ? 1 : -1;
    return 0;
  });
  const totalPages = Math.ceil(filtered.length / SHIFT_PER_PAGE) || 1;
  if (shiftPage > totalPages) shiftPage = totalPages;
  const start = (shiftPage - 1) * SHIFT_PER_PAGE;
  const pageData = filtered.slice(start, start + SHIFT_PER_PAGE);
  const tbody = document.getElementById('shiftsBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Tidak ada shift</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(sh => {
      const diff = sh.difference !== null ? sh.difference : 0;
      let diffClass = 'text-muted', diffLabel = '-';
      if (sh.status === 'closed') {
        if (diff === 0) { diffClass = 'text-success'; diffLabel = formatRupiah(diff) + ' (PAS)'; }
        else if (diff > 0) { diffClass = 'text-warning'; diffLabel = formatRupiah(diff) + ' (LEBIH)'; }
        else { diffClass = 'text-danger'; diffLabel = formatRupiah(diff) + ' (KURANG)'; }
      }
      return '<tr>' +
        '<td>#' + sh.id + '</td>' +
        '<td>' + escapeHtml(sh.opened_by) + '</td>' +
        '<td>' + formatShiftDate(sh.opened_at) + '</td>' +
        '<td>' + (sh.closed_at ? formatShiftDate(sh.closed_at) : '<span class="badge bg-success">Buka</span>') + '</td>' +
        '<td>' + escapeHtml(sh.closed_by || '-') + '</td>' +
        '<td>' + formatRupiah(sh.sales_total) + '</td>' +
        '<td>' + sh.sales_count + '</td>' +
        '<td class="' + diffClass + ' fw-semibold">' + diffLabel + '</td>' +
        '<td><button class="btn btn-sm btn-outline-info" onclick="showShiftDetail(' + sh.id + ')"><i class="bi bi-eye"></i></button></td>' +
      '</tr>';
    }).join('');
  }
  renderSortArrows('shiftsTable', shiftSortCol, shiftSortDir);
  renderPaginationBar('shift', shiftPage, totalPages, filtered.length, 'changeShiftPage');
}

function changeShiftPage(page) { shiftPage = page; renderShiftsTable(); }

async function showShiftDetail(shiftId) {
  try {
    const shifts = await db.getShifts(500);
    const shift = shifts.find(s => s.id === shiftId);
    if (!shift) { showToast('Shift tidak ditemukan', 'warning'); return; }

    const [sales, trans, expenses] = await Promise.all([
      db.getShiftSales(shiftId),
      db.getShiftTransactions(shiftId, 2000),
      db.getShiftExpenses(shiftId)
    ]);
    const shiftTrans = trans.filter(t => t.status === 'completed');
    const expenseTotal = expenses.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);

    const expectedCash = shift.opening_cash + sales.total_tunai - expenseTotal;
    const diff = shift.difference !== null ? shift.difference : 0;
    let diffBadge = '';
    if (shift.status === 'closed') {
      if (diff === 0) diffBadge = '<span class="badge bg-success">PAS</span>';
      else if (diff > 0) diffBadge = `<span class="badge bg-warning text-dark">LEBIH ${formatRupiah(diff)}</span>`;
      else diffBadge = `<span class="badge bg-danger">KURANG ${formatRupiah(Math.abs(diff))}</span>`;
    } else {
      diffBadge = '<span class="badge bg-primary">Belum tutup</span>';
    }

    let html = `
      <div class="row g-3 mb-3">
        <div class="col-sm-6">
          <div class="card bg-light h-100">
            <div class="card-body p-3">
              <h6 class="fw-bold mb-2">Info Shift</h6>
              <div class="small">
                <div class="mb-1"><span class="text-muted">ID:</span> #${shift.id}</div>
                <div class="mb-1"><span class="text-muted">Dibuka Oleh:</span> ${escapeHtml(shift.opened_by)}</div>
                <div class="mb-1"><span class="text-muted">Jam Buka:</span> ${formatShiftDate(shift.opened_at)}</div>
                <div class="mb-1"><span class="text-muted">Jam Tutup:</span> ${shift.closed_at ? formatShiftDate(shift.closed_at) : '-'}</div>
                <div class="mb-1"><span class="text-muted">Ditutup Oleh:</span> ${escapeHtml(shift.closed_by || '-')}</div>
                <div class="mb-1"><span class="text-muted">Status:</span> <span class="badge bg-${shift.status === 'open' ? 'success' : 'secondary'}">${shift.status.toUpperCase()}</span></div>
                ${shift.notes ? `<div class="mb-1"><span class="text-muted">Catatan:</span> ${escapeHtml(shift.notes)}</div>` : ''}
              </div>
            </div>
          </div>
        </div>
        <div class="col-sm-6">
          <div class="card bg-light h-100">
            <div class="card-body p-3">
              <h6 class="fw-bold mb-2">Keuangan</h6>
              <div class="small">
                <div class="mb-1"><span class="text-muted">Uang Awal:</span> ${formatRupiah(shift.opening_cash)}</div>
                <div class="mb-1"><span class="text-muted">Pengeluaran Kas (${expenses.length}x):</span> <span class="${expenseTotal > 0 ? 'text-danger fw-semibold' : ''}">${expenseTotal > 0 ? '-' + formatRupiah(expenseTotal) : 'Rp0'}</span></div>
                <div class="mb-1"><span class="text-muted">Total Penjualan:</span> ${formatRupiah(sales.total)}</div>
                <div class="mb-1"><span class="text-muted">Tunai:</span> ${formatRupiah(sales.total_tunai)}</div>
                <div class="mb-1"><span class="text-muted">QRIS:</span> ${formatRupiah(sales.total_qris)}</div>
                <div class="mb-1"><span class="text-muted">Total Transaksi:</span> ${sales.count}</div>
                <hr class="my-1">
                <div class="mb-1"><span class="text-muted">Uang Diharapkan:</span> ${formatRupiah(expectedCash)}</div>
                <div class="mb-1"><span class="text-muted">Uang Akhir:</span> ${shift.closing_cash !== null ? formatRupiah(shift.closing_cash) : '-'}</div>
                <div class="mb-1"><span class="text-muted">Selisih:</span> ${diffBadge}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <h6 class="fw-bold mb-2">Transaksi dalam Shift Ini</h6>
    `;

    if (expenses.length) {
      html = html.replace('<h6 class="fw-bold mb-2">Transaksi dalam Shift Ini</h6>', `
        <h6 class="fw-bold mb-2 text-danger"><i class="bi bi-cash-stack"></i> Pengeluaran Kas (${formatRupiah(expenseTotal)})</h6>
        <div class="table-responsive mb-3">
          <table class="table table-sm table-bordered">
            <thead><tr><th>Waktu</th><th>Keterangan</th><th>Kasir</th><th>Nominal</th></tr></thead>
            <tbody>
              ${expenses.map(e => `
                <tr>
                  <td>${new Date(e.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td>${escapeHtml(e.description)}</td>
                  <td>${escapeHtml(e.created_by || 'kasir')}</td>
                  <td class="text-danger fw-semibold">-${formatRupiah(e.amount)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <h6 class="fw-bold mb-2">Transaksi dalam Shift Ini</h6>
      `);
    }

    if (!shiftTrans.length) {
      html += '<p class="text-muted small">Belum ada transaksi</p>';
    } else {
      html += `
        <div class="table-responsive">
          <table class="table table-sm table-bordered">
            <thead><tr><th>ID</th><th>Total</th><th>Bayar</th><th>Metode</th><th>Waktu</th></tr></thead>
            <tbody>
              ${shiftTrans.map(t => `
                <tr>
                  <td>#${String(t.id).padStart(6, '0')}</td>
                  <td>${formatRupiah(t.total_amount)}</td>
                  <td>${formatRupiah(t.paid_amount)}</td>
                  <td><span class="badge bg-${t.payment_method === 'tunai' ? 'info' : 'dark'}">${t.payment_method.toUpperCase()}</span></td>
                  <td>${new Date(t.created_at).toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    window._lastShiftDetailForPrint = {
      shiftId: shift.id,
      openedBy: shift.opened_by || 'kasir',
      closedBy: shift.closed_by || '-',
      openedAt: shift.opened_at,
      closedAt: shift.closed_at || '',
      txCount: sales.count,
      totalSales: sales.total,
      totalTunai: sales.total_tunai,
      totalQris: sales.total_qris,
      totalDiscount: shiftTrans.reduce((s, t) => s + (t.discount || 0), 0),
      openingCash: shift.opening_cash || 0,
      expenseTotal,
      expectedCash,
      closingCash: shift.closing_cash !== null ? shift.closing_cash : 0,
      difference: diff,
      notes: shift.notes || '',
      expenses
    };

    html += `
      <hr>
      <div class="d-flex justify-content-end">
        <button class="btn btn-sm btn-primary" onclick="printShiftReceipt(window._lastShiftDetailForPrint)">
          <i class="bi bi-printer"></i> Cetak Struk Shift
        </button>
      </div>
    `;

    document.getElementById('shiftDetail').innerHTML = html;
    new bootstrap.Modal(document.getElementById('shiftDetailModal')).show();
  } catch (err) {
    showToast('Gagal memuat detail shift: ' + err.message, 'error');
  }
}

// ===================== USERS =====================
async function loadUsersTable() {
  try {
    allUsers = await db.getUsers();
    userPage = 1;
    document.getElementById('userSearch').value = '';
    renderUsersTable();
  } catch (err) {
    console.error('Load users error:', err);
  }
}

function renderUsersTable() {
  const s = document.getElementById('userSearch').value.trim().toLowerCase();
  let filtered = allUsers;
  if (s) {
    filtered = allUsers.filter(u => ['#' + u.id, u.username, u.role].some(f => f.toLowerCase().includes(s)));
  }
  filtered.sort((a, b) => {
    let va = a[userSortCol]; let vb = b[userSortCol];
    if (userSortCol === 'created_at' || userSortCol === 'updated_at') { va = va ? new Date(va).getTime() : 0; vb = vb ? new Date(vb).getTime() : 0; }
    if (va == null) va = ''; if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return userSortDir === 'asc' ? -1 : 1;
    if (va > vb) return userSortDir === 'asc' ? 1 : -1;
    return 0;
  });
  const totalPages = Math.ceil(filtered.length / USER_PER_PAGE) || 1;
  if (userPage > totalPages) userPage = totalPages;
  const start = (userPage - 1) * USER_PER_PAGE;
  const pageData = filtered.slice(start, start + USER_PER_PAGE);
  const tbody = document.getElementById('usersBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Tidak ada pengguna</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(u => '<tr>' +
      '<td>' + u.id + '</td>' +
      '<td>' + escapeHtml(u.username) + '</td>' +
      '<td><span class="badge bg-' + (u.role === 'admin' ? 'warning text-dark' : 'info') + '">' + u.role + '</span></td>' +
      '<td>' + (u.created_at ? new Date(u.created_at).toLocaleDateString('id-ID') : '-') + '</td>' +
      '<td>' + (u.updated_at ? new Date(u.updated_at).toLocaleDateString('id-ID') : '-') + '</td>' +
      '<td><button class="btn btn-sm btn-outline-primary" onclick="editUser(' + u.id + ')"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-danger" onclick="deleteUser(' + u.id + ')"><i class="bi bi-trash3"></i></button></td>' +
    '</tr>').join('');
  }
  renderSortArrows('usersTable', userSortCol, userSortDir);
  renderPaginationBar('user', userPage, totalPages, filtered.length, 'changeUserPage');
}

function changeUserPage(page) { userPage = page; renderUsersTable(); }

function showAddUserModal() {
  document.getElementById('userModalTitle').textContent = 'Tambah Pengguna';
  document.getElementById('editUserId').value = '';
  document.getElementById('userUsername').value = '';
  document.getElementById('userPassword').value = '';
  document.getElementById('userRole').value = 'kasir';
  new bootstrap.Modal(document.getElementById('userModal')).show();
}

async function editUser(id) {
  try {
    const users = await db.getUsers();
    const user = users.find(u => u.id === id);
    if (!user) { showToast('User tidak ditemukan', 'warning'); return; }
    document.getElementById('userModalTitle').textContent = 'Ubah Pengguna';
    document.getElementById('editUserId').value = id;
    document.getElementById('userUsername').value = user.username;
    document.getElementById('userPassword').value = '';
    document.getElementById('userRole').value = user.role;
    new bootstrap.Modal(document.getElementById('userModal')).show();
  } catch (err) {
    showToast('Gagal memuat user', 'error');
  }
}

async function saveUser() {
  const id = document.getElementById('editUserId').value;
  const username = document.getElementById('userUsername').value.trim();
  const password = document.getElementById('userPassword').value;
  const role = document.getElementById('userRole').value;

  if (!username) { showToast('Username harus diisi', 'warning'); return; }
  if (!id && !password) { showToast('Password harus diisi', 'warning'); return; }
  if (password && password.length < 4) { showToast('Password minimal 4 karakter', 'warning'); return; }

  try {
    if (id) {
      const upd = { username, role };
      if (password) upd.password = password;
      await db.updateUser(parseInt(id, 10), upd);
    } else {
      await db.addUser(username, password, role);
    }
    bootstrap.Modal.getInstance(document.getElementById('userModal')).hide();
    loadUsersTable();
  } catch (err) {
    showToast('Gagal menyimpan: ' + (err.message.includes('unique') ? 'Username sudah ada' : err.message), 'error');
  }
}

async function deleteUser(id) {
  const target = allUsers.find(u => u.id === id);
  if (target && target.role === 'admin') {
    const adminCount = allUsers.filter(u => u.role === 'admin').length;
    if (adminCount <= 1) {
      showToast('Tidak dapat menghapus satu-satunya akun Admin.', 'warning');
      return;
    }
  }
  if (!(await showConfirm('Yakin ingin menghapus user ini?'))) return;
  try {
    await db.deleteUser(id);
    loadUsersTable();
  } catch (err) {
    showToast('Gagal menghapus: ' + err.message, 'error');
  }
}

// ===================== SETTINGS & BACKUP =====================
function toggleEscposFields() {
  const mode = document.getElementById('setPrinterMode').value;
  const isEscpos = mode === 'escpos';
  document.getElementById('escposPrinterGroup').style.opacity = isEscpos ? '1' : '0.55';
  document.getElementById('escposDrawerGroup').style.opacity = isEscpos ? '1' : '0.55';
}

async function refreshPrintersList(selectedName) {
  const sel = document.getElementById('setPrinterName');
  const current = selectedName !== undefined ? selectedName : sel.value;
  try {
    const printers = await db.listPrinters();
    let html = '<option value="">-- Pilih Printer --</option>';
    printers.forEach(p => {
      html += `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`;
    });
    if (current && !printers.includes(current)) {
      html += `<option value="${escapeHtml(current)}">${escapeHtml(current)} (tersimpan)</option>`;
    }
    sel.innerHTML = html;
    sel.value = current || '';
  } catch (err) {
    console.warn('List printers error:', err);
  }
}

async function loadSettingsPage() {
  try {
    const s = await db.getSettings();
    document.getElementById('setStoreName').value = s.store_name || '';
    document.getElementById('setStoreAddress').value = s.store_address || '';
    document.getElementById('setStorePhone').value = s.store_phone || '';
    document.getElementById('setFooter1').value = s.receipt_footer_1 || '';
    document.getElementById('setFooter2').value = s.receipt_footer_2 || '';
    document.getElementById('setLowStock').value = s.low_stock_threshold || '3';
    document.getElementById('setPrintCopy').checked = s.print_copy !== '0';
    document.getElementById('setPrinterMode').value = s.printer_mode || 'dialog';
    document.getElementById('setPaperSize').value = s.paper_size || '58';
    document.getElementById('setOpenDrawer').checked = s.open_drawer === '1';
    await refreshPrintersList(s.printer_name || '');
    toggleEscposFields();

    const dbPath = await db.getDbPath();
    document.getElementById('dbPathDisplay').textContent = dbPath;

    const isDesktop = db.isTauri();
    document.getElementById('btnBackupDb').disabled = !isDesktop;
    document.getElementById('btnRestoreDb').disabled = !isDesktop;
    document.getElementById('btnTestPrinter').disabled = !isDesktop;
    document.getElementById('btnCheckUpdate').disabled = !isDesktop;
    document.getElementById('btnPickBackupDir').disabled = !isDesktop;
    document.getElementById('btnRunAutoBackupNow').disabled = !isDesktop;
    document.getElementById('settingsAppVersion').textContent = APP_VERSION;

    document.getElementById('setAutoBackupEnabled').checked = s.auto_backup_enabled === '1';
    document.getElementById('setAutoBackupDir').value = s.auto_backup_dir || '';
    document.getElementById('setAutoBackupInterval').value = s.auto_backup_interval || 'daily';
    document.getElementById('setAutoBackupTime').value = s.auto_backup_time || '21:00';
    document.getElementById('setAutoBackupKeep').value = s.auto_backup_keep || '14';
    document.getElementById('autoBackupLastAt').textContent = s.auto_backup_last_at
      ? new Date(s.auto_backup_last_at).toLocaleString('id-ID')
      : 'Belum pernah';
    toggleAutoBackupFields();

    // QRIS preview
    renderQrisSettingsPreview(s.qris_image || '');

    // Mobile print mode (per-device localStorage)
    const mobSel = document.getElementById('setMobilePrintMode');
    if (mobSel) {
      mobSel.value = localStorage.getItem('konter_mobile_print_mode') || 'pc_lan';
    }

    // LAN Mobile Server settings
    const lanToggle = document.getElementById('setLanServerEnabled');
    const lanPort = document.getElementById('setLanServerPort');
    const lanBtn = document.getElementById('btnApplyLan');
    if (lanToggle && lanPort) {
      lanToggle.checked = s.lan_server_enabled === '1';
      lanPort.value = s.lan_server_port || '8787';
      lanToggle.disabled = !isDesktop;
      lanPort.disabled = !isDesktop;
      if (lanBtn) lanBtn.disabled = !isDesktop;
      await refreshLanServerUI();
    }
  } catch (err) {
    console.error('Load settings error:', err);
  }
}

function renderQrisSettingsPreview(dataUrl) {
  const img = document.getElementById('qrisPreviewImg');
  const empty = document.getElementById('qrisPreviewEmpty');
  const btnDel = document.getElementById('btnRemoveQris');
  if (!img || !empty || !btnDel) return;
  if (dataUrl) {
    img.src = dataUrl;
    img.classList.remove('d-none');
    empty.classList.add('d-none');
    btnDel.classList.remove('d-none');
  } else {
    img.src = '';
    img.classList.add('d-none');
    empty.classList.remove('d-none');
    btnDel.classList.add('d-none');
  }
}

function handleQrisUpload(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = async function () {
      const maxDim = 640;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w >= h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      try {
        await db.saveSettings({ qris_image: dataUrl });
        await loadStoreInfo();
        renderQrisSettingsPreview(dataUrl);
        showToast('Gambar QRIS konter berhasil disimpan', 'success');
      } catch (err) {
        showToast('Gagal menyimpan QRIS: ' + err.message, 'error');
      }
      input.value = '';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function removeQrisImage() {
  if (!(await showConfirm('Hapus gambar QRIS konter?'))) return;
  try {
    await db.saveSettings({ qris_image: '' });
    await loadStoreInfo();
    renderQrisSettingsPreview('');
    showToast('Gambar QRIS dihapus', 'info');
  } catch (err) {
    showToast('Gagal menghapus QRIS: ' + err.message, 'error');
  }
}

function saveMobilePrintMode(showMsg) {
  const sel = document.getElementById('setMobilePrintMode');
  if (!sel) return;
  localStorage.setItem('konter_mobile_print_mode', sel.value || 'pc_lan');
  if (showMsg) {
    showToast('Mode cetak HP disimpan', 'success');
  }
}

async function refreshLanServerUI() {
  const box = document.getElementById('lanStatusBox');
  const urlEl = document.getElementById('lanUrlText');
  const qrEl = document.getElementById('lanQrContainer');
  if (!box || !urlEl || !qrEl) return;
  try {
    const st = await db.getLanServerStatus();
    if (st && st.running && st.url) {
      box.classList.remove('d-none');
      urlEl.textContent = st.url;
      qrEl.innerHTML = '';
      if (typeof QRCode !== 'undefined') {
        new QRCode(qrEl, {
          text: st.url,
          width: 148,
          height: 148,
          colorDark: '#0F2744',
          colorLight: '#ffffff'
        });
      }
    } else {
      box.classList.add('d-none');
      qrEl.innerHTML = '';
    }
  } catch (err) {
    console.warn('LAN status error:', err);
  }
}

async function applyLanServerSettings() {
  if (!db.isTauri()) {
    showToast('Server LAN hanya dapat dikontrol dari aplikasi PC', 'warning');
    return;
  }
  const enabled = document.getElementById('setLanServerEnabled').checked;
  const port = Math.min(65535, Math.max(1024, parseInt(document.getElementById('setLanServerPort').value, 10) || 8787));
  document.getElementById('setLanServerPort').value = String(port);
  try {
    await db.saveSettings({
      lan_server_enabled: enabled ? '1' : '0',
      lan_server_port: String(port)
    });
    if (enabled) {
      const st = await db.startLanServer(port);
      showToast('Server LAN aktif di ' + st.url, 'success');
    } else {
      await db.stopLanServer();
      showToast('Server LAN dimatikan', 'info');
    }
    await refreshLanServerUI();
  } catch (err) {
    showToast('Gagal mengatur server LAN: ' + err, 'error');
    document.getElementById('setLanServerEnabled').checked = false;
    await refreshLanServerUI();
  }
}

function copyLanUrl() {
  const txt = document.getElementById('lanUrlText')?.textContent || '';
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast('Link LAN disalin: ' + txt, 'success'));
  } else {
    showToast('URL: ' + txt, 'info');
  }
}

async function saveStoreSettings() {
  const storeName = document.getElementById('setStoreName').value.trim();
  if (!storeName) { showToast('Nama konter tidak boleh kosong', 'warning'); return; }
  const printerMode = document.getElementById('setPrinterMode').value;
  const printerName = document.getElementById('setPrinterName').value;
  if (printerMode === 'escpos' && !printerName && db.isTauri()) {
    showToast('Pilih printer Windows terlebih dahulu untuk mode Direct Print ESC/POS', 'warning');
    return;
  }
  try {
    await db.saveSettings({
      store_name: storeName,
      store_address: document.getElementById('setStoreAddress').value.trim(),
      store_phone: document.getElementById('setStorePhone').value.trim(),
      receipt_footer_1: document.getElementById('setFooter1').value.trim(),
      receipt_footer_2: document.getElementById('setFooter2').value.trim(),
      low_stock_threshold: String(parseInt(document.getElementById('setLowStock').value, 10) || 3),
      print_copy: document.getElementById('setPrintCopy').checked ? '1' : '0',
      printer_mode: printerMode,
      printer_name: printerName,
      paper_size: document.getElementById('setPaperSize').value || '58',
      open_drawer: document.getElementById('setOpenDrawer').checked ? '1' : '0'
    });
    await loadStoreInfo();
    loadDashboard();
    loadProductsTable();
    showToast('Pengaturan konter berhasil disimpan', 'success');
  } catch (err) {
    showToast('Gagal menyimpan pengaturan: ' + err.message, 'error');
  }
}

async function testEscposPrinterBtn() {
  const printerName = document.getElementById('setPrinterName').value;
  const storeName = document.getElementById('setStoreName').value.trim() || STORE_INFO.name;
  const openDrawer = document.getElementById('setOpenDrawer').checked;
  const paperSize = document.getElementById('setPaperSize').value || '58';
  if (!printerName) {
    showToast('Pilih printer Windows terlebih dahulu', 'warning');
    return;
  }
  try {
    await db.testEscposPrinter(printerName, storeName, openDrawer, paperSize);
    showToast(`Tes cetak ESC/POS (${paperSize}mm) berhasil dikirim ke ${printerName}`, 'success');
  } catch (err) {
    showToast('Gagal tes printer: ' + err, 'error');
  }
}

async function checkAppUpdateAdmin() {
  const btn = document.getElementById('btnCheckUpdate');
  const statusEl = document.getElementById('updateStatusText');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Mengecek update...';
  try {
    const info = await db.checkAppUpdate();
    if (!info) {
      statusEl.innerHTML = '<span class="text-success"><i class="bi bi-check-circle"></i> Aplikasi sudah menggunakan versi terbaru.</span>';
      showToast('Aplikasi sudah versi terbaru', 'success');
    } else {
      const notes = (info.body || '').trim();
      const notesHtml = notes
        ? `<div class="mt-2 p-2 bg-light rounded border small" style="white-space:pre-line;max-height:140px;overflow-y:auto;">${escapeHtml(notes)}</div>`
        : '';
      statusEl.innerHTML = `<span class="text-primary fw-semibold">Update v${escapeHtml(info.version)} tersedia!</span>${notesHtml}`;
      const confirmMsg = `Update Konter POS v${info.version} tersedia (saat ini v${info.current_version}).` +
        (notes ? `\n\nChangelog:\n${notes}` : '') +
        `\n\nUnduh & pasang sekarang? Data POS Anda tetap aman.`;
      const ok = await showConfirm(confirmMsg);
      if (ok) {
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Mengunduh & memasang...';
        statusEl.textContent = 'Sedang mengunduh pembaruan, aplikasi akan restart otomatis setelah selesai...';
        await db.installAppUpdate();
      }
    }
  } catch (err) {
    statusEl.innerHTML = `<span class="text-danger">${escapeHtml(String(err))}</span>`;
    showToast('Gagal cek update: ' + err, 'error');
  } finally {
    btn.disabled = !db.isTauri();
    btn.innerHTML = '<i class="bi bi-cloud-arrow-down"></i> Cek Update Sekarang';
  }
}

async function backupLocalDb() {
  try {
    const saved = await db.backupDatabase();
    if (saved) showToast('Backup tersimpan di: ' + saved, 'success');
  } catch (err) {
    showToast('Gagal backup: ' + err.message, 'error');
  }
}

async function restoreLocalDb() {
  if (!(await showConfirm('Restore akan menimpa database saat ini (backup lama disimpan otomatis ke .db.bak). Lanjutkan?'))) return;
  try {
    const src = await db.restoreDatabase();
    if (src) {
      showToast('Database dipulihkan! Memuat ulang aplikasi...', 'success');
      setTimeout(() => location.reload(), 1200);
    }
  } catch (err) {
    showToast('Gagal restore: ' + err.message, 'error');
  }
}

function toggleAutoBackupFields() {
  const enabled = document.getElementById('setAutoBackupEnabled').checked;
  const interval = document.getElementById('setAutoBackupInterval').value;
  document.getElementById('autoBackupFields').style.opacity = enabled ? '1' : '0.55';
  document.getElementById('autoBackupTimeWrap').style.display = interval === 'daily' ? 'block' : 'none';
}

async function pickAutoBackupFolder() {
  try {
    const dir = await db.pickFolderDialog();
    if (dir) {
      document.getElementById('setAutoBackupDir').value = dir;
      if (document.getElementById('setAutoBackupEnabled').checked) {
        await saveAutoBackupSettings();
      }
    }
  } catch (err) {
    showToast('Gagal memilih folder: ' + err, 'error');
  }
}

async function saveAutoBackupSettings() {
  const enabled = document.getElementById('setAutoBackupEnabled').checked;
  const dir = document.getElementById('setAutoBackupDir').value.trim();
  const interval = document.getElementById('setAutoBackupInterval').value;
  const time = document.getElementById('setAutoBackupTime').value || '21:00';
  const keep = Math.max(1, parseInt(document.getElementById('setAutoBackupKeep').value, 10) || 14);

  if (enabled && !dir) {
    showToast('Pilih folder tujuan backup terlebih dahulu', 'warning');
    return;
  }
  try {
    await db.saveSettings({
      auto_backup_enabled: enabled ? '1' : '0',
      auto_backup_dir: dir,
      auto_backup_interval: interval,
      auto_backup_time: time,
      auto_backup_keep: String(keep)
    });
    showToast('Pengaturan auto-backup tersimpan', 'success');
    if (enabled) checkAndRunAutoBackup('timer');
  } catch (err) {
    showToast('Gagal menyimpan jadwal backup: ' + err.message, 'error');
  }
}

async function runAutoBackupNow() {
  const dir = document.getElementById('setAutoBackupDir').value.trim();
  const keep = Math.max(1, parseInt(document.getElementById('setAutoBackupKeep').value, 10) || 14);
  if (!dir) {
    showToast('Pilih folder tujuan backup terlebih dahulu', 'warning');
    return;
  }
  try {
    const saved = await db.runAutoBackup(dir, keep);
    document.getElementById('autoBackupLastAt').textContent = new Date().toLocaleString('id-ID');
    showToast('Auto-backup tersimpan di: ' + saved, 'success');
  } catch (err) {
    showToast('Gagal auto-backup: ' + err, 'error');
  }
}
