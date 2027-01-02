// KONTER POS - POS Logic
let products = [];
let categories = [];
let selectedCategoryId = 'all';
let cart = [];
let selectedPayment = 'tunai';
let lastTransaction = null;
let currentShift = null;

// Mobile cart helpers
function openMobileCart() {
  if (window.innerWidth >= 768) return;
  document.getElementById('posCart').classList.add('open');
  document.querySelector('.cart-backdrop').classList.add('open');
  document.querySelector('.cart-fab').classList.add('hidden');
}

function closeMobileCart() {
  document.getElementById('posCart').classList.remove('open');
  document.querySelector('.cart-backdrop').classList.remove('open');
  document.querySelector('.cart-fab').classList.remove('hidden');
}

function updateFab() {
  const count = cart.reduce((s, i) => s + i.quantity, 0);
  const total = getTotal();
  document.getElementById('fabCount').textContent = count;
  document.getElementById('fabTotal').textContent = formatRupiah(total);
  if (count === 0 && window.innerWidth < 768) closeMobileCart();
}

// Clock
function updateClock() {
  const now = (typeof db !== 'undefined' && db.now) ? db.now() : new Date();
  document.getElementById('clockDisplay').textContent =
    now.toLocaleString('id-ID', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
setInterval(updateClock, 30000);
updateClock();

// Categories Filter Bar
async function loadCategoriesPOS() {
  try {
    categories = await db.getCategories();
    renderCategoryChips();
  } catch (err) {
    console.error('Load categories error:', err);
  }
}

function renderCategoryChips() {
  const bar = document.getElementById('categoryFilterBar');
  if (!bar) return;
  const chips = [
    `<button type="button" class="cat-chip ${selectedCategoryId === 'all' ? 'active' : ''}" onclick="selectCategory('all')">Semua</button>`
  ].concat(categories.map(c =>
    `<button type="button" class="cat-chip ${String(selectedCategoryId) === String(c.id) ? 'active' : ''}" onclick="selectCategory(${c.id})">${escapeHtml(c.name)}</button>`
  ));
  bar.innerHTML = chips.join('');
}

function isShiftReadyForSales() {
  return !!(currentShift && !isFromPreviousDay(currentShift.opened_at));
}

function selectCategory(catId) {
  selectedCategoryId = catId;
  renderCategoryChips();
  if (!isShiftReadyForSales()) return;
  loadProducts(document.getElementById('searchProduct').value);
}

// Load products
async function loadProducts(search = '') {
  if (!isShiftReadyForSales()) return;
  try {
    const data = await db.getProducts(search, selectedCategoryId);
    products = data;
    renderProducts(data, search);
  } catch (err) {
    console.error('Load products error:', err);
    document.getElementById('productGrid').innerHTML =
      '<div class="text-center text-danger py-5"><i class="bi bi-exclamation-triangle" style="font-size:2rem;"></i><p class="mt-2">Gagal memuat produk</p></div>';
  }
}

function renderProducts(data, search = '') {
  const grid = document.getElementById('productGrid');
  const threshold = STORE_INFO.lowStockThreshold || 3;
  const q = String(search || '').trim().toLowerCase();

  if (!data.length) {
    grid.innerHTML = '<div class="text-center text-muted py-5"><i class="bi bi-box-seam" style="font-size:2rem;"></i><p class="mt-2">Tidak ada produk</p></div>';
    return;
  }

  grid.innerHTML = data.map(p => {
    const stockClass = p.stock <= 0 ? 'out-of-stock' : p.stock <= threshold ? 'low-stock' : '';
    let matchBadge = '';
    if (q && p.device_logs && p.device_logs.length) {
      const matchedLog = p.device_logs.find(l => (l.device_name || '').toLowerCase().includes(q));
      if (matchedLog) {
        matchBadge = `<div class="device-match-badge"><i class="bi bi-phone"></i> ${escapeHtml(matchedLog.device_name)} (${matchedLog.usage_count}x)</div>`;
      }
    }
    const catLabel = p.category_name && p.category_name !== 'Tanpa Kategori'
      ? `<div class="product-cat">${escapeHtml(p.category_name)}</div>`
      : '';

    return `
      <div class="product-card ${stockClass}" onclick="addToCart(${p.id})">
        ${catLabel}
        <div class="product-name">${escapeHtml(p.name)}</div>
        ${matchBadge}
        <div class="product-price">${formatRupiah(p.price)}</div>
        <div class="product-stock">Stok: ${p.stock}</div>
      </div>
    `;
  }).join('');
}

// Search + USB Barcode Scanner Enter support
const searchInput = document.getElementById('searchProduct');
searchInput.addEventListener('input', function () {
  loadProducts(this.value);
});

searchInput.addEventListener('keydown', async function (e) {
  if (e.key === 'Enter') {
    if (!isShiftReadyForSales()) return;
    const val = this.value.trim();
    if (!val) return;
    const byBarcode = await db.getProductByBarcode(val);
    if (byBarcode && byBarcode.stock > 0) {
      e.preventDefault();
      // Pastikan produk ada di array products atau langsung tambah
      if (!products.find(p => p.id === byBarcode.id)) {
        products.push(byBarcode);
      }
      addToCart(byBarcode.id);
      this.value = '';
      loadProducts('');
    }
  }
});

// Payment method toggle
document.querySelectorAll('.payment-methods .btn').forEach(btn => {
  btn.addEventListener('click', function () {
    document.querySelectorAll('.payment-methods .btn').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    selectedPayment = this.dataset.method;
    document.getElementById('tunaiSection').style.display = selectedPayment === 'tunai' ? 'block' : 'none';
    updateQrisButtonVisibility();
    if (selectedPayment === 'qris') {
      document.getElementById('paidAmount').value = getTotal().toLocaleString('id-ID');
    } else {
      document.getElementById('paidAmount').value = '';
    }
    updateSummary();
  });
});

function updateQrisButtonVisibility() {
  const wrap = document.getElementById('qrisShowWrap');
  if (!wrap) return;
  if (selectedPayment === 'qris' && STORE_INFO.qrisImage) {
    wrap.classList.remove('d-none');
  } else {
    wrap.classList.add('d-none');
  }
}

function showQrisModal() {
  if (!STORE_INFO.qrisImage) {
    showToast('Gambar QRIS belum diupload di Admin -> Pengaturan', 'warning');
    return;
  }
  document.getElementById('qrisModalImg').src = STORE_INFO.qrisImage;
  document.getElementById('qrisModalTotal').textContent = formatRupiah(getTotal());
  new bootstrap.Modal(document.getElementById('qrisModal')).show();
}

function confirmQrisPaid() {
  bootstrap.Modal.getInstance(document.getElementById('qrisModal'))?.hide();
  processPayment();
}

// === HOLD / PARKIR KERANJANG ===
const HELD_CARTS_KEY = 'konter_held_carts';

function getHeldCarts() {
  try {
    const raw = localStorage.getItem(HELD_CARTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

function saveHeldCarts(list) {
  localStorage.setItem(HELD_CARTS_KEY, JSON.stringify(list));
  updateHeldCartsBadge();
}

function updateHeldCartsBadge() {
  const list = getHeldCarts();
  const btn = document.getElementById('btnHeldList');
  const badge = document.getElementById('heldCountBadge');
  if (!btn || !badge) return;
  badge.textContent = String(list.length);
  if (list.length > 0) btn.classList.remove('d-none');
  else btn.classList.add('d-none');
}

function holdCurrentCart() {
  if (!cart.length) {
    showToast('Keranjang masih kosong', 'warning');
    return;
  }
  const list = getHeldCarts();
  const now = (typeof db !== 'undefined' && db.now) ? db.now() : new Date();
  const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const firstNote = (cart.find(i => i.note && i.note.trim()) || {}).note || '';
  const label = firstNote ? `HP: ${firstNote}` : `Antrean #${list.length + 1}`;

  list.unshift({
    id: Date.now(),
    label,
    time: timeStr,
    items: cart.map(i => Object.assign({}, i)),
    discount: document.getElementById('discountInput').value || '0',
    discountType: document.getElementById('discountType').value || 'nominal',
    total: getTotal()
  });
  saveHeldCarts(list);

  cart = [];
  document.getElementById('paidAmount').value = '';
  document.getElementById('discountInput').value = '0';
  document.getElementById('discountType').value = 'nominal';
  renderCart();
  updateSummary();
  updateFab();
  closeMobileCart();
  showToast(`Keranjang ditahan (${label})`, 'info');
}

function showHeldCartsModal() {
  renderHeldCartsList();
  new bootstrap.Modal(document.getElementById('heldCartsModal')).show();
}

function renderHeldCartsList() {
  const list = getHeldCarts();
  const el = document.getElementById('heldCartsList');
  if (!el) return;
  if (!list.length) {
    el.innerHTML = '<div class="text-center text-muted py-4">Tidak ada transaksi yang ditahan</div>';
    return;
  }
  el.innerHTML = list.map((h, idx) => {
    const names = (h.items || []).map(i => `${i.product_name}${i.note ? ' (' + i.note + ')' : ''} x${i.quantity}`).join(', ');
    return `<div class="list-group-item px-2 py-2">
      <div class="d-flex justify-content-between align-items-start gap-2">
        <div>
          <div class="fw-bold text-primary">${escapeHtml(h.label)} <span class="text-muted fw-normal">• ${escapeHtml(h.time)}</span></div>
          <div class="text-muted mt-1" style="font-size:0.78rem;">${escapeHtml(names)}</div>
          <div class="fw-bold mt-1">${formatRupiah(h.total)}</div>
        </div>
        <div class="d-flex flex-column gap-1">
          <button class="btn btn-sm btn-primary text-nowrap" onclick="resumeHeldCart(${idx})">
            <i class="bi bi-play-fill"></i> Panggil
          </button>
          <button class="btn btn-sm btn-outline-danger" onclick="deleteHeldCart(${idx})">
            <i class="bi bi-trash3"></i>
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}

async function resumeHeldCart(idx) {
  const list = getHeldCarts();
  const held = list[idx];
  if (!held) return;
  if (cart.length > 0) {
    if (!(await showConfirm('Keranjang aktif saat ini berisi item. Ganti dengan keranjang yang ditahan?'))) return;
  }
  cart = (held.items || []).map(i => Object.assign({}, i));
  document.getElementById('discountInput').value = held.discount || '0';
  document.getElementById('discountType').value = held.discountType || 'nominal';
  document.getElementById('paidAmount').value = '';
  list.splice(idx, 1);
  saveHeldCarts(list);
  renderCart();
  updateSummary();
  updateFab();
  bootstrap.Modal.getInstance(document.getElementById('heldCartsModal'))?.hide();
  if (window.innerWidth < 768) openMobileCart();
  showToast('Keranjang dipanggil kembali', 'success');
}

async function deleteHeldCart(idx) {
  if (!(await showConfirm('Hapus keranjang yang ditahan ini?'))) return;
  const list = getHeldCarts();
  list.splice(idx, 1);
  saveHeldCarts(list);
  renderHeldCartsList();
}

document.getElementById('paidAmount').addEventListener('input', updateSummary);
document.getElementById('paidAmount').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    processPayment();
  }
});
document.getElementById('discountInput').addEventListener('input', updateSummary);
document.getElementById('discountType').addEventListener('change', updateSummary);

// Keyboard Shortcuts Kasir (F2 Cari, F8 Bayar, F9 Cetak Struk Terakhir, Esc Tutup)
document.addEventListener('keydown', function (e) {
  if (e.key === 'F2') {
    e.preventDefault();
    const s = document.getElementById('searchProduct');
    if (s) { s.focus(); s.select(); }
  } else if (e.key === 'F8') {
    e.preventDefault();
    if (!cart.length) {
      showToast('Keranjang masih kosong', 'warning');
      return;
    }
    const total = getTotal();
    const paid = selectedPayment === 'qris' ? total : getPaidAmount();
    if (selectedPayment === 'tunai' && paid < total) {
      const paidEl = document.getElementById('paidAmount');
      if (paidEl) { paidEl.focus(); paidEl.select(); }
      showToast('Masukkan jumlah dibayar lalu tekan Enter atau F8 lagi', 'info');
    } else {
      processPayment();
    }
  } else if (e.key === 'F9') {
    e.preventDefault();
    if (lastTransaction) {
      printLastReceipt();
    } else {
      showToast('Belum ada transaksi terakhir untuk dicetak', 'info');
    }
  } else if (e.key === 'Escape') {
    if (window.innerWidth < 768) closeMobileCart();
  }
});

// Cart functions
function setQuickCash(amount) {
  const val = amount === 'exact' ? getTotal() : Number(amount) || 0;
  const input = document.getElementById('paidAmount');
  if (!input) return;
  input.value = val > 0 ? val.toLocaleString('id-ID') : '';
  updateSummary();
}

function addToCart(productId) {
  if (!isShiftReadyForSales()) return;
  const product = products.find(p => p.id === productId);
  if (!product || product.stock <= 0) {
    showToast('Stok produk habis', 'warning');
    return;
  }

  const existing = cart.find(item => item.product_id === productId);
  if (existing) {
    if (existing.quantity >= product.stock) {
      showToast('Stok tersisa ' + product.stock, 'warning');
      return;
    }
    existing.quantity++;
    existing.subtotal = existing.quantity * existing.price;
  } else {
    cart.push({
      product_id: product.id,
      product_name: product.name,
      price: product.price,
      cost_price: product.cost_price !== undefined ? product.cost_price : null,
      is_device_tracked: !!product.is_device_tracked,
      max_stock: product.stock,
      quantity: 1,
      subtotal: product.price,
      note: ''
    });
  }
  renderCart();
  updateSummary();
  if (window.innerWidth < 768) openMobileCart();
  updateFab();
}

function updateCartItemNote(idx, val) {
  if (cart[idx]) {
    cart[idx].note = val;
  }
}

function renderCart() {
  const container = document.getElementById('cartItems');
  if (!cart.length) {
    container.innerHTML = '<div class="text-center text-muted py-5"><i class="bi bi-cart-x" style="font-size:2rem;"></i><p class="mt-2">Belum ada item</p></div>';
    return;
  }
  container.innerHTML = cart.map((item, idx) => `
    <div class="cart-item-block">
      <div class="cart-item">
        <div class="item-name">${escapeHtml(item.product_name)}</div>
        <div class="item-qty">
          <button class="btn btn-outline-secondary qty-btn" onclick="changeQty(${idx}, -1)">-</button>
          <span class="qty-value">${item.quantity}</span>
          <button class="btn btn-outline-secondary qty-btn" onclick="changeQty(${idx}, 1)">+</button>
        </div>
        <div class="item-price">${formatRupiah(item.subtotal)}</div>
        <div class="item-remove" onclick="removeFromCart(${idx})"><i class="bi bi-x-lg"></i></div>
      </div>
      ${item.is_device_tracked ? `
        <div class="cart-item-note-wrap">
          <i class="bi bi-phone text-muted"></i>
          <input type="text" class="form-control form-control-sm cart-note-input"
            placeholder="Tipe HP dipasang (opsional, cth: Redmi Note 12)"
            value="${escapeHtml(item.note || '')}"
            oninput="updateCartItemNote(${idx}, this.value)">
        </div>
      ` : ''}
    </div>
  `).join('');
}

function changeQty(idx, delta) {
  const item = cart[idx];
  const product = products.find(p => p.id === item.product_id);
  const maxStock = product ? product.stock : item.max_stock;

  const newQty = item.quantity + delta;
  if (newQty <= 0) {
    cart.splice(idx, 1);
  } else if (newQty <= maxStock) {
    item.quantity = newQty;
    item.subtotal = newQty * item.price;
  } else {
    showToast('Stok tersisa ' + maxStock, 'warning');
    return;
  }
  renderCart();
  updateSummary();
  updateFab();
}

function removeFromCart(idx) {
  cart.splice(idx, 1);
  renderCart();
  updateSummary();
  updateFab();
}

async function clearCart() {
  if (!cart.length) return;
  if (!(await showConfirm('Kosongkan keranjang?'))) return;
  cart = [];
  document.getElementById('paidAmount').value = '';
  document.getElementById('discountInput').value = '0';
  document.getElementById('discountType').value = 'nominal';
  renderCart();
  updateSummary();
  updateFab();
  closeMobileCart();
}

function getSubtotal() {
  return cart.reduce((sum, item) => sum + item.subtotal, 0);
}

function getDiscountAmount() {
  const subtotal = getSubtotal();
  const val = parseInt(document.getElementById('discountInput').value, 10) || 0;
  const type = document.getElementById('discountType').value;
  if (type === 'percent') {
    return Math.round(subtotal * Math.min(val, 100) / 100);
  }
  return Math.min(val, subtotal);
}

function getTotal() {
  return Math.max(0, getSubtotal() - getDiscountAmount());
}

function getPaidAmount() {
  return rupiahValue('paidAmount');
}

function updateSummary() {
  const subtotal = getSubtotal();
  const discAmount = getDiscountAmount();
  const total = getTotal();
  const paid = getPaidAmount();
  const change = Math.max(0, paid - total);

  document.getElementById('cartSubtotal').textContent = formatRupiah(subtotal);
  document.getElementById('cartDiscountDisplay').textContent = formatRupiah(discAmount);
  document.getElementById('cartTotal').textContent = formatRupiah(total);
  document.getElementById('changeAmount').textContent = formatRupiah(change);

  if (selectedPayment === 'qris') {
    document.getElementById('paidAmount').value = total.toLocaleString('id-ID');
  }

  updateFab();
}

// Process payment
async function processPayment() {
  if (!currentShift) {
    showToast('Toko belum dibuka. Buka toko terlebih dahulu.', 'warning');
    return;
  }

  if (isFromPreviousDay(currentShift.opened_at)) {
    showToast('Shift sebelumnya belum ditutup. Tutup toko terlebih dahulu.', 'warning');
    return;
  }

  if (!cart.length) {
    showToast('Keranjang masih kosong', 'warning');
    return;
  }

  const total = getTotal();
  const discount = getDiscountAmount();
  const paid = selectedPayment === 'qris' ? total : getPaidAmount();
  const change = Math.max(0, paid - total);

  if (selectedPayment === 'tunai' && paid < total) {
    showToast('Jumlah pembayaran kurang', 'error');
    return;
  }

  const bayarBtn = document.querySelector('.pos-cart-footer .btn-primary');
  bayarBtn.disabled = true;
  bayarBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Memproses...';

  const txItems = cart.map(item => ({
    product_id: item.product_id,
    product_name: item.product_name,
    price: item.price,
    cost_price: item.cost_price,
    quantity: item.quantity,
    subtotal: item.subtotal,
    note: (item.note || '').trim()
  }));

  const txData = {
    totalAmount: total,
    discount,
    paymentMethod: selectedPayment,
    paidAmount: paid,
    changeAmount: change,
    items: txItems,
    shiftId: currentShift.id,
    cashierUsername: getCurrentUser() || 'kasir'
  };

  try {
    const transaction = await db.createTransaction(txData);

    lastTransaction = { transaction, items: txItems };
    cart = [];
    document.getElementById('paidAmount').value = '';
    document.getElementById('discountInput').value = '0';
    document.getElementById('discountType').value = 'nominal';
    renderCart();
    updateSummary();
    updateFab();
    closeMobileCart();

    document.getElementById('successInfo').textContent =
      `Total: ${formatRupiah(total)} | Bayar: ${formatRupiah(paid)} | Kembali: ${formatRupiah(change)}`;

    new bootstrap.Modal(document.getElementById('successModal')).show();
    loadProducts(document.getElementById('searchProduct').value);
  } catch (err) {
    console.error('Payment error:', err);
    showToast('Gagal memproses pembayaran: ' + err.message, 'error');
  } finally {
    bayarBtn.disabled = false;
    bayarBtn.innerHTML = '<i class="bi bi-check-lg"></i> BAYAR';
  }
}

function printLastReceipt() {
  if (lastTransaction) {
    printReceipt(lastTransaction.transaction, lastTransaction.items);
  }
}

async function downloadLastReceipt() {
  if (lastTransaction) {
    await downloadReceipt(lastTransaction.transaction, lastTransaction.items);
  }
}

// History / reprint
let posHistoryData = [];

async function showHistory() {
  try {
    if (!currentShift) {
      document.getElementById('historyList').innerHTML = '<div class="text-center text-muted py-5"><i class="bi bi-lock" style="font-size:2rem;"></i><p class="mt-2">Belum ada shift aktif</p></div>';
      new bootstrap.Modal(document.getElementById('historyModal')).show();
      return;
    }
    posHistoryData = await db.getShiftTransactions(currentShift.id, 100);
    document.getElementById('historySearch').value = '';
    renderHistory(posHistoryData);
    new bootstrap.Modal(document.getElementById('historyModal')).show();
  } catch (err) {
    showToast('Gagal memuat riwayat: ' + err.message, 'error');
  }
}

function renderHistory(data) {
  const list = document.getElementById('historyList');
  const search = document.getElementById('historySearch').value.trim();
  if (!data.length) {
    list.innerHTML = `<div class="text-center text-muted py-5"><i class="bi bi-inbox" style="font-size:2rem;"></i><p class="mt-2">${search ? 'Transaksi tidak ditemukan' : 'Belum ada transaksi di shift ini'}</p></div>`;
  } else {
    list.innerHTML = data.map(t => {
      const items = t.transaction_items || [];
      const names = items.map(i => i.note ? `${i.product_name} (${i.note})` : i.product_name).filter(Boolean);
      const productLabel = names.length > 3
        ? names.slice(0, 3).join(', ') + ` +${names.length - 3} lainnya`
        : names.join(', ') || '(tanpa item)';
      return `
      <div class="list-group-item d-flex justify-content-between align-items-center py-3">
        <div>
          <div class="fw-bold text-primary">${escapeHtml(productLabel)}</div>
          <small class="text-muted">${new Date(t.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</small>
          <div class="mt-1"><span class="badge bg-${t.payment_method === 'tunai' ? 'info' : 'dark'}">${t.payment_method.toUpperCase()}</span></div>
        </div>
        <div class="text-end">
          <div class="fw-bold fs-5">${formatRupiah(t.total_amount)}</div>
          <button class="btn btn-sm btn-outline-info mt-1" onclick="posViewTransaction(${t.id})">
            <i class="bi bi-eye"></i> Lihat
          </button>
        </div>
      </div>`;
    }).join('');
  }
}

function filterHistory() {
  const search = document.getElementById('historySearch').value.trim().toLowerCase();
  if (!search) {
    renderHistory(posHistoryData);
    return;
  }
  const filtered = posHistoryData.filter(t => {
    const items = t.transaction_items || [];
    const names = items.map(i => `${i.product_name} ${i.note || ''}`).join(' ');
    const fields = [
      names,
      formatRupiah(t.total_amount),
      t.payment_method || '',
      new Date(t.created_at).toLocaleString('id-ID')
    ];
    return fields.some(f => f.toLowerCase().includes(search));
  });
  renderHistory(filtered);
}

async function posViewTransaction(id) {
  try {
    const trans = await db.getTransaction(id);
    const items = await db.getTransactionItems(id);

    const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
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
      <p><strong>Subtotal:</strong> ${formatRupiah(subtotal)}</p>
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

    document.getElementById('posTransactionDetail').innerHTML = html;
    new bootstrap.Modal(document.getElementById('posTransactionModal')).show();
  } catch (err) {
    showToast('Gagal memuat detail transaksi', 'error');
  }
}

// === SHIFT FUNCTIONS ===
function updateShiftUI() {
  const badge = document.getElementById('shiftStatus');
  const btnBuka = document.getElementById('btnBukaToko');
  const btnTutup = document.getElementById('btnTutupToko');
  const btnKasKeluar = document.getElementById('btnKasKeluar');
  const bayarBtn = document.querySelector('.pos-cart-footer .btn-primary');

  if (currentShift) {
    const opened = new Date(currentShift.opened_at).toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' });
    if (isFromPreviousDay(currentShift.opened_at)) {
      badge.innerHTML = `<span class="badge bg-warning text-dark"><i class="bi bi-exclamation-triangle"></i> SHIFT LAMA (${opened})</span>`;
      btnBuka.classList.add('d-none');
      btnTutup.classList.remove('d-none');
      if (btnKasKeluar) btnKasKeluar.classList.add('d-none');
      bayarBtn.disabled = true;
    } else {
      badge.innerHTML = `<span class="badge bg-success"><i class="bi bi-unlock"></i> BUKA (${opened})</span>`;
      btnBuka.classList.add('d-none');
      btnTutup.classList.remove('d-none');
      if (btnKasKeluar) btnKasKeluar.classList.remove('d-none');
      bayarBtn.disabled = false;
    }
  } else {
    badge.innerHTML = `<span class="badge bg-danger"><i class="bi bi-lock"></i> TUTUP</span>`;
    btnBuka.classList.remove('d-none');
    btnTutup.classList.add('d-none');
    if (btnKasKeluar) btnKasKeluar.classList.add('d-none');
    bayarBtn.disabled = true;
  }
}

// === KAS KELUAR (PENGELUARAN KAS LACI) ===
async function showExpenseModal() {
  if (!isShiftReadyForSales()) {
    showToast('Buka toko terlebih dahulu untuk mencatat pengeluaran kas', 'warning');
    return;
  }
  document.getElementById('expenseAmount').value = '';
  document.getElementById('expenseDesc').value = '';
  await renderShiftExpenses();
  new bootstrap.Modal(document.getElementById('expenseModal')).show();
  setTimeout(() => document.getElementById('expenseAmount').focus(), 250);
}

async function renderShiftExpenses() {
  if (!currentShift) return;
  const listEl = document.getElementById('expenseList');
  const totalEl = document.getElementById('expenseTotalBadge');
  try {
    const items = await db.getShiftExpenses(currentShift.id);
    const total = items.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);
    totalEl.textContent = formatRupiah(total);
    if (!items.length) {
      listEl.innerHTML = '<div class="text-center text-muted py-3">Belum ada pengeluaran kas di shift ini</div>';
      return;
    }
    listEl.innerHTML = items.map(e => `
      <div class="list-group-item d-flex justify-content-between align-items-center px-1 py-2">
        <div>
          <div class="fw-semibold">${escapeHtml(e.description)}</div>
          <small class="text-muted">${new Date(e.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} • ${escapeHtml(e.created_by || 'kasir')}</small>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="fw-bold text-danger">-${formatRupiah(e.amount)}</span>
          <button class="btn btn-sm btn-outline-danger py-0 px-1" onclick="deleteExpense(${e.id})" title="Hapus">
            <i class="bi bi-trash3"></i>
          </button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    listEl.innerHTML = '<div class="text-danger small py-2">Gagal memuat pengeluaran</div>';
  }
}

async function saveExpense() {
  if (!isShiftReadyForSales()) return;
  const amount = rupiahValue('expenseAmount');
  const desc = document.getElementById('expenseDesc').value.trim();
  if (amount <= 0) {
    showToast('Masukkan nominal pengeluaran', 'warning');
    document.getElementById('expenseAmount').focus();
    return;
  }
  if (!desc) {
    showToast('Masukkan keterangan pengeluaran', 'warning');
    document.getElementById('expenseDesc').focus();
    return;
  }
  const btn = document.getElementById('btnSaveExpense');
  btn.disabled = true;
  try {
    await db.addShiftExpense(currentShift.id, amount, desc, getCurrentUser() || 'kasir');
    document.getElementById('expenseAmount').value = '';
    document.getElementById('expenseDesc').value = '';
    showToast('Pengeluaran kas dicatat', 'success');
    await renderShiftExpenses();
    document.getElementById('expenseAmount').focus();
  } catch (err) {
    showToast('Gagal menyimpan pengeluaran: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function deleteExpense(id) {
  if (!(await showConfirm('Hapus catatan pengeluaran kas ini?'))) return;
  try {
    await db.deleteShiftExpense(id);
    showToast('Pengeluaran dihapus', 'success');
    await renderShiftExpenses();
  } catch (err) {
    showToast('Gagal menghapus: ' + err.message, 'error');
  }
}

function showShiftClosedUI() {
  const grid = document.getElementById('productGrid');
  grid.innerHTML = `
    <div class="shift-closed-ui text-center py-5">
      <i class="bi bi-shop" style="font-size:4rem;color:var(--primary);opacity:0.5;"></i>
      <h4 class="mt-3 fw-bold">Toko Belum Dibuka</h4>
      <p class="text-muted">Klik "Buka Toko" untuk memulai shift</p>
      <button class="btn btn-success mt-2" onclick="showOpenShiftModal()">
        Buka Toko Sekarang
      </button>
    </div>`;
}

function isFromPreviousDay(dateStr) {
  const opened = new Date(dateStr);
  const today = (typeof db !== 'undefined' && db.now) ? db.now() : new Date();
  return opened.toDateString() !== today.toDateString();
}

function showOldShiftWarning() {
  const grid = document.getElementById('productGrid');
  const openedDate = new Date(currentShift.opened_at).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const openedTime = new Date(currentShift.opened_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  grid.innerHTML = `
    <div class="shift-closed-ui text-center py-5">
      <i class="bi bi-exclamation-triangle-fill" style="font-size:4rem;color:#f5ce0f;opacity:0.85;"></i>
      <h5 class="mt-3 fw-bold">Shift Sebelumnya Masih Terbuka</h5>
      <p class="text-muted small mt-2">Shift tanggal <strong>${openedDate}</strong> pukul ${openedTime} belum ditutup.<br>Tutup toko terlebih dahulu sebelum memulai shift baru.</p>
      <button class="btn btn-warning mt-2 fw-bold" onclick="showCloseShiftModal()">
        <i class="bi bi-lock-fill"></i> Tutup Toko Sekarang
      </button>
    </div>`;
}

async function initShift() {
  try {
    currentShift = await db.getCurrentShift();
    updateShiftUI();
    if (!currentShift) {
      showShiftClosedUI();
    } else if (isFromPreviousDay(currentShift.opened_at)) {
      showOldShiftWarning();
    } else {
      loadProducts();
    }
  } catch (err) {
    console.error('Shift init error:', err);
    showShiftClosedUI();
  }
}

function showOpenShiftModal() {
  document.getElementById('openingCash').value = 0;
  new bootstrap.Modal(document.getElementById('openShiftModal')).show();
}

async function openShift() {
  const openingCash = rupiahValue('openingCash');
  const openedBy = getCurrentUser() || 'kasir';

  const btn = document.querySelector('#openShiftModal .btn-success');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Membuka...';

  try {
    currentShift = await db.openShift(openingCash, openedBy);
    bootstrap.Modal.getInstance(document.getElementById('openShiftModal')).hide();
    updateShiftUI();
    loadProducts();
  } catch (err) {
    showToast('Gagal buka toko: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-unlock"></i> Buka Toko';
  }
}

async function showCloseShiftModal() {
  if (!currentShift) return;

  const btn = document.getElementById('btnTutupToko');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
  }

  try {
    const [sales, expenses] = await Promise.all([
      db.getShiftSales(currentShift.id),
      db.getShiftExpenses(currentShift.id)
    ]);
    const expenseTotal = expenses.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);
    const expectedCash = currentShift.opening_cash + sales.total_tunai - expenseTotal;

    document.getElementById('shiftSummary').innerHTML = `
      <div class="card shift-summary-card mb-3">
        <div class="card-body p-3">
          <div class="row g-2 small">
            <div class="col-6"><span class="text-muted">Waktu Buka</span></div>
            <div class="col-6 text-end">${new Date(currentShift.opened_at).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
            <div class="col-12"><hr class="my-1"></div>
            <div class="col-6"><span class="text-muted">Total Transaksi</span></div>
            <div class="col-6 text-end fw-bold">${sales.count}</div>
            <div class="col-6"><span class="text-muted">Total Penjualan</span></div>
            <div class="col-6 text-end fw-bold">${formatRupiah(sales.total)}</div>
            <div class="col-6"><span class="text-muted">Tunai</span></div>
            <div class="col-6 text-end">${formatRupiah(sales.total_tunai)}</div>
            <div class="col-6"><span class="text-muted">QRIS</span></div>
            <div class="col-6 text-end">${formatRupiah(sales.total_qris)}</div>
            <div class="col-12"><hr class="my-1"></div>
            <div class="col-6"><span class="text-muted">Uang Awal</span></div>
            <div class="col-6 text-end">${formatRupiah(currentShift.opening_cash)}</div>
            <div class="col-6"><span class="text-muted">Pengeluaran Kas (${expenses.length}x)</span></div>
            <div class="col-6 text-end ${expenseTotal > 0 ? 'text-danger fw-semibold' : ''}">${expenseTotal > 0 ? '-' + formatRupiah(expenseTotal) : 'Rp0'}</div>
            <div class="col-6"><span class="fw-semibold">Uang Diharapkan</span></div>
            <div class="col-6 text-end fw-bold">${formatRupiah(expectedCash)}</div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('shiftSummary').dataset.expectedCash = expectedCash;
    document.getElementById('shiftSummary').dataset.salesTotal = sales.total;
    document.getElementById('closingCash').value = '';
    document.getElementById('closeNotes').value = '';
    document.getElementById('differenceDisplay').classList.add('d-none');
    document.getElementById('differenceDisplay').textContent = '';

    new bootstrap.Modal(document.getElementById('closeShiftModal')).show();
  } catch (err) {
    showToast('Gagal memuat ringkasan shift: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-lock"></i> <span class="d-none d-lg-inline">Tutup Toko</span>';
    }
  }
}

function updateDifference() {
  const closingCash = rupiahValue('closingCash');
  const expectedCash = parseInt(document.getElementById('shiftSummary').dataset.expectedCash, 10) || 0;
  const diff = closingCash - expectedCash;
  const el = document.getElementById('differenceDisplay');
  el.classList.remove('d-none', 'alert-success', 'alert-danger', 'alert-warning');

  if (document.getElementById('closingCash').value === '') {
    el.classList.add('d-none');
    return;
  }

  const label = 'Selisih: ';
  if (diff === 0) {
    el.classList.add('alert-success');
    el.textContent = label + 'Rp0 (PAS)';
  } else if (diff > 0) {
    el.classList.add('alert-warning');
    el.textContent = label + formatRupiah(diff) + ' (LEBIH)';
  } else {
    el.classList.add('alert-danger');
    el.textContent = label + formatRupiah(diff) + ' (KURANG)';
  }
}

async function closeShift() {
  const rawVal = document.getElementById('closingCash').value.replace(/\D/g, '');
  if (!rawVal) {
    showToast('Masukkan jumlah uang akhir di laci', 'warning');
    return;
  }
  const closingCash = parseInt(rawVal, 10) || 0;
  const notes = document.getElementById('closeNotes').value.trim();

  const btn = document.querySelector('#closeShiftModal .btn-warning');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Menutup...';

  try {
    const closedBy = getCurrentUser() || 'kasir';
    const shiftId = currentShift.id;
    await db.closeShift(shiftId, closingCash, closedBy, notes);
    bootstrap.Modal.getInstance(document.getElementById('closeShiftModal')).hide();

    const total = parseInt(document.getElementById('shiftSummary').dataset.salesTotal, 10) || 0;
    document.getElementById('closeSuccessInfo').innerHTML = `
      <p class="mb-1">Shift telah ditutup</p>
      <p class="mb-0 fw-bold fs-5" style="color:var(--primary);">${formatRupiah(total)}</p>
    `;

    currentShift = null;
    updateShiftUI();
    showShiftClosedUI();

    new bootstrap.Modal(document.getElementById('closeSuccessModal')).show();
    prepareBackup(shiftId, closingCash, notes, closedBy);
    checkAndRunAutoBackup('shift_close');
  } catch (err) {
    showToast('Gagal tutup toko: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-lock"></i> Tutup Toko';
  }
}

let _backupData = null;

async function prepareBackup(shiftId, closingCash, notes, closedBy) {
  try {
    const [transactions, allProducts, allShifts, expenses] = await Promise.all([
      db.getShiftTransactions(shiftId, 5000),
      db.getProducts(),
      db.getShifts(50),
      db.getShiftExpenses(shiftId)
    ]);
    const shiftData = allShifts.find(s => s.id === shiftId) || { opening_cash: 0 };

    _backupData = {
      shiftId,
      closingCash,
      notes,
      closedBy,
      shiftData,
      transactions,
      products: allProducts,
      expenses
    };
  } catch (e) {
    console.error('Backup data prepare error:', e);
    _backupData = null;
  }
}

function printLastShiftReceipt() {
  const d = _backupData;
  if (!d) { showToast('Data rekap shift belum siap, tunggu sebentar...', 'warning'); return; }
  const completed = (d.transactions || []).filter(t => t.status === 'completed');
  let tunai = 0, qris = 0, disc = 0;
  completed.forEach(t => {
    if (t.payment_method === 'tunai') tunai += t.total_amount;
    else qris += t.total_amount;
    disc += (t.discount || 0);
  });
  const expenses = d.expenses || [];
  const expenseTotal = expenses.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);
  const opening = d.shiftData.opening_cash || 0;
  const expected = opening + tunai - expenseTotal;
  printShiftReceipt({
    shiftId: d.shiftId,
    openedBy: d.shiftData.opened_by || 'kasir',
    closedBy: d.closedBy || 'kasir',
    openedAt: d.shiftData.opened_at,
    closedAt: d.shiftData.closed_at || db.now().toISOString(),
    txCount: completed.length,
    totalSales: completed.reduce((s, t) => s + t.total_amount, 0),
    totalTunai: tunai,
    totalQris: qris,
    totalDiscount: disc,
    openingCash: opening,
    expenseTotal,
    expectedCash: expected,
    closingCash: d.closingCash,
    difference: d.closingCash - expected,
    notes: d.notes || '',
    expenses
  });
}

async function downloadBackup() {
  const d = _backupData;
  if (!d) { showToast('Data backup belum siap', 'warning'); return; }

  const completed = d.transactions.filter(t => t.status === 'completed');
  let tunaiTotal = 0, qrisTotal = 0;
  completed.forEach(t => {
    if (t.payment_method === 'tunai') tunaiTotal += t.total_amount;
    else qrisTotal += t.total_amount;
  });
  const expenses = d.expenses || [];
  const expenseTotal = expenses.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);

  const now = new Date().toLocaleString('id-ID');
  const dateStr = toLocalDateString();
  const storeSlug = STORE_INFO.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'konter-pos';

  const ws1 = XLSX.utils.aoa_to_sheet([]);
  XLSX.utils.sheet_add_aoa(ws1, [
    [`BACKUP SHIFT — ${STORE_INFO.name}`],
    ['Tanggal Tutup', now],
    ['Kasir', d.closedBy],
    [],
    ['RINGKASAN SHIFT'],
    ['Uang Awal', d.shiftData.opening_cash],
    ['Pengeluaran Kas', expenseTotal],
    ['Uang Diharapkan', d.shiftData.opening_cash + tunaiTotal - expenseTotal],
    ['Uang Akhir', d.closingCash],
    ['Selisih', d.closingCash - (d.shiftData.opening_cash + tunaiTotal - expenseTotal)],
    ['Catatan', d.notes],
    [],
    ['PENJUALAN'],
    ['Total Transaksi', completed.length],
    ['Total Omset', completed.reduce((s, t) => s + t.total_amount, 0)],
    ['Tunai', tunaiTotal],
    ['QRIS', qrisTotal],
    ['Diskon Total', completed.reduce((s, t) => s + t.discount, 0)],
  ], { origin: 'A1' });
  ws1['!cols'] = [{ wch: 18 }, { wch: 20 }];

  const ws2 = XLSX.utils.aoa_to_sheet([['ID', 'Daftar Item', 'Total', 'Diskon', 'Bayar', 'Kembali', 'Metode', 'Kasir', 'Status', 'Tanggal']]);
  const txRows = d.transactions.map(t => {
    const itemList = (t.transaction_items || []).map(it =>
      `${it.product_name}${it.note ? ' (' + it.note + ')' : ''} x${it.quantity}`
    ).join(', ');
    return [
      '#' + String(t.id).padStart(6, '0'), itemList || '-', t.total_amount, t.discount, t.paid_amount, t.change_amount,
      t.payment_method.toUpperCase(), t.cashier_username || '-', t.status, new Date(t.created_at).toLocaleString('id-ID')
    ];
  });
  XLSX.utils.sheet_add_aoa(ws2, txRows, { origin: 'A2' });
  ws2['!cols'] = [{ wch: 10 }, { wch: 38 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 22 }];

  const ws3 = XLSX.utils.aoa_to_sheet([['Nama Produk', 'Kategori', 'Harga', 'Stok']]);
  const stkRows = d.products.map(p => [p.name, p.category_name || '', p.price, p.stock]);
  XLSX.utils.sheet_add_aoa(ws3, stkRows, { origin: 'A2' });
  ws3['!cols'] = [{ wch: 30 }, { wch: 16 }, { wch: 12 }, { wch: 8 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, 'Ringkasan');
  XLSX.utils.book_append_sheet(wb, ws2, 'Transaksi');
  if (expenses.length) {
    const wsExp = XLSX.utils.aoa_to_sheet([
      ['Waktu', 'Keterangan', 'Nominal', 'Dicatat Oleh'],
      ...expenses.map(e => [new Date(e.created_at).toLocaleString('id-ID'), e.description, e.amount, e.created_by || 'kasir'])
    ]);
    wsExp['!cols'] = [{ wch: 22 }, { wch: 36 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsExp, 'Pengeluaran');
  }
  XLSX.utils.book_append_sheet(wb, ws3, 'Stok');
  await saveWorkbookXLSX(wb, `${storeSlug}-backup-${dateStr}.xlsx`);
}

function showMobilePrintModal() {
  const sel = document.getElementById('posMobilePrintMode');
  if (sel) sel.value = localStorage.getItem('konter_mobile_print_mode') || 'pc_lan';
  new bootstrap.Modal(document.getElementById('mobilePrintModal')).show();
}

function savePosMobilePrintMode() {
  const sel = document.getElementById('posMobilePrintMode');
  if (!sel) return;
  localStorage.setItem('konter_mobile_print_mode', sel.value || 'pc_lan');
  bootstrap.Modal.getInstance(document.getElementById('mobilePrintModal'))?.hide();
  showToast('Mode cetak HP disimpan', 'success');
}

// Auto-update check from POS header (Tauri desktop)
async function checkPosUpdate() {
  const btn = document.getElementById('btnPosUpdate');
  if (!btn) return;
  btn.disabled = true;
  try {
    const info = await db.checkAppUpdate();
    if (!info) {
      showToast('Aplikasi sudah versi terbaru', 'success');
    } else {
      const notes = (info.body || '').trim();
      const confirmMsg = `Update Konter POS v${info.version} tersedia.` +
        (notes ? `\n\nChangelog:\n${notes}` : '') +
        `\n\nUnduh & pasang sekarang?`;
      const ok = await showConfirm(confirmMsg);
      if (ok) {
        showToast('Mengunduh update, aplikasi akan restart otomatis...', 'info');
        await db.installAppUpdate();
      }
    }
  } catch (err) {
    showToast('Gagal cek update: ' + err, 'error');
  } finally {
    btn.disabled = false;
  }
}

// Init
document.addEventListener('DOMContentLoaded', async () => {
  if (!checkKasirAuth()) return;
  setupRupiahInputs();
  document.getElementById('userDisplay').textContent = 'Kasir: ' + getCurrentUser();
  document.getElementById('versionDisplay').textContent = APP_VERSION;
  if (db.isTauri()) {
    const upBtn = document.getElementById('btnPosUpdate');
    if (upBtn) upBtn.classList.remove('d-none');
  } else {
    const mpBtn = document.getElementById('btnMobilePrint');
    if (mpBtn) mpBtn.classList.remove('d-none');
  }
  try {
    await db.init();
    updateClock();
    await loadStoreInfo();
    updateQrisButtonVisibility();
    updateHeldCartsBadge();
    await loadCategoriesPOS();
    await initShift();
    startAutoBackupScheduler();
  } catch (err) {
    console.error('Init error:', err);
    showShiftClosedUI();
  }
});
