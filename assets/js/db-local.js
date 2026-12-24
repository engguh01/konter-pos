// NAGA ACC — Local IndexedDB
'use strict';

const DB_NAME = 'naga_pos';
const DB_VER = 2;

// ── Web Crypto SHA-256 ──
async function sha256(str) {
  const data = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest('SHA-256', data);
  const arr = Array.from(new Uint8Array(buf));
  return arr.map(b => b.toString(16).padStart(2, '0')).join('');
}

// ── IndexedDB Connection ──
let _db = null;
let _initPromise = null;

function openDB() {
  if (_db) return Promise.resolve(_db);
  if (_initPromise) return _initPromise;

  _initPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = function (e) {
      const d = e.target.result;

      if (!d.objectStoreNames.contains('products')) {
        const s = d.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_name', 'name', { unique: false });
      }
      if (!d.objectStoreNames.contains('transactions')) {
        const s = d.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_created_at', 'created_at', { unique: false });
        s.createIndex('idx_shift_id', 'shift_id', { unique: false });
        s.createIndex('idx_status', 'status', { unique: false });
        s.createIndex('idx_cashier_username', 'cashier_username', { unique: false });
      }
      if (!d.objectStoreNames.contains('transaction_items')) {
        const s = d.createObjectStore('transaction_items', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_transaction_id', 'transaction_id', { unique: false });
      }
      if (!d.objectStoreNames.contains('shifts')) {
        const s = d.createObjectStore('shifts', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_status', 'status', { unique: false });
        s.createIndex('idx_opened_at', 'opened_at', { unique: false });
      }
      if (!d.objectStoreNames.contains('users')) {
        const s = d.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_username', 'username', { unique: true });
        s.createIndex('idx_role', 'role', { unique: false });
      }
    };
    req.onsuccess = function (e) { _db = e.target.result; resolve(_db); };
    req.onerror = function () { _initPromise = null; reject(req.error); };
  });
  return _initPromise;
}

// ── Internal helpers ──
function _req(request) {
  return new Promise(function (resolve, reject) {
    request.onsuccess = function () { resolve(request.result); };
    request.onerror = function () { reject(request.error); };
  });
}

async function _getAll(storeName) {
  const d = await openDB();
  return _req(d.transaction(storeName, 'readonly').objectStore(storeName).getAll());
}

async function _getOne(storeName, key) {
  const d = await openDB();
  return _req(d.transaction(storeName, 'readonly').objectStore(storeName).get(key));
}

async function _addOne(storeName, value) {
  const d = await openDB();
  return _req(d.transaction(storeName, 'readwrite').objectStore(storeName).add(value));
}

async function _putOne(storeName, value) {
  const d = await openDB();
  return _req(d.transaction(storeName, 'readwrite').objectStore(storeName).put(value));
}

async function _deleteOne(storeName, key) {
  const d = await openDB();
  return _req(d.transaction(storeName, 'readwrite').objectStore(storeName).delete(key));
}

async function _getByIndex(storeName, indexName, value) {
  const d = await openDB();
  const idx = d.transaction(storeName, 'readonly').objectStore(storeName).index(indexName);
  return _req(idx.get(value));
}

async function _getAllByIndex(storeName, indexName, value) {
  const d = await openDB();
  const idx = d.transaction(storeName, 'readonly').objectStore(storeName).index(indexName);
  return _req(idx.getAll(value));
}

async function _count(storeName) {
  const d = await openDB();
  return _req(d.transaction(storeName, 'readonly').objectStore(storeName).count());
}

// ── Seed default users ──
let _seeded = false;

async function seedUsers() {
  if (_seeded) return;
  const count = await _count('users');
  if (count === 0) {
    await _addOne('users', { username: 'admin', password_hash: await sha256('nagaacc124'), role: 'admin' });
    await _addOne('users', { username: 'kasir', password_hash: await sha256('kasir'), role: 'kasir' });
  }
  _seeded = true;
}

// ── dB Helper ──
const db = {
  async init() {
    await openDB();
    await seedUsers();
  },

  // ── Products ──
  async getProducts(search) {
    const all = await _getAll('products');
    let result = all;
    if (search) {
      const q = search.toLowerCase();
      result = all.filter(p => p.name.toLowerCase().includes(q));
    }
    result.sort(function (a, b) { return a.name.localeCompare(b.name, 'id'); });
    return result;
  },

  async getProduct(id) {
    return _getOne('products', id);
  },

  async addProduct(name, price, stock) {
    const id = await _addOne('products', { name: name, price: price, stock: stock });
    return { id: id, name: name, price: price, stock: stock };
  },

  async updateProduct(id, updates) {
    const existing = await _getOne('products', id);
    if (!existing) throw new Error('Produk tidak ditemukan');
    var merged = {};
    for (var k in existing) merged[k] = existing[k];
    for (var k in updates) merged[k] = updates[k];
    await _putOne('products', merged);
    return merged;
  },

  async deleteProduct(id) {
    await _deleteOne('products', id);
    return true;
  },

  // ── Transactions ──
  async getTransactions(limit, offset) {
    limit = limit || 50;
    offset = offset || 0;
    const all = await _getAll('transactions');
    all.sort(function (a, b) {
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
    return all.slice(offset, offset + limit);
  },

  async getTransactionsByDate(from, to, limit) {
    limit = limit || 5000;
    const all = await _getAll('transactions');
    const result = all.filter(function (t) {
      if (from && t.created_at < from + 'T00:00:00') return false;
      if (to && t.created_at > to + 'T23:59:59') return false;
      return true;
    });
    result.sort(function (a, b) {
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
    return result.slice(0, limit);
  },

  async getTransaction(id) {
    return _getOne('transactions', id);
  },

  async getShiftTransactions(shiftId, limit) {
    limit = limit || 50;
    const all = await _getAllByIndex('transactions', 'idx_shift_id', shiftId);
    if (!all || !all.length) return [];
    all.sort(function (a, b) {
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
    return all.slice(0, limit);
  },

  async getTransactionItems(transactionId) {
    const all = await _getAllByIndex('transaction_items', 'idx_transaction_id', transactionId);
    if (!all || !all.length) return [];
    all.sort(function (a, b) { return a.id - b.id; });
    return all;
  },

  async getTransactionItemsBatch(transactionIds) {
    if (!transactionIds || !transactionIds.length) return [];
    const all = await _getAll('transaction_items');
    const idSet = {};
    for (var i = 0; i < transactionIds.length; i++) idSet[transactionIds[i]] = true;
    return all.filter(function (item) { return idSet[item.transaction_id]; });
  },

  async createTransaction(opts) {
    var totalAmount = opts.totalAmount;
    var discount = opts.discount;
    var paymentMethod = opts.paymentMethod;
    var paidAmount = opts.paidAmount;
    var changeAmount = opts.changeAmount;
    var items = opts.items;
    var shiftId = opts.shiftId;
    var cashierUsername = opts.cashierUsername;
    var _queuedAt = opts._queuedAt;
    var createdAt = _queuedAt || new Date().toISOString();

    var d = await openDB();

    // dedup
    var allTx = await _getAll('transactions');
    var dup = null;
    for (var i = 0; i < allTx.length; i++) {
      var t = allTx[i];
      if (t.total_amount === totalAmount && t.created_at === createdAt &&
          t.cashier_username === cashierUsername) {
        dup = t;
        break;
      }
    }
    if (dup) return dup;

    // Start multi-store transaction
    var tx = d.transaction(['transactions', 'transaction_items', 'products'], 'readwrite');
    var txStore = tx.objectStore('transactions');
    var itemsStore = tx.objectStore('transaction_items');
    var prodStore = tx.objectStore('products');

    var txResult = await _req(txStore.add({
      total_amount: totalAmount,
      discount: discount,
      payment_method: paymentMethod,
      paid_amount: paidAmount,
      change_amount: changeAmount,
      status: 'completed',
      shift_id: shiftId || null,
      cashier_username: cashierUsername || null,
      created_at: createdAt
    }));

    var txId = txResult;

    for (var j = 0; j < items.length; j++) {
      var item = items[j];
      await _req(itemsStore.add({
        transaction_id: txId,
        product_id: item.product_id,
        product_name: item.product_name,
        price: item.price,
        quantity: item.quantity,
        subtotal: item.subtotal
      }));
    }

    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      var product = await _req(prodStore.get(it.product_id));
      if (product) {
        product.stock = Math.max(0, product.stock - it.quantity);
        prodStore.put(product);
      }
    }

    // Wait for transaction commit
    await new Promise(function (resolve, reject) {
      tx.oncomplete = resolve;
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error || new Error('Transaction aborted')); };
    });

    return {
      id: txId,
      total_amount: totalAmount,
      discount: discount,
      payment_method: paymentMethod,
      paid_amount: paidAmount,
      change_amount: changeAmount,
      status: 'completed',
      shift_id: shiftId || null,
      cashier_username: cashierUsername || null,
      created_at: createdAt
    };
  },

  async refundTransaction(id) {
    var d = await openDB();

    var tx = d.transaction(['transactions', 'transaction_items', 'products'], 'readwrite');
    var txStore = tx.objectStore('transactions');
    var itemsStore = tx.objectStore('transaction_items');
    var prodStore = tx.objectStore('products');

    var trans = await _req(txStore.get(id));
    if (!trans) throw new Error('Transaksi tidak ditemukan');

    trans.status = 'refunded';
    await _req(txStore.put(trans));

    var items = await _req(itemsStore.index('idx_transaction_id').getAll(id));

    for (var i = 0; i < items.length; i++) {
      if (items[i].product_id) {
        var product = await _req(prodStore.get(items[i].product_id));
        if (product) {
          product.stock = (product.stock || 0) + items[i].quantity;
          prodStore.put(product);
        }
      }
    }

    await new Promise(function (resolve, reject) {
      tx.oncomplete = resolve;
      tx.onerror = function () { reject(tx.error); };
    });

    return trans;
  },

  async getSalesSummary(startDate, endDate) {
    var all = await _getAllByIndex('transactions', 'idx_status', 'completed');
    return all.filter(function (t) {
      if (startDate && t.created_at < startDate) return false;
      if (endDate && t.created_at > endDate) return false;
      return true;
    });
  },

  async getDailySales(date) {
    var start = date + 'T00:00:00';
    var end = date + 'T23:59:59';
    var all = await _getAllByIndex('transactions', 'idx_status', 'completed');
    return all.filter(function (t) {
      return t.created_at >= start && t.created_at <= end;
    });
  },

  // ── Shifts ──
  async openShift(openingCash, openedBy) {
    var existing = await _getAllByIndex('shifts', 'idx_status', 'open');
    if (existing && existing.length > 0) {
      throw new Error('Sudah ada shift yang terbuka. Tutup shift sebelumnya terlebih dahulu.');
    }
    var id = await _addOne('shifts', {
      opening_cash: openingCash,
      opened_by: openedBy,
      opened_at: new Date().toISOString(),
      status: 'open'
    });
    return { id: id, opening_cash: openingCash, opened_by: openedBy, opened_at: new Date().toISOString(), status: 'open' };
  },

  async closeShift(shiftId, closingCash, closedBy, notes) {
    var shift = await _getOne('shifts', shiftId);
    if (!shift) throw new Error('Shift tidak ditemukan');

    var sales = await db.getShiftSales(shiftId);
    var expectedCash = shift.opening_cash + sales.total_tunai;
    var difference = closingCash - expectedCash;

    var updated = {};
    for (var k in shift) updated[k] = shift[k];
    updated.closed_at = new Date().toISOString();
    updated.closed_by = closedBy;
    updated.closing_cash = closingCash;
    updated.expected_cash = expectedCash;
    updated.difference = difference;
    updated.notes = notes || '';
    updated.status = 'closed';

    await _putOne('shifts', updated);
    return updated;
  },

  async getCurrentShift() {
    var shifts = await _getAllByIndex('shifts', 'idx_status', 'open');
    if (!shifts || !shifts.length) return null;
    shifts.sort(function (a, b) { return b.id - a.id; });
    return shifts[0];
  },

  async getShifts(limit, offset) {
    limit = limit || 50;
    offset = offset || 0;
    var all = await _getAll('shifts');
    all.sort(function (a, b) {
      return (b.opened_at || '').localeCompare(a.opened_at || '');
    });
    return all.slice(offset, offset + limit);
  },

  async getShiftSales(shiftId) {
    var all = await _getAllByIndex('transactions', 'idx_shift_id', shiftId);
    if (!all || !all.length) return { count: 0, total: 0, total_tunai: 0, total_qris: 0 };

    var completed = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].status === 'completed') completed.push(all[i]);
    }

    var total = 0, tunai = 0, qris = 0;
    for (var j = 0; j < completed.length; j++) {
      total += completed[j].total_amount;
      if (completed[j].payment_method === 'tunai') tunai += completed[j].total_amount;
      else qris += completed[j].total_amount;
    }
    return { count: completed.length, total: total, total_tunai: tunai, total_qris: qris };
  },

  // ── Users ──
  async loginUser(username, password) {
    var user = await _getByIndex('users', 'idx_username', username);
    if (!user) return null;
    var hash = await sha256(password);
    if (user.password_hash !== hash) return null;
    return { id: user.id, username: user.username, role: user.role };
  },

  async getUsers() {
    var all = await _getAll('users');
    all.sort(function (a, b) { return a.id - b.id; });
    return all;
  },

  async addUser(username, password, role) {
    // Check duplicate
    var existing = await _getByIndex('users', 'idx_username', username);
    if (existing) throw new Error('Username sudah digunakan');
    var hash = await sha256(password);
    var id = await _addOne('users', { username: username, password_hash: hash, role: role });
    return { id: id, username: username, role: role };
  },

  async updateUser(id, updates) {
    var existing = await _getOne('users', id);
    if (!existing) throw new Error('Pengguna tidak ditemukan');

    var merged = {};
    for (var k in existing) merged[k] = existing[k];
    for (var k in updates) merged[k] = updates[k];

    if (updates.password) {
      merged.password_hash = await sha256(updates.password);
      delete merged.password;
    }

    // Check username uniqueness
    if (updates.username && updates.username !== existing.username) {
      var other = await _getByIndex('users', 'idx_username', updates.username);
      if (other && other.id !== id) throw new Error('Username sudah digunakan');
    }

    await _putOne('users', merged);
    return merged;
  },

  async deleteUser(id) {
    await _deleteOne('users', id);
    return true;
  }
};
