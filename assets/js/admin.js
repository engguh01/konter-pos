// NAGA ACC - Admin Logic
let salesChart = null;
let csvData = [];

// Transactions state
let allTransactions = [];
let transSortCol = 'created_at';
let transSortDir = 'desc';
let transPage = 1;
const TRANS_PER_PAGE = 20;
let transItemsMap = {};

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
  checkAdminAuth();
  initAdmin();
});

// Navigation (desktop + mobile offcanvas)
document.querySelectorAll('.nav-link[data-page]').forEach(link => {
  link.addEventListener('click', function(e) {
    e.preventDefault();
    document.querySelectorAll('.nav-link[data-page]').forEach(l => l.classList.remove('active'));
    this.classList.add('active');
    document.querySelectorAll('.admin-page').forEach(p => p.style.display = 'none');
    document.getElementById('page-' + this.dataset.page).style.display = 'block';
  });
});

// Init
async function initAdmin() {
  try {
    await db.init();
  } catch (err) {
    document.querySelector('.admin-content').innerHTML =
      '<div class="text-center text-danger py-5"><i class="bi bi-exclamation-triangle" style="font-size:3rem;"></i><p class="mt-3">Gagal mengakses database lokal: ' + err.message + '.<br>Coba refresh halaman atau buka ulang browser.</p></div>';
    return;
  }
  loadDashboard();
  loadProductsTable();
  loadTransactionsTable();
  loadShiftsTable();
  loadUsersTable();
  initTableSorts();
  setupRupiahInputs();
}

// ===================== DASHBOARD =====================
async function loadDashboard() {
  try {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = await db.getDailySales(today);

    const totalToday = todaySales.reduce((sum, t) => sum + t.total_amount, 0);
    const countToday = todaySales.length;

    document.getElementById('statTodaySales').textContent = formatRupiah(totalToday);
    document.getElementById('statTodayCount').textContent = countToday;

    const allProducts = await db.getProducts();
    document.getElementById('statTotalProducts').textContent = allProducts.length;
    document.getElementById('statLowStock').textContent = allProducts.filter(p => p.stock <= 3).length;

    // Recent transactions
    const recentTrans = await db.getTransactions(5);
    renderRecentTransactions(recentTrans);

    // Chart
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
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 6);

      const from = startDate.toISOString().split('T')[0] + 'T00:00:00';
      const to = endDate.toISOString().split('T')[0] + 'T23:59:59';

      const allSales = await db.getSalesSummary(from, to);

      const map = {};
      allSales.forEach(t => {
        const day = t.created_at.split('T')[0];
        map[day] = (map[day] || 0) + t.total_amount;
      });

      const days = [];
      const values = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        days.push(d.toLocaleDateString('id-ID', { weekday: 'short' }));
        values.push(map[dateStr] || 0);
      }
      labels = days;
      data = values;
    } else {
      const months = [];
      const values = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const monthName = d.toLocaleDateString('id-ID', { month: 'short' });
        months.push(monthName);

        // Get first and last day of month
        const firstDay = `${year}-${month}-01`;
        const lastDay = new Date(year, d.getMonth() + 1, 0).toISOString().split('T')[0];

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
        backgroundColor: 'rgba(24, 30, 76, 0.7)',
        borderColor: '#181e4c',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: val => 'Rp' + val.toLocaleString('id-ID')
          }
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
    document.getElementById('prodSearch').value = '';
    renderProductsTable();
  } catch (err) {
    console.error('Load products error:', err);
  }
}

function renderProductsTable() {
  var s = document.getElementById('prodSearch').value.trim().toLowerCase();
  var filtered = allProducts;
  if (s) {
    filtered = allProducts.filter(function(p) {
      return ['#' + String(p.id).padStart(4, '0'), p.name, formatRupiah(p.price), String(p.stock)].some(function(f) { return f.toLowerCase().indexOf(s) !== -1; });
    });
  }
  filtered.sort(function(a, b) {
    var va = a[prodSortCol]; var vb = b[prodSortCol];
    if (prodSortCol === 'updated_at') { va = new Date(va || a.created_at).getTime(); vb = new Date(vb || b.created_at).getTime(); }
    if (va == null) va = ''; if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return prodSortDir === 'asc' ? -1 : 1;
    if (va > vb) return prodSortDir === 'asc' ? 1 : -1;
    return 0;
  });
  var totalPages = Math.ceil(filtered.length / PROD_PER_PAGE) || 1;
  if (prodPage > totalPages) prodPage = totalPages;
  var start = (prodPage - 1) * PROD_PER_PAGE;
  var pageData = filtered.slice(start, start + PROD_PER_PAGE);
  var tbody = document.getElementById('productsBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Tidak ada produk</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(function(p) {
      return '<tr>' +
        '<td>' + p.id + '</td>' +
        '<td>' + p.name + '</td>' +
        '<td>' + formatRupiah(p.price) + '</td>' +
        '<td><span class="stock-badge ' + (p.stock <= 0 ? 'stock-empty' : p.stock <= 3 ? 'stock-low' : 'stock-available') + '">' + p.stock + '</span></td>' +
        '<td>' + new Date(p.updated_at || p.created_at).toLocaleDateString('id-ID') + '</td>' +
        '<td><button class="btn btn-sm btn-outline-primary" onclick="editProduct(' + p.id + ')"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-danger" onclick="deleteProduct(' + p.id + ')"><i class="bi bi-trash3"></i></button></td>' +
      '</tr>';
    }).join('');
  }
  renderSortArrows('productsTable', prodSortCol, prodSortDir);
  renderPaginationBar('prod', prodPage, totalPages, filtered.length, 'changeProdPage');
}

function changeProdPage(page) { prodPage = page; renderProductsTable(); }

function showAddProductModal() {
  document.getElementById('productModalTitle').textContent = 'Tambah Produk';
  document.getElementById('editProductId').value = '';
  document.getElementById('productName').value = '';
  document.getElementById('productPrice').value = '';
  document.getElementById('productStock').value = '0';
  new bootstrap.Modal(document.getElementById('productModal')).show();
}

async function editProduct(id) {
  try {
    const product = await db.getProduct(id);
    document.getElementById('productModalTitle').textContent = 'Ubah Produk';
    document.getElementById('editProductId').value = id;
    document.getElementById('productName').value = product.name;
    document.getElementById('productPrice').value = product.price ? product.price.toLocaleString('id-ID') : '';
    document.getElementById('productStock').value = product.stock;
    new bootstrap.Modal(document.getElementById('productModal')).show();
  } catch (err) {
    showToast('Gagal memuat produk', 'error');
  }
}

async function saveProduct() {
  const id = document.getElementById('editProductId').value;
  const name = document.getElementById('productName').value.trim();
  const price = rupiahValue('productPrice');
  const stock = parseInt(document.getElementById('productStock').value) || 0;

  if (!name) { showToast('Nama produk harus diisi', 'warning'); return; }
  if (price <= 0) { showToast('Harga harus lebih dari 0', 'warning'); return; }
  if (stock < 0) { showToast('Stok tidak valid', 'warning'); return; }

  try {
    if (id) {
      await db.updateProduct(parseInt(id), { name, price, stock });
    } else {
      await db.addProduct(name, price, stock);
    }
    bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
    loadProductsTable();
    loadDashboard();
  } catch (err) {
    showToast('Gagal menyimpan: ' + err.message, 'error');
  }
}

async function deleteProduct(id) {
  if (!(await showConfirm('Yakin ingin menghapus produk ini? Histori transaksi tetap aman.'))) return;
  try {
    await db.deleteProduct(id);
    loadProductsTable();
    loadDashboard();
  } catch (err) {
    showToast('Gagal menghapus: ' + err.message, 'error');
  }
}

// ===================== TRANSACTIONS =====================
let currentFilterFrom = '';
let currentFilterTo = '';

function setPreset(preset) {
  const now = new Date();
  let from = '', to = '';

  switch (preset) {
    case 'today':
      from = to = now.toISOString().split('T')[0];
      break;
    case 'week': {
      const day = now.getDay();
      const monday = new Date(now);
      monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
      from = monday.toISOString().split('T')[0];
      to = now.toISOString().split('T')[0];
      break;
    }
    case 'month':
      from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      to = now.toISOString().split('T')[0];
      break;
    case 'lastmonth': {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      from = first.toISOString().split('T')[0];
      to = last.toISOString().split('T')[0];
      break;
    }
  }

  document.getElementById('filterFrom').value = from;
  document.getElementById('filterTo').value = to;
  applyDateFilter();
}

function applyDateFilter() {
  currentFilterFrom = document.getElementById('filterFrom').value;
  currentFilterTo = document.getElementById('filterTo').value;
  loadTransactionsTable(currentFilterFrom, currentFilterTo);
}

async function loadTransactionsTable(from = '', to = '') {
  try {
    const data = from || to
      ? await db.getTransactionsByDate(from, to, 500)
      : await db.getTransactions(100);

    const completed = data.filter(t => t.status === 'completed');
    const totalOmset = completed.reduce((s, t) => s + t.total_amount, 0);
    const count = completed.length;

    document.getElementById('filterSummary').textContent =
      count ? `${count} transaksi | Omset: ${formatRupiah(totalOmset)}` : '';

    allTransactions = data;

    if (data.length > 0) {
      const ids = data.map(function(t) { return t.id; });
      const items = await db.getTransactionItemsBatch(ids);
      transItemsMap = {};
      items.forEach(function(item) {
        if (!transItemsMap[item.transaction_id]) transItemsMap[item.transaction_id] = [];
        transItemsMap[item.transaction_id].push(item.product_name);
      });
    } else {
      transItemsMap = {};
    }

    if (from || to) {
      transSearchTerm = document.getElementById('transSearch').value.trim().toLowerCase();
    } else {
      document.getElementById('transSearch').value = '';
      transSearchTerm = '';
    }
    transPage = 1;
    renderTransactionsTable();
  } catch (err) {
    console.error('Load transactions error:', err);
  }
}

function initTableSorts() {
  var tables = [
    { id: 'transactionsTable', col: function(v) { transSortCol = v; }, dir: function(v) { transSortDir = v; }, page: function() { transPage = 1; }, render: renderTransactionsTable, defaultDesc: 'created_at' },
    { id: 'productsTable', col: function(v) { prodSortCol = v; }, dir: function(v) { prodSortDir = v; }, page: function() { prodPage = 1; }, render: renderProductsTable, defaultDesc: null },
    { id: 'shiftsTable', col: function(v) { shiftSortCol = v; }, dir: function(v) { shiftSortDir = v; }, page: function() { shiftPage = 1; }, render: renderShiftsTable, defaultDesc: 'opened_at' },
    { id: 'usersTable', col: function(v) { userSortCol = v; }, dir: function(v) { userSortDir = v; }, page: function() { userPage = 1; }, render: renderUsersTable, defaultDesc: null }
  ];
  tables.forEach(function(t) {
    var el = document.getElementById(t.id);
    if (!el) return;
    el.querySelectorAll('th[data-sort]').forEach(function(th) {
      th.addEventListener('click', function() {
        var col = this.dataset.sort;
        if ((t.id === 'transactionsTable' ? transSortCol : t.id === 'productsTable' ? prodSortCol : t.id === 'shiftsTable' ? shiftSortCol : userSortCol) === col) {
          t.dir(t.id === 'transactionsTable' ? (transSortDir === 'asc' ? 'desc' : 'asc') : t.id === 'productsTable' ? (prodSortDir === 'asc' ? 'desc' : 'asc') : t.id === 'shiftsTable' ? (shiftSortDir === 'asc' ? 'desc' : 'asc') : (userSortDir === 'asc' ? 'desc' : 'asc'));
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
  document.querySelectorAll('#' + tableId + ' th[data-sort]').forEach(function(el) {
    el.classList.remove('sort-asc', 'sort-desc');
  });
  var active = document.querySelector('#' + tableId + ' th[data-sort="' + sortCol + '"]');
  if (active) active.classList.add('sort-' + sortDir);
}

function renderPaginationBar(prefix, page, totalPages, totalItems, changeFn) {
  var start = (page - 1) * 20 + 1;
  var end = Math.min(page * 20, totalItems);
  document.getElementById(prefix + 'PaginationInfo').textContent = totalItems ? start + '-' + end + ' dari ' + totalItems + ' hasil' : '';

  var html = '';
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
    filtered = allTransactions.filter(function(t) {
      var names = (transItemsMap[t.id] || []).join(' ');
      var fields = [
        names,
        formatRupiah(t.total_amount),
        formatRupiah(t.discount),
        formatRupiah(t.paid_amount),
        t.payment_method || '',
        t.cashier_username || '-',
        t.status || '',
        new Date(t.created_at).toLocaleString('id-ID')
      ];
      return fields.some(function(f) { return f.toLowerCase().indexOf(search) !== -1; });
    });
  }

  filtered.sort(function(a, b) {
    var va = a[transSortCol];
    var vb = b[transSortCol];
    if (transSortCol === 'created_at') { va = new Date(va).getTime(); vb = new Date(vb).getTime(); }
    if (va == null) va = '';
    if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return transSortDir === 'asc' ? -1 : 1;
    if (va > vb) return transSortDir === 'asc' ? 1 : -1;
    return 0;
  });

  var totalPages = Math.ceil(filtered.length / TRANS_PER_PAGE) || 1;
  if (transPage > totalPages) transPage = totalPages;
  var start = (transPage - 1) * TRANS_PER_PAGE;
  var pageData = filtered.slice(start, start + TRANS_PER_PAGE);

  var tbody = document.getElementById('transactionsBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Tidak ada transaksi</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(function(t) {
      var items = transItemsMap[t.id] || [];
      var label;
      if (items.length > 3) {
        label = items.slice(0, 3).join(', ') + ' +' + (items.length - 3) + ' lainnya';
      } else {
        label = items.join(', ') || '#' + String(t.id).padStart(6, '0');
      }
      return '<tr>' +
        '<td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + items.join(', ') + '">' + label + '</td>' +
        '<td>' + formatRupiah(t.total_amount) + '</td>' +
        '<td>' + formatRupiah(t.discount) + '</td>' +
        '<td>' + formatRupiah(t.paid_amount) + '</td>' +
        '<td><span class="badge bg-' + (t.payment_method === 'tunai' ? 'info' : 'dark') + '">' + t.payment_method.toUpperCase() + '</span></td>' +
        '<td>' + (t.cashier_username || '-') + '</td>' +
        '<td><span class="badge bg-' + (t.status === 'completed' ? 'success' : 'secondary') + '">' + (t.status === 'completed' ? 'Selesai' : 'Refund') + '</span></td>' +
        '<td>' + new Date(t.created_at).toLocaleString('id-ID') + '</td>' +
        '<td>' +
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

    let html = `
      <p><strong>ID:</strong> #${String(trans.id).padStart(6, '0')}</p>
      <p><strong>Tanggal:</strong> ${new Date(trans.created_at).toLocaleString('id-ID')}</p>
      <p><strong>Kasir:</strong> ${trans.cashier_username || '-'}</p>
      <p><strong>Status:</strong> <span class="badge bg-${trans.status === 'completed' ? 'success' : 'secondary'}">${trans.status === 'completed' ? 'Selesai' : 'Refund'}</span></p>
      <hr>
      <table class="table table-sm">
        <thead><tr><th>Produk</th><th>Qty</th><th>Harga</th><th>Subtotal</th></tr></thead>
        <tbody>
          ${items.map(item => `
            <tr>
              <td>${item.product_name}</td>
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
  } catch (err) {
    showToast('Gagal refund: ' + err.message, 'error');
  }
}

// ===================== EXPORT XLS =====================
async function exportSalesXLS() {
  try {
    const from = currentFilterFrom || '';
    const to = currentFilterTo || '';
    let data;

    if (from || to) {
      data = await db.getTransactionsByDate(from, to, 5000);
    } else {
      data = await db.getTransactions(5000);
    }

    if (!data.length) {
      showToast('Tidak ada transaksi untuk diexport', 'warning');
      return;
    }

    const completed = data.filter(t => t.status === 'completed');
    const refunded = data.filter(t => t.status === 'refunded');
    const totalOmset = completed.reduce((s, t) => s + t.total_amount, 0);
    const totalDiskon = completed.reduce((s, t) => s + t.discount, 0);
    const count = completed.length;
    const avg = count ? Math.round(totalOmset / count) : 0;
    const tunaiTrans = completed.filter(t => t.payment_method === 'tunai');
    const qrisTrans = completed.filter(t => t.payment_method === 'qris');
    const tunaiCount = tunaiTrans.length;
    const tunaiTotal = tunaiTrans.reduce((s, t) => s + t.total_amount, 0);
    const qrisCount = qrisTrans.length;
    const qrisTotal = qrisTrans.reduce((s, t) => s + t.total_amount, 0);
    const refundCount = refunded.length;
    const refundTotal = refunded.reduce((s, t) => s + t.total_amount, 0);

    const periodeText = from && to
      ? `${from} s/d ${to}`
      : from ? `Dari ${from}` : to ? `Sampai ${to}` : 'Semua';

    // Build summary info rows at top
    const now = new Date().toLocaleString('id-ID');

    const ws = XLSX.utils.aoa_to_sheet([]);

    // Header info
    XLSX.utils.sheet_add_aoa(ws, [
      ['LAPORAN PENJUALAN - NAGA ACC'],
      [`Periode: ${periodeText}`],
      [`Diexport: ${now}`],
      [],
      ['RINGKASAN'],
      ['Total Omset', totalOmset],
      ['Total Transaksi', count],
      ['Rata-rata per Transaksi', avg],
      ['Total Diskon', totalDiskon],
      ['Tunai', tunaiCount + '/' + tunaiTotal],
      ['QRIS', qrisCount + '/' + qrisTotal],
      ['Refund', refundCount + '/' + refundTotal],
      [],
      ['DETAIL TRANSAKSI'],
      [],
    ], { origin: 'A1' });

    // Merge header cells
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }];

    // Column headers
    const headers = ['ID Transaksi', 'Total', 'Diskon', 'Bayar', 'Kembali', 'Metode', 'Kasir', 'Status', 'Tanggal'];
    XLSX.utils.sheet_add_aoa(ws, [headers], { origin: { r: 15, c: 0 } });

    // Data rows
    const rows = data.map(t => [
      '#' + String(t.id).padStart(6, '0'),
      t.total_amount,
      t.discount,
      t.paid_amount,
      t.change_amount,
      t.payment_method.toUpperCase(),
      t.cashier_username || '-',
      t.status,
      new Date(t.created_at).toISOString()
    ]);
    XLSX.utils.sheet_add_aoa(ws, rows, { origin: { r: 16, c: 0 } });

    // Set column widths
    ws['!cols'] = [
      { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
      { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 22 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Penjualan');
    XLSX.writeFile(wb, `naga-acc-penjualan-${periodeText.replace(/[^a-zA-Z0-9]/g, '-')}.xlsx`);
  } catch (err) {
    showToast('Gagal export: ' + err.message, 'error');
  }
}

async function exportStokXLS() {
  try {
    const data = await db.getProducts();
    const rows = data.map(p => ({
      'ID': p.id,
      'Nama Produk': p.name,
      'Harga': p.price,
      'Stok': p.stock
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stok');
    XLSX.writeFile(wb, 'naga-acc-stok.xlsx');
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
  reader.onload = function(e) {
    const text = e.target.result;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l);
    const header = lines[0].split(',').map(h => h.trim());
    csvData = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVLine(lines[i]);
      if (cols.length >= 3) {
        const name = cols[0].replace(/^"(.*)"$/, '$1').trim();
        const price = parseInt(cols[1].replace(/[^0-9]/g, '')) || 0;
        const stock = parseInt(cols[2].replace(/[^0-9]/g, '')) || 0;
        if (name && price > 0) {
          csvData.push({ name, price, stock, line: i });
        }
      }
    }

    let html = `<p class="mb-2">Ditemukan <strong>${csvData.length}</strong> produk untuk diimport:</p>
      <div class="table-responsive" style="max-height:300px;overflow-y:auto;">
      <table class="table table-sm table-bordered">
        <thead><tr><th>#</th><th>Nama</th><th>Harga</th><th>Stok</th></tr></thead>
        <tbody>`;
    csvData.forEach((d, idx) => {
      html += `<tr><td>${idx + 1}</td><td>${d.name}</td><td>${formatRupiah(d.price)}</td><td>${d.stock}</td></tr>`;
    });
    html += `</tbody></table></div>`;
    document.getElementById('csvPreview').innerHTML = html;
    document.getElementById('importBtn').disabled = false;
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
    const existing = await db.getProducts();
    const existingMap = {};
    existing.forEach(p => { existingMap[p.name.toLowerCase()] = p; });

    for (const item of csvData) {
      try {
        const key = item.name.toLowerCase();
        if (existingMap[key]) {
          await db.updateProduct(existingMap[key].id, {
            price: item.price,
            stock: item.stock
          });
        } else {
          await db.addProduct(item.name, item.price, item.stock);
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
  return new Date(d).toLocaleString('id-ID', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

async function loadShiftsTable() {
  try {
    var shifts = await db.getShifts(50);
    allShifts = await Promise.all(shifts.map(async function(s) {
      var sales = await db.getShiftSales(s.id);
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
  var s = document.getElementById('shiftSearch').value.trim().toLowerCase();
  var filtered = allShifts;
  if (s) {
    filtered = allShifts.filter(function(sh) {
      var diff = sh.difference !== null ? sh.difference : 0;
      return ['#' + sh.id, sh.opened_by, sh.closed_by || '-', String(sh.opening_cash), String(diff), formatRupiah(sh.sales_total), String(sh.sales_count), formatShiftDate(sh.opened_at), formatShiftDate(sh.closed_at), sh.status].some(function(f) { return (f || '').toLowerCase().indexOf(s) !== -1; });
    });
  }
  filtered.sort(function(a, b) {
    var va = a[shiftSortCol]; var vb = b[shiftSortCol];
    if (shiftSortCol === 'opened_at' || shiftSortCol === 'closed_at') { va = va ? new Date(va).getTime() : 0; vb = vb ? new Date(vb).getTime() : 0; }
    if (va == null) va = ''; if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return shiftSortDir === 'asc' ? -1 : 1;
    if (va > vb) return shiftSortDir === 'asc' ? 1 : -1;
    return 0;
  });
  var totalPages = Math.ceil(filtered.length / SHIFT_PER_PAGE) || 1;
  if (shiftPage > totalPages) shiftPage = totalPages;
  var start = (shiftPage - 1) * SHIFT_PER_PAGE;
  var pageData = filtered.slice(start, start + SHIFT_PER_PAGE);
  var tbody = document.getElementById('shiftsBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Tidak ada shift</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(function(sh) {
      var diff = sh.difference !== null ? sh.difference : 0;
      var diffClass = 'text-muted', diffLabel = '-';
      if (sh.status === 'closed') {
        if (diff === 0) { diffClass = 'text-success'; diffLabel = formatRupiah(diff) + ' (PAS)'; }
        else if (diff > 0) { diffClass = 'text-warning'; diffLabel = formatRupiah(diff) + ' (LEBIH)'; }
        else { diffClass = 'text-danger'; diffLabel = formatRupiah(diff) + ' (KURANG)'; }
      }
      return '<tr>' +
        '<td>#' + sh.id + '</td>' +
        '<td>' + sh.opened_by + '</td>' +
        '<td>' + formatShiftDate(sh.opened_at) + '</td>' +
        '<td>' + (sh.closed_at ? formatShiftDate(sh.closed_at) : '<span class="badge bg-success">Buka</span>') + '</td>' +
        '<td>' + (sh.closed_by || '-') + '</td>' +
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

    const sales = await db.getShiftSales(shiftId);
    const trans = await db.getTransactionsByDate(
      new Date(shift.opened_at).toISOString().split('T')[0],
      shift.closed_at ? new Date(shift.closed_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      500
    );
    const shiftTrans = trans.filter(t => t.shift_id === shiftId && t.status === 'completed');

    const expectedCash = shift.opening_cash + sales.total_tunai;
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
                <div class="mb-1"><span class="text-muted">Dibuka Oleh:</span> ${shift.opened_by}</div>
                <div class="mb-1"><span class="text-muted">Jam Buka:</span> ${formatShiftDate(shift.opened_at)}</div>
                <div class="mb-1"><span class="text-muted">Jam Tutup:</span> ${shift.closed_at ? formatShiftDate(shift.closed_at) : '-'}</div>
                <div class="mb-1"><span class="text-muted">Ditutup Oleh:</span> ${shift.closed_by || '-'}</div>
                <div class="mb-1"><span class="text-muted">Status:</span> <span class="badge bg-${shift.status === 'open' ? 'success' : 'secondary'}">${shift.status.toUpperCase()}</span></div>
                ${shift.notes ? `<div class="mb-1"><span class="text-muted">Catatan:</span> ${shift.notes}</div>` : ''}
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
                  <td>${new Date(t.created_at).toLocaleString('id-ID', { hour:'2-digit', minute:'2-digit' })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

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
  var s = document.getElementById('userSearch').value.trim().toLowerCase();
  var filtered = allUsers;
  if (s) {
    filtered = allUsers.filter(function(u) {
      return ['#' + u.id, u.username, u.role].some(function(f) { return f.toLowerCase().indexOf(s) !== -1; });
    });
  }
  filtered.sort(function(a, b) {
    var va = a[userSortCol]; var vb = b[userSortCol];
    if (userSortCol === 'created_at' || userSortCol === 'updated_at') { va = va ? new Date(va).getTime() : 0; vb = vb ? new Date(vb).getTime() : 0; }
    if (va == null) va = ''; if (vb == null) vb = '';
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return userSortDir === 'asc' ? -1 : 1;
    if (va > vb) return userSortDir === 'asc' ? 1 : -1;
    return 0;
  });
  var totalPages = Math.ceil(filtered.length / USER_PER_PAGE) || 1;
  if (userPage > totalPages) userPage = totalPages;
  var start = (userPage - 1) * USER_PER_PAGE;
  var pageData = filtered.slice(start, start + USER_PER_PAGE);
  var tbody = document.getElementById('usersBody');
  if (!pageData.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Tidak ada pengguna</td></tr>';
  } else {
    tbody.innerHTML = pageData.map(function(u) {
      return '<tr>' +
        '<td>' + u.id + '</td>' +
        '<td>' + u.username + '</td>' +
        '<td><span class="badge bg-' + (u.role === 'admin' ? 'warning text-dark' : 'info') + '">' + u.role + '</span></td>' +
        '<td>' + (u.created_at ? new Date(u.created_at).toLocaleDateString('id-ID') : '-') + '</td>' +
        '<td>' + (u.updated_at ? new Date(u.updated_at).toLocaleDateString('id-ID') : '-') + '</td>' +
        '<td><button class="btn btn-sm btn-outline-primary" onclick="editUser(' + u.id + ')"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-danger" onclick="deleteUser(' + u.id + ')"><i class="bi bi-trash3"></i></button></td>' +
      '</tr>';
    }).join('');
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
  if (!password) { showToast('Password harus diisi', 'warning'); return; }
  if (password.length < 4) { showToast('Password minimal 4 karakter', 'warning'); return; }

  try {
    if (id) {
      await db.updateUser(parseInt(id), { username, password, role });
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
  if (!(await showConfirm('Yakin ingin menghapus user ini?'))) return;
  try {
    await db.deleteUser(id);
    loadUsersTable();
  } catch (err) {
    showToast('Gagal menghapus: ' + err.message, 'error');
  }
}
