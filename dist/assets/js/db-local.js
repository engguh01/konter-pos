// KONTER POS — Dual Storage Engine (Tauri 2 SQLite + IndexedDB Browser Fallback)
'use strict';

const SQLITE_DB = 'sqlite:konter_pos.db';
const IDB_NAME = 'konter_pos';
const IDB_VER = 3;

const DEFAULT_SETTINGS = {
  store_name: 'KONTER POS',
  store_address: 'Alamat Konter Anda',
  store_phone: '',
  receipt_footer_1: 'Terima Kasih',
  receipt_footer_2: 'Barang yang sudah dibeli tidak dapat dikembalikan',
  print_copy: '1',
  low_stock_threshold: '3',
  printer_mode: 'dialog',
  printer_name: '',
  paper_size: '58',
  open_drawer: '0',
  auto_backup_enabled: '0',
  auto_backup_dir: '',
  auto_backup_interval: 'daily',
  auto_backup_time: '21:00',
  auto_backup_keep: '14',
  auto_backup_last_at: '',
  lan_server_enabled: '0',
  lan_server_port: '8787',
  qris_image: ''
};

const DEFAULT_CATEGORIES = [
  { name: 'Voucher', is_device_tracked: 0 },
  { name: 'Tempered Glass', is_device_tracked: 1 },
  { name: 'Hydrogel', is_device_tracked: 1 },
  { name: 'Aksesoris', is_device_tracked: 0 },
  { name: 'Lainnya', is_device_tracked: 0 }
];

function isTauriEnv() {
  return typeof window !== 'undefined' && !!(window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke);
}

function tauriInvoke(cmd, args) {
  return window.__TAURI__.core.invoke(cmd, args || {});
}

// ── SHA-256 (Web Crypto + Pure-JS fallback untuk HTTP LAN non-HTTPS) ──
function sha256PureJS(ascii) {
  function rightRotate(v, amount) { return (v >>> amount) | (v << (32 - amount)); }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const utf8 = unescape(encodeURIComponent(ascii));
  const asciiBitLength = utf8.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      if (primeCounter < 8) hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  const padded = utf8 + '\x80' + '\x00'.repeat((64 - ((utf8.length + 9) % 64)) % 64);
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = ((asciiBitLength / maxWord) | 0);
  words[words.length] = (asciiBitLength | 0);
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16);
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ ((~e) & hash[6]))
        + k[i]
        + (w[i] = (i < 16) ? w[i] : (
          w[i - 16]
          + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
          + w[i - 7]
          + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += ((b < 16) ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

async function sha256(str) {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const data = new TextEncoder().encode(str);
    const buf = await crypto.subtle.digest('SHA-256', data);
    const arr = Array.from(new Uint8Array(buf));
    return arr.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256PureJS(String(str));
}

function normalizeDeviceKey(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function cleanBarcode(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s ? s : null;
}

function cleanCostPrice(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = parseInt(val, 10);
  return isNaN(n) || n < 0 ? null : n;
}

let _serverClockOffsetMs = 0;

function syncedNow() {
  return new Date(Date.now() + _serverClockOffsetMs);
}

function localNowISO() {
  const d = syncedNow();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

// ============================================================
// SQLITE DRIVER (TAURI 2 DESKTOP + LAN MOBILE CLIENT)
// ============================================================
let _sqliteReady = false;
let _lanChecked = false;
let _isLanMode = false;

async function detectLanMode() {
  if (_lanChecked) return _isLanMode;
  _lanChecked = true;
  if (isTauriEnv()) return false;
  if (typeof window === 'undefined' || !window.location || !window.location.protocol.startsWith('http')) {
    return false;
  }
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 1800) : null;
    const resp = await fetch('/api/ping', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
    if (timer) clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.ok && data.mode === 'lan') {
        _isLanMode = true;
        if (data.server_now) {
          const parsed = new Date(data.server_now).getTime();
          if (!isNaN(parsed)) {
            _serverClockOffsetMs = parsed - Date.now();
          }
        }
      }
    }
  } catch (_) {
    _isLanMode = false;
  }
  return _isLanMode;
}

function useSqlBackend() {
  return isTauriEnv() || _isLanMode;
}

async function sqlInit() {
  if (_sqliteReady) return;
  if (isTauriEnv()) {
    await tauriInvoke('plugin:sql|load', { db: SQLITE_DB });
  }
  _sqliteReady = true;
}

async function sqlSelect(query, values) {
  await sqlInit();
  if (_isLanMode && !isTauriEnv()) {
    const resp = await fetch('/api/sql/select', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, values: values || [] })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Gagal query server LAN');
    return data;
  }
  return tauriInvoke('plugin:sql|select', {
    db: SQLITE_DB,
    query: query,
    values: values || []
  });
}

async function sqlExecute(query, values) {
  await sqlInit();
  if (_isLanMode && !isTauriEnv()) {
    const resp = await fetch('/api/sql/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, values: values || [] })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Gagal eksekusi server LAN');
    return {
      rowsAffected: data.rowsAffected || 0,
      lastInsertId: data.lastInsertId || 0
    };
  }
  const res = await tauriInvoke('plugin:sql|execute', {
    db: SQLITE_DB,
    query: query,
    values: values || []
  });
  // tauri-plugin-sql returns [rowsAffected, lastInsertId]
  return {
    rowsAffected: Array.isArray(res) ? res[0] : (res && res.rowsAffected) || 0,
    lastInsertId: Array.isArray(res) ? res[1] : (res && res.lastInsertId) || 0
  };
}

// ============================================================
// INDEXEDDB DRIVER (BROWSER FALLBACK)
// ============================================================
let _idb = null;
let _idbPromise = null;

function openIDB() {
  if (_idb) return Promise.resolve(_idb);
  if (_idbPromise) return _idbPromise;

  _idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VER);
    req.onupgradeneeded = function (e) {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('categories')) {
        const s = d.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_name', 'name', { unique: true });
      }
      if (!d.objectStoreNames.contains('products')) {
        const s = d.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_name', 'name', { unique: false });
        s.createIndex('idx_category_id', 'category_id', { unique: false });
      }
      if (!d.objectStoreNames.contains('product_device_logs')) {
        const s = d.createObjectStore('product_device_logs', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_product_id', 'product_id', { unique: false });
        s.createIndex('idx_device_key', 'device_key', { unique: false });
      }
      if (!d.objectStoreNames.contains('transactions')) {
        const s = d.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_created_at', 'created_at', { unique: false });
        s.createIndex('idx_shift_id', 'shift_id', { unique: false });
        s.createIndex('idx_status', 'status', { unique: false });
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
      if (!d.objectStoreNames.contains('settings')) {
        d.createObjectStore('settings', { keyPath: 'key' });
      }
      if (!d.objectStoreNames.contains('shift_expenses')) {
        const s = d.createObjectStore('shift_expenses', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_shift_id', 'shift_id', { unique: false });
        s.createIndex('idx_created_at', 'created_at', { unique: false });
      }
      if (!d.objectStoreNames.contains('stock_logs')) {
        const s = d.createObjectStore('stock_logs', { keyPath: 'id', autoIncrement: true });
        s.createIndex('idx_product_id', 'product_id', { unique: false });
        s.createIndex('idx_created_at', 'created_at', { unique: false });
      }
    };
    req.onsuccess = function (e) { _idb = e.target.result; resolve(_idb); };
    req.onerror = function () { _idbPromise = null; reject(req.error); };
  });
  return _idbPromise;
}

function _req(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbGetAll(store) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readonly').objectStore(store).getAll());
}
async function idbGetOne(store, key) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readonly').objectStore(store).get(key));
}
async function idbAddOne(store, val) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readwrite').objectStore(store).add(val));
}
async function idbPutOne(store, val) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readwrite').objectStore(store).put(val));
}
async function idbDeleteOne(store, key) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readwrite').objectStore(store).delete(key));
}
async function idbGetByIndex(store, idx, val) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readonly').objectStore(store).index(idx).get(val));
}
async function idbGetAllByIndex(store, idx, val) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readonly').objectStore(store).index(idx).getAll(val));
}
async function idbCount(store) {
  const d = await openIDB();
  return _req(d.transaction(store, 'readonly').objectStore(store).count());
}

// ============================================================
// SEEDING
// ============================================================
let _seeded = false;

async function seedDefaults() {
  if (_seeded) return;
  const adminHash = await sha256('admin123');
  const kasirHash = await sha256('kasir');
  const now = localNowISO();

  if (useSqlBackend()) {
    const uCount = await sqlSelect('SELECT COUNT(*) as cnt FROM users');
    if (!uCount.length || uCount[0].cnt === 0) {
      await sqlExecute(
        'INSERT OR IGNORE INTO users (username, password_hash, role, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)',
        ['admin', adminHash, 'admin', now, now]
      );
      await sqlExecute(
        'INSERT OR IGNORE INTO users (username, password_hash, role, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)',
        ['kasir', kasirHash, 'kasir', now, now]
      );
    }
  } else {
    const uCount = await idbCount('users');
    if (uCount === 0) {
      await idbAddOne('users', { username: 'admin', password_hash: adminHash, role: 'admin', created_at: now, updated_at: now });
      await idbAddOne('users', { username: 'kasir', password_hash: kasirHash, role: 'kasir', created_at: now, updated_at: now });
    }
    const cCount = await idbCount('categories');
    if (cCount === 0) {
      for (const cat of DEFAULT_CATEGORIES) {
        await idbAddOne('categories', { name: cat.name, is_device_tracked: cat.is_device_tracked, created_at: now });
      }
    }
    const sCount = await idbCount('settings');
    if (sCount === 0) {
      for (const k of Object.keys(DEFAULT_SETTINGS)) {
        await idbPutOne('settings', { key: k, value: DEFAULT_SETTINGS[k] });
      }
    }
    // Auto-seed data contoh khusus untuk Live Demo di GitHub Pages (*.github.io)
    if (typeof window !== 'undefined' && window.location && window.location.hostname.endsWith('.github.io')) {
      const pCount = await idbCount('products');
      if (pCount === 0) {
        await seedGithubPagesDemoData();
      }
    }
  }
  _seeded = true;
}

async function seedGithubPagesDemoData() {
  try {
    const now = new Date();
    const p2 = n => String(n).padStart(2, '0');
    const fmtAgo = (daysAgo, hh, mm) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hh, mm, 0);
      return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:00`;
    };

    const cats = await idbGetAll('categories');
    const catId = name => (cats.find(c => c.name === name) || {}).id || null;
    let kpId = catId('Kartu Perdana');
    if (!kpId) {
      kpId = await idbAddOne('categories', { name: 'Kartu Perdana', is_device_tracked: 0, created_at: localNowISO() });
    }

    const demoProducts = [
      { name: 'Voucher Telkomsel 6GB 5Hr', price: 17000, cost_price: 14500, stock: 24, category_id: catId('Voucher') },
      { name: 'Voucher Axis 1.5GB 5Hr', price: 14500, cost_price: 12000, stock: 18, category_id: catId('Voucher') },
      { name: 'Voucher Indosat 5GB 5Hr', price: 18500, cost_price: 15800, stock: 15, category_id: catId('Voucher') },
      { name: 'Voucher Smartfren 8GB 7Hr', price: 22000, cost_price: 19000, stock: 2, category_id: catId('Voucher') },
      { name: 'Hydrogel Vivan Bening', price: 30000, cost_price: 12000, stock: 16, category_id: catId('Hydrogel') },
      { name: 'Hydrogel Vivan Matte Gaming', price: 50000, cost_price: 20000, stock: 11, category_id: catId('Hydrogel') },
      { name: 'Hydrogel Olike Anti-Blue', price: 35000, cost_price: 15000, stock: 9, category_id: catId('Hydrogel') },
      { name: 'Hydrogel Olike Privacy', price: 85000, cost_price: 38000, stock: 6, category_id: catId('Hydrogel') },
      { name: 'Tempered Glass 9D Full', price: 25000, cost_price: 9000, stock: 20, category_id: catId('Tempered Glass') },
      { name: 'Tempered Glass Anti Spy', price: 40000, cost_price: 16000, stock: 2, category_id: catId('Tempered Glass') },
      { name: 'SP Telkomsel 7GB 30Hr', price: 38000, cost_price: 32000, stock: 8, category_id: kpId },
      { name: 'Kabel Data Type-C Fast 3A', price: 25000, cost_price: 11000, stock: 12, category_id: catId('Aksesoris') },
      { name: 'Adaptor Charger 20W PD', price: 65000, cost_price: 35000, stock: 3, category_id: catId('Aksesoris') }
    ];

    const created = [];
    const tsNow = localNowISO();
    for (const p of demoProducts) {
      const id = await idbAddOne('products', Object.assign({ barcode: null, created_at: tsNow, updated_at: tsNow }, p));
      created.push(Object.assign({ id }, p));
    }

    const shiftId = await idbAddOne('shifts', {
      opening_cash: 200000,
      opened_by: 'kasir',
      opened_at: fmtAgo(0, 8, 0),
      status: 'open'
    });

    const txSeeds = [
      [5, 10, 15, 'tunai', [0, 4], ['', 'Redmi Note 12']],
      [4, 14, 20, 'qris',  [5, 11], ['iPhone 13', '']],
      [3, 11, 5,  'tunai', [1, 8], ['', 'Samsung A54']],
      [2, 16, 40, 'qris',  [7, 12], ['iPhone 14 Pro', '']],
      [1, 10, 45, 'tunai', [4, 0], ['Redmi Note 12', '']],
      [0, 9,  12, 'tunai', [0, 4], ['', 'Redmi Note 13']],
      [0, 10, 35, 'qris',  [5, 11], ['iPhone 13', '']],
      [0, 11, 20, 'tunai', [1, 8], ['', 'Samsung A54']]
    ];
    for (const [daysAgo, hh, mm, pm, idxs, notes] of txSeeds) {
      const createdAt = fmtAgo(daysAgo, hh, mm);
      const items = idxs.map((idx, i) => ({
        product_id: created[idx].id,
        product_name: created[idx].name,
        price: created[idx].price,
        cost_price: created[idx].cost_price,
        quantity: 1,
        subtotal: created[idx].price,
        note: notes[i] || ''
      }));
      const total = items.reduce((s, it) => s + it.subtotal, 0);
      const paid = pm === 'tunai' ? Math.ceil(total / 10000) * 10000 : total;
      const txId = await idbAddOne('transactions', {
        total_amount: total,
        discount: 0,
        payment_method: pm,
        paid_amount: paid,
        change_amount: paid - total,
        status: 'completed',
        shift_id: shiftId,
        cashier_username: 'kasir',
        created_at: createdAt
      });
      for (const it of items) {
        await idbAddOne('transaction_items', Object.assign({ transaction_id: txId }, it));
        if (it.note) {
          await idbAddOne('product_device_logs', {
            product_id: it.product_id,
            device_name: it.note,
            device_key: normalizeDeviceKey(it.note),
            usage_count: 1,
            last_used_at: createdAt
          });
        }
      }
    }

    await idbAddOne('shift_expenses', {
      shift_id: shiftId,
      amount: 25000,
      description: 'Bayar paket COD lakban & tisu',
      created_by: 'kasir',
      created_at: fmtAgo(0, 10, 5)
    });
  } catch (e) {
    console.warn('Demo seed warning:', e);
  }
}

// ============================================================
// UNIFIED DB API
// ============================================================
const db = {
  isTauri() {
    return isTauriEnv();
  },

  isLan() {
    return _isLanMode;
  },

  now() {
    return syncedNow();
  },

  async init() {
    await detectLanMode();
    if (useSqlBackend()) {
      await sqlInit();
    } else {
      await openIDB();
    }
    await seedDefaults();
  },

  // ── Settings ──
  async getSettings() {
    const result = Object.assign({}, DEFAULT_SETTINGS);
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT key, value FROM settings');
      rows.forEach(r => { result[r.key] = r.value; });
    } else {
      const rows = await idbGetAll('settings');
      rows.forEach(r => { result[r.key] = r.value; });
    }
    return result;
  },

  async saveSettings(updates) {
    const keys = Object.keys(updates);
    if (useSqlBackend()) {
      for (const k of keys) {
        const val = updates[k] == null ? '' : String(updates[k]);
        await sqlExecute(
          'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          [k, val]
        );
      }
    } else {
      for (const k of keys) {
        const val = updates[k] == null ? '' : String(updates[k]);
        await idbPutOne('settings', { key: k, value: val });
      }
    }
    return db.getSettings();
  },

  // ── Categories ──
  async getCategories() {
    if (useSqlBackend()) {
      return sqlSelect('SELECT id, name, is_device_tracked, created_at FROM categories ORDER BY id ASC');
    }
    const all = await idbGetAll('categories');
    all.sort((a, b) => a.id - b.id);
    return all;
  },

  async addCategory(name, isDeviceTracked) {
    const clean = String(name || '').trim();
    if (!clean) throw new Error('Nama kategori wajib diisi');
    const tracked = isDeviceTracked ? 1 : 0;
    const now = localNowISO();

    if (useSqlBackend()) {
      const res = await sqlExecute(
        'INSERT INTO categories (name, is_device_tracked, created_at) VALUES ($1, $2, $3)',
        [clean, tracked, now]
      );
      return { id: res.lastInsertId, name: clean, is_device_tracked: tracked, created_at: now };
    }
    const existing = await idbGetAll('categories');
    if (existing.some(c => c.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Kategori sudah ada');
    }
    const id = await idbAddOne('categories', { name: clean, is_device_tracked: tracked, created_at: now });
    return { id, name: clean, is_device_tracked: tracked, created_at: now };
  },

  async updateCategory(id, updates) {
    const clean = updates.name !== undefined ? String(updates.name).trim() : undefined;
    const tracked = updates.is_device_tracked !== undefined ? (updates.is_device_tracked ? 1 : 0) : undefined;

    if (useSqlBackend()) {
      const existing = await sqlSelect('SELECT * FROM categories WHERE id = $1', [id]);
      if (!existing.length) throw new Error('Kategori tidak ditemukan');
      const nextName = clean !== undefined ? clean : existing[0].name;
      const nextTracked = tracked !== undefined ? tracked : existing[0].is_device_tracked;
      await sqlExecute('UPDATE categories SET name = $1, is_device_tracked = $2 WHERE id = $3', [nextName, nextTracked, id]);
      return { id, name: nextName, is_device_tracked: nextTracked };
    }
    const existing = await idbGetOne('categories', id);
    if (!existing) throw new Error('Kategori tidak ditemukan');
    if (clean !== undefined) existing.name = clean;
    if (tracked !== undefined) existing.is_device_tracked = tracked;
    await idbPutOne('categories', existing);
    return existing;
  },

  async deleteCategory(id) {
    if (useSqlBackend()) {
      await sqlExecute('UPDATE products SET category_id = NULL WHERE category_id = $1', [id]);
      await sqlExecute('DELETE FROM categories WHERE id = $1', [id]);
      return true;
    }
    const prods = await idbGetAll('products');
    for (const p of prods) {
      if (p.category_id === id) {
        p.category_id = null;
        await idbPutOne('products', p);
      }
    }
    await idbDeleteOne('categories', id);
    return true;
  },

  // ── Product Device Logs (Auto-Tag Persamaan Tipe HP) ──
  async getAllDeviceLogsMap() {
    let logs;
    if (useSqlBackend()) {
      logs = await sqlSelect(
        'SELECT id, product_id, device_name, device_key, usage_count, last_used_at FROM product_device_logs ORDER BY usage_count DESC, last_used_at DESC'
      );
    } else {
      logs = await idbGetAll('product_device_logs');
      logs.sort((a, b) => (b.usage_count - a.usage_count) || (b.last_used_at || '').localeCompare(a.last_used_at || ''));
    }
    const map = {};
    logs.forEach(l => {
      if (!map[l.product_id]) map[l.product_id] = [];
      map[l.product_id].push(l);
    });
    return map;
  },

  async getProductDeviceLogs(productId) {
    if (useSqlBackend()) {
      return sqlSelect(
        'SELECT id, product_id, device_name, device_key, usage_count, last_used_at FROM product_device_logs WHERE product_id = $1 ORDER BY usage_count DESC, last_used_at DESC',
        [productId]
      );
    }
    const logs = await idbGetAllByIndex('product_device_logs', 'idx_product_id', productId);
    logs.sort((a, b) => (b.usage_count - a.usage_count) || (b.last_used_at || '').localeCompare(a.last_used_at || ''));
    return logs;
  },

  async logProductDevice(productId, deviceName) {
    const cleanName = String(deviceName || '').trim();
    const key = normalizeDeviceKey(cleanName);
    if (!productId || !key) return null;
    const now = localNowISO();

    if (useSqlBackend()) {
      await sqlExecute(
        `INSERT INTO product_device_logs (product_id, device_name, device_key, usage_count, last_used_at)
         VALUES ($1, $2, $3, 1, $4)
         ON CONFLICT(product_id, device_key)
         DO UPDATE SET usage_count = usage_count + 1, last_used_at = excluded.last_used_at`,
        [productId, cleanName, key, now]
      );
      return true;
    }
    const logs = await idbGetAllByIndex('product_device_logs', 'idx_product_id', productId);
    const existing = logs.find(l => l.device_key === key);
    if (existing) {
      existing.usage_count = (existing.usage_count || 1) + 1;
      existing.last_used_at = now;
      await idbPutOne('product_device_logs', existing);
      return existing;
    }
    const id = await idbAddOne('product_device_logs', {
      product_id: productId,
      device_name: cleanName,
      device_key: key,
      usage_count: 1,
      last_used_at: now
    });
    return { id, product_id: productId, device_name: cleanName, device_key: key, usage_count: 1, last_used_at: now };
  },

  async deleteProductDeviceLog(logId) {
    if (useSqlBackend()) {
      await sqlExecute('DELETE FROM product_device_logs WHERE id = $1', [logId]);
      return true;
    }
    await idbDeleteOne('product_device_logs', logId);
    return true;
  },

  // ── Products ──
  async getProducts(search, categoryId, includeDeleted) {
    const [cats, logsMap] = await Promise.all([
      db.getCategories(),
      db.getAllDeviceLogsMap()
    ]);
    const catMap = {};
    cats.forEach(c => { catMap[c.id] = c; });

    let all;
    if (useSqlBackend()) {
      all = includeDeleted
        ? await sqlSelect('SELECT * FROM products ORDER BY name COLLATE NOCASE ASC')
        : await sqlSelect('SELECT * FROM products WHERE COALESCE(is_deleted, 0) = 0 ORDER BY name COLLATE NOCASE ASC');
    } else {
      all = await idbGetAll('products');
      if (!includeDeleted) {
        all = all.filter(p => !p.is_deleted);
      }
      all.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'id'));
    }

    let result = all.map(p => {
      const cat = p.category_id ? catMap[p.category_id] : null;
      return Object.assign({}, p, {
        category_name: cat ? cat.name : 'Tanpa Kategori',
        is_device_tracked: cat ? !!cat.is_device_tracked : false,
        device_logs: logsMap[p.id] || []
      });
    });

    if (categoryId !== undefined && categoryId !== null && categoryId !== '' && categoryId !== 'all') {
      const cid = parseInt(categoryId, 10);
      result = result.filter(p => p.category_id === cid);
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      result = result.filter(p => {
        if ((p.name || '').toLowerCase().includes(q)) return true;
        if (p.barcode && p.barcode.toLowerCase().includes(q)) return true;
        if (p.category_name && p.category_name.toLowerCase().includes(q)) return true;
        if (p.device_logs && p.device_logs.some(l => (l.device_name || '').toLowerCase().includes(q))) return true;
        return false;
      });
    }

    return result;
  },

  async getProductByBarcode(barcode) {
    const code = cleanBarcode(barcode);
    if (!code) return null;
    const all = await db.getProducts();
    return all.find(p => p.barcode && p.barcode.toLowerCase() === code.toLowerCase()) || null;
  },

  async getProduct(id) {
    let p;
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM products WHERE id = $1', [id]);
      p = rows[0] || null;
    } else {
      p = await idbGetOne('products', id);
    }
    if (!p) return null;
    const logs = await db.getProductDeviceLogs(p.id);
    p.device_logs = logs;
    return p;
  },

  async addProduct(nameOrObj, price, stock) {
    const data = typeof nameOrObj === 'object' ? nameOrObj : { name: nameOrObj, price, stock };
    const cleanName = String(data.name || '').trim();
    const numPrice = parseInt(data.price, 10) || 0;
    const numStock = parseInt(data.stock, 10) || 0;
    const catId = data.category_id ? parseInt(data.category_id, 10) : null;
    const costPrice = cleanCostPrice(data.cost_price);
    const barcode = cleanBarcode(data.barcode);
    const now = localNowISO();

    if (useSqlBackend()) {
      try {
        const res = await sqlExecute(
          'INSERT INTO products (name, price, cost_price, stock, category_id, barcode, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
          [cleanName, numPrice, costPrice, numStock, catId, barcode, now, now]
        );
        return { id: res.lastInsertId, name: cleanName, price: numPrice, cost_price: costPrice, stock: numStock, category_id: catId, barcode, created_at: now, updated_at: now };
      } catch (e) {
        if (String(e).toLowerCase().includes('unique')) {
          throw new Error('Barcode sudah digunakan produk lain');
        }
        throw e;
      }
    }

    if (barcode) {
      const all = await idbGetAll('products');
      if (all.some(p => p.barcode && p.barcode.toLowerCase() === barcode.toLowerCase())) {
        throw new Error('Barcode sudah digunakan produk lain');
      }
    }
    const id = await idbAddOne('products', {
      name: cleanName,
      price: numPrice,
      cost_price: costPrice,
      stock: numStock,
      category_id: catId,
      barcode: barcode,
      created_at: now,
      updated_at: now
    });
    return { id, name: cleanName, price: numPrice, cost_price: costPrice, stock: numStock, category_id: catId, barcode, created_at: now, updated_at: now };
  },

  async updateProduct(id, updates) {
    const now = localNowISO();
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM products WHERE id = $1', [id]);
      if (!rows.length) throw new Error('Produk tidak ditemukan');
      const cur = rows[0];
      const next = {
        name: updates.name !== undefined ? String(updates.name).trim() : cur.name,
        price: updates.price !== undefined ? parseInt(updates.price, 10) : cur.price,
        cost_price: updates.cost_price !== undefined ? cleanCostPrice(updates.cost_price) : cur.cost_price,
        stock: updates.stock !== undefined ? parseInt(updates.stock, 10) : cur.stock,
        category_id: updates.category_id !== undefined ? (updates.category_id ? parseInt(updates.category_id, 10) : null) : cur.category_id,
        barcode: updates.barcode !== undefined ? cleanBarcode(updates.barcode) : cur.barcode,
        updated_at: now
      };
      try {
        await sqlExecute(
          'UPDATE products SET name = $1, price = $2, cost_price = $3, stock = $4, category_id = $5, barcode = $6, updated_at = $7 WHERE id = $8',
          [next.name, next.price, next.cost_price, next.stock, next.category_id, next.barcode, next.updated_at, id]
        );
        if (next.stock !== cur.stock) {
          await db.addStockLog(id, next.name, next.stock - cur.stock, cur.stock, next.stock, 'edit', 'Edit manual produk', updates._by || 'admin');
        }
      } catch (e) {
        if (String(e).toLowerCase().includes('unique')) {
          throw new Error('Barcode sudah digunakan produk lain');
        }
        throw e;
      }
      return Object.assign({ id }, cur, next);
    }

    const existing = await idbGetOne('products', id);
    if (!existing) throw new Error('Produk tidak ditemukan');
    const merged = Object.assign({}, existing);
    if (updates.name !== undefined) merged.name = String(updates.name).trim();
    if (updates.price !== undefined) merged.price = parseInt(updates.price, 10);
    if (updates.cost_price !== undefined) merged.cost_price = cleanCostPrice(updates.cost_price);
    if (updates.stock !== undefined) merged.stock = parseInt(updates.stock, 10);
    if (updates.category_id !== undefined) merged.category_id = updates.category_id ? parseInt(updates.category_id, 10) : null;
    if (updates.barcode !== undefined) merged.barcode = cleanBarcode(updates.barcode);
    merged.updated_at = now;

    if (merged.barcode) {
      const all = await idbGetAll('products');
      if (all.some(p => p.id !== id && p.barcode && p.barcode.toLowerCase() === merged.barcode.toLowerCase())) {
        throw new Error('Barcode sudah digunakan produk lain');
      }
    }
    await idbPutOne('products', merged);
    if (merged.stock !== existing.stock) {
      await db.addStockLog(id, merged.name, merged.stock - existing.stock, existing.stock, merged.stock, 'edit', 'Edit manual produk', updates._by || 'admin');
    }
    return merged;
  },

  // ── Stock Logs & Quick Restock (Kartu Stok) ──
  async addStockLog(productId, productName, changeQty, stockBefore, stockAfter, reason, note, createdBy) {
    if (!productId || !changeQty) return null;
    const now = localNowISO();
    const rec = {
      product_id: productId,
      product_name: String(productName || ''),
      change_qty: parseInt(changeQty, 10) || 0,
      stock_before: parseInt(stockBefore, 10) || 0,
      stock_after: parseInt(stockAfter, 10) || 0,
      reason: reason || 'restok',
      note: String(note || '').trim(),
      created_by: createdBy || 'admin',
      created_at: now
    };
    try {
      if (useSqlBackend()) {
        const res = await sqlExecute(
          `INSERT INTO stock_logs (product_id, product_name, change_qty, stock_before, stock_after, reason, note, created_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [rec.product_id, rec.product_name, rec.change_qty, rec.stock_before, rec.stock_after, rec.reason, rec.note, rec.created_by, rec.created_at]
        );
        return Object.assign({ id: res.lastInsertId }, rec);
      }
      const id = await idbAddOne('stock_logs', rec);
      return Object.assign({ id }, rec);
    } catch (e) {
      console.warn('addStockLog warning:', e);
      return null;
    }
  },

  async restockProduct(productId, qtyDelta, note, createdBy) {
    const delta = parseInt(qtyDelta, 10);
    if (!delta || isNaN(delta)) throw new Error('Jumlah perubahan stok tidak valid');
    const prod = await db.getProduct(productId);
    if (!prod) throw new Error('Produk tidak ditemukan');
    const before = parseInt(prod.stock, 10) || 0;
    const after = Math.max(0, before + delta);
    const now = localNowISO();
    const reason = delta > 0 ? 'restok' : 'koreksi';

    if (useSqlBackend()) {
      await sqlExecute('UPDATE products SET stock = $1, updated_at = $2 WHERE id = $3', [after, now, productId]);
    } else {
      prod.stock = after;
      prod.updated_at = now;
      await idbPutOne('products', prod);
    }
    await db.addStockLog(productId, prod.name, after - before, before, after, reason, note || (delta > 0 ? 'Restok masuk' : 'Koreksi stok'), createdBy || 'admin');
    return { id: productId, name: prod.name, stock_before: before, stock_after: after, change_qty: after - before };
  },

  async getStockLogs(productId, limit) {
    limit = limit || 100;
    if (useSqlBackend()) {
      if (productId) {
        return sqlSelect('SELECT * FROM stock_logs WHERE product_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2', [productId, limit]);
      }
      return sqlSelect('SELECT * FROM stock_logs ORDER BY created_at DESC, id DESC LIMIT $1', [limit]);
    }
    const rows = productId
      ? await idbGetAllByIndex('stock_logs', 'idx_product_id', productId)
      : await idbGetAll('stock_logs');
    rows.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '') || (b.id - a.id));
    return rows.slice(0, limit);
  },

  async deleteProduct(id) {
    const now = localNowISO();
    if (useSqlBackend()) {
      // Soft delete: sembunyikan dari POS & katalog, tapi jaga relasi kategori di riwayat transaksi
      await sqlExecute('UPDATE products SET is_deleted = 1, barcode = NULL, updated_at = $1 WHERE id = $2', [now, id]);
      return true;
    }
    const existing = await idbGetOne('products', id);
    if (existing) {
      existing.is_deleted = 1;
      existing.barcode = null;
      existing.updated_at = now;
      await idbPutOne('products', existing);
    }
    return true;
  },

  // ── Transactions ──
  async getTransactions(limit, offset) {
    limit = limit || 50;
    offset = offset || 0;
    if (useSqlBackend()) {
      return sqlSelect('SELECT * FROM transactions ORDER BY created_at DESC LIMIT $1 OFFSET $2', [limit, offset]);
    }
    const all = await idbGetAll('transactions');
    all.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    return all.slice(offset, offset + limit);
  },

  async getTransactionsByDate(from, to, limit) {
    limit = limit || 5000;
    if (useSqlBackend()) {
      const clauses = [];
      const vals = [];
      if (from) { vals.push(from + 'T00:00:00'); clauses.push('created_at >= $' + vals.length); }
      if (to) { vals.push(to + 'T23:59:59.999Z'); clauses.push('created_at <= $' + vals.length); }
      const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
      vals.push(limit);
      return sqlSelect(`SELECT * FROM transactions ${where} ORDER BY created_at DESC LIMIT $${vals.length}`, vals);
    }
    const all = await idbGetAll('transactions');
    const result = all.filter(t => {
      if (from && t.created_at < from + 'T00:00:00') return false;
      if (to && t.created_at > to + 'T23:59:59.999Z') return false;
      return true;
    });
    result.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    return result.slice(0, limit);
  },

  async getTransaction(id) {
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM transactions WHERE id = $1', [id]);
      return rows[0] || null;
    }
    return idbGetOne('transactions', id);
  },

  async getShiftTransactions(shiftId, limit) {
    limit = limit || 50;
    let txs;
    if (useSqlBackend()) {
      txs = await sqlSelect(
        'SELECT * FROM transactions WHERE shift_id = $1 ORDER BY created_at DESC LIMIT $2',
        [shiftId, limit]
      );
    } else {
      txs = await idbGetAllByIndex('transactions', 'idx_shift_id', shiftId);
      txs.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      txs = txs.slice(0, limit);
    }
    if (!txs.length) return [];
    const items = await db.getTransactionItemsBatch(txs.map(t => t.id));
    const map = {};
    items.forEach(it => {
      if (!map[it.transaction_id]) map[it.transaction_id] = [];
      map[it.transaction_id].push(it);
    });
    return txs.map(t => Object.assign({}, t, { transaction_items: map[t.id] || [] }));
  },

  async getTransactionItems(transactionId) {
    if (useSqlBackend()) {
      return sqlSelect('SELECT * FROM transaction_items WHERE transaction_id = $1 ORDER BY id ASC', [transactionId]);
    }
    const all = await idbGetAllByIndex('transaction_items', 'idx_transaction_id', transactionId);
    all.sort((a, b) => a.id - b.id);
    return all;
  },

  async getTransactionItemsBatch(transactionIds) {
    if (!transactionIds || !transactionIds.length) return [];
    if (useSqlBackend()) {
      const CHUNK_SIZE = 400;
      const results = [];
      for (let i = 0; i < transactionIds.length; i += CHUNK_SIZE) {
        const chunk = transactionIds.slice(i, i + CHUNK_SIZE);
        const placeholders = chunk.map((_, idx) => '$' + (idx + 1)).join(',');
        const rows = await sqlSelect(`SELECT * FROM transaction_items WHERE transaction_id IN (${placeholders}) ORDER BY id ASC`, chunk);
        results.push(...rows);
      }
      return results;
    }
    const all = await idbGetAll('transaction_items');
    const idSet = {};
    transactionIds.forEach(id => { idSet[id] = true; });
    return all.filter(item => idSet[item.transaction_id]);
  },

  async createTransaction(opts) {
    const {
      totalAmount,
      discount,
      paymentMethod,
      paidAmount,
      changeAmount,
      items,
      shiftId,
      cashierUsername,
      _queuedAt
    } = opts;
    const createdAt = _queuedAt || localNowISO();

    if (useSqlBackend()) {
      const txRes = await sqlExecute(
        `INSERT INTO transactions (total_amount, discount, payment_method, paid_amount, change_amount, status, shift_id, cashier_username, created_at)
         VALUES ($1, $2, $3, $4, $5, 'completed', $6, $7, $8)`,
        [totalAmount, discount, paymentMethod, paidAmount, changeAmount, shiftId || null, cashierUsername || null, createdAt]
      );
      const txId = txRes.lastInsertId;

      for (const item of items) {
        const note = item.note ? String(item.note).trim() : '';
        const costPrice = cleanCostPrice(item.cost_price);
        await sqlExecute(
          `INSERT INTO transaction_items (transaction_id, product_id, product_name, price, cost_price, quantity, subtotal, note)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [txId, item.product_id, item.product_name, item.price, costPrice, item.quantity, item.subtotal, note]
        );
        const prevRows = await sqlSelect('SELECT stock FROM products WHERE id = $1', [item.product_id]);
        const stockBefore = prevRows.length ? (parseInt(prevRows[0].stock, 10) || 0) : 0;
        const stockAfter = Math.max(0, stockBefore - item.quantity);
        await sqlExecute(
          'UPDATE products SET stock = $1, updated_at = $2 WHERE id = $3',
          [stockAfter, createdAt, item.product_id]
        );
        await db.addStockLog(item.product_id, item.product_name, stockAfter - stockBefore, stockBefore, stockAfter, 'penjualan', 'Trx #' + String(txId).padStart(6, '0'), cashierUsername || 'kasir');
        if (note && item.product_id) {
          await db.logProductDevice(item.product_id, note);
        }
      }

      return {
        id: txId,
        total_amount: totalAmount,
        discount,
        payment_method: paymentMethod,
        paid_amount: paidAmount,
        change_amount: changeAmount,
        status: 'completed',
        shift_id: shiftId || null,
        cashier_username: cashierUsername || null,
        created_at: createdAt
      };
    }

    // IndexedDB fallback
    const d = await openIDB();
    const tx = d.transaction(['transactions', 'transaction_items', 'products'], 'readwrite');
    const txStore = tx.objectStore('transactions');
    const itemsStore = tx.objectStore('transaction_items');
    const prodStore = tx.objectStore('products');

    const txId = await _req(txStore.add({
      total_amount: totalAmount,
      discount,
      payment_method: paymentMethod,
      paid_amount: paidAmount,
      change_amount: changeAmount,
      status: 'completed',
      shift_id: shiftId || null,
      cashier_username: cashierUsername || null,
      created_at: createdAt
    }));

    for (const item of items) {
      const note = item.note ? String(item.note).trim() : '';
      await _req(itemsStore.add({
        transaction_id: txId,
        product_id: item.product_id,
        product_name: item.product_name,
        price: item.price,
        cost_price: cleanCostPrice(item.cost_price),
        quantity: item.quantity,
        subtotal: item.subtotal,
        note
      }));
      const prod = await _req(prodStore.get(item.product_id));
      if (prod) {
        prod.stock = Math.max(0, prod.stock - item.quantity);
        prod.updated_at = createdAt;
        prodStore.put(prod);
      }
    }

    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });

    for (const item of items) {
      const note = item.note ? String(item.note).trim() : '';
      if (note && item.product_id) {
        await db.logProductDevice(item.product_id, note);
      }
    }

    return {
      id: txId,
      total_amount: totalAmount,
      discount,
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
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM transactions WHERE id = $1', [id]);
      if (!rows.length) throw new Error('Transaksi tidak ditemukan');
      const trans = rows[0];
      if (trans.status === 'refunded') return trans;

      await sqlExecute("UPDATE transactions SET status = 'refunded' WHERE id = $1", [id]);
      const items = await sqlSelect('SELECT * FROM transaction_items WHERE transaction_id = $1', [id]);
      const now = localNowISO();
      for (const it of items) {
        if (it.product_id) {
          const prevRows = await sqlSelect('SELECT stock FROM products WHERE id = $1', [it.product_id]);
          const stockBefore = prevRows.length ? (parseInt(prevRows[0].stock, 10) || 0) : 0;
          const stockAfter = stockBefore + it.quantity;
          await sqlExecute('UPDATE products SET stock = $1, updated_at = $2 WHERE id = $3', [stockAfter, now, it.product_id]);
          await db.addStockLog(it.product_id, it.product_name, it.quantity, stockBefore, stockAfter, 'refund', 'Refund #' + String(id).padStart(6, '0'), 'admin');
        }
      }
      trans.status = 'refunded';
      return trans;
    }

    const d = await openIDB();
    const tx = d.transaction(['transactions', 'transaction_items', 'products'], 'readwrite');
    const txStore = tx.objectStore('transactions');
    const itemsStore = tx.objectStore('transaction_items');
    const prodStore = tx.objectStore('products');

    const trans = await _req(txStore.get(id));
    if (!trans) throw new Error('Transaksi tidak ditemukan');
    if (trans.status === 'refunded') return trans;
    trans.status = 'refunded';
    await _req(txStore.put(trans));

    const items = await _req(itemsStore.index('idx_transaction_id').getAll(id));
    for (const it of items) {
      if (it.product_id) {
        const prod = await _req(prodStore.get(it.product_id));
        if (prod) {
          prod.stock = (prod.stock || 0) + it.quantity;
          prodStore.put(prod);
        }
      }
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return trans;
  },

  async getSalesSummary(startDate, endDate) {
    if (useSqlBackend()) {
      const clauses = ["status = 'completed'"];
      const vals = [];
      if (startDate) { vals.push(startDate); clauses.push('created_at >= $' + vals.length); }
      if (endDate) { vals.push(endDate); clauses.push('created_at <= $' + vals.length); }
      return sqlSelect(`SELECT * FROM transactions WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC`, vals);
    }
    const all = await idbGetAllByIndex('transactions', 'idx_status', 'completed');
    return all.filter(t => {
      if (startDate && t.created_at < startDate) return false;
      if (endDate && t.created_at > endDate) return false;
      return true;
    });
  },

  async getDailySales(date) {
    return db.getSalesSummary(date + 'T00:00:00', date + 'T23:59:59.999Z');
  },

  // ── Shifts ──
  async openShift(openingCash, openedBy) {
    const current = await db.getCurrentShift();
    if (current) {
      throw new Error('Sudah ada shift yang terbuka. Tutup shift sebelumnya terlebih dahulu.');
    }
    const now = localNowISO();
    if (useSqlBackend()) {
      const res = await sqlExecute(
        "INSERT INTO shifts (opening_cash, opened_by, opened_at, status) VALUES ($1, $2, $3, 'open')",
        [openingCash, openedBy, now]
      );
      return { id: res.lastInsertId, opening_cash: openingCash, opened_by: openedBy, opened_at: now, status: 'open' };
    }
    const id = await idbAddOne('shifts', { opening_cash: openingCash, opened_by: openedBy, opened_at: now, status: 'open' });
    return { id, opening_cash: openingCash, opened_by: openedBy, opened_at: now, status: 'open' };
  },

  async closeShift(shiftId, closingCash, closedBy, notes) {
    const [sales, expenseTotal] = await Promise.all([
      db.getShiftSales(shiftId),
      db.getShiftExpenseTotal(shiftId)
    ]);
    const now = localNowISO();

    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM shifts WHERE id = $1', [shiftId]);
      if (!rows.length) throw new Error('Shift tidak ditemukan');
      const shift = rows[0];
      const expectedCash = shift.opening_cash + sales.total_tunai - expenseTotal;
      const difference = closingCash - expectedCash;
      await sqlExecute(
        "UPDATE shifts SET closed_at = $1, closed_by = $2, closing_cash = $3, expected_cash = $4, difference = $5, notes = $6, status = 'closed' WHERE id = $7",
        [now, closedBy, closingCash, expectedCash, difference, notes || '', shiftId]
      );
      return Object.assign({}, shift, {
        closed_at: now,
        closed_by: closedBy,
        closing_cash: closingCash,
        expected_cash: expectedCash,
        difference,
        notes: notes || '',
        status: 'closed'
      });
    }

    const shift = await idbGetOne('shifts', shiftId);
    if (!shift) throw new Error('Shift tidak ditemukan');
    const expectedCash = shift.opening_cash + sales.total_tunai - expenseTotal;
    const difference = closingCash - expectedCash;
    const updated = Object.assign({}, shift, {
      closed_at: now,
      closed_by: closedBy,
      closing_cash: closingCash,
      expected_cash: expectedCash,
      difference,
      notes: notes || '',
      status: 'closed'
    });
    await idbPutOne('shifts', updated);
    return updated;
  },

  // ── Shift Expenses (Pengeluaran Kas Laci) ──
  async addShiftExpense(shiftId, amount, description, createdBy) {
    const amt = parseInt(amount, 10) || 0;
    const desc = String(description || '').trim();
    if (!shiftId) throw new Error('Shift aktif tidak ditemukan');
    if (amt <= 0) throw new Error('Nominal pengeluaran harus lebih dari 0');
    if (!desc) throw new Error('Keterangan pengeluaran wajib diisi');
    const by = createdBy || 'kasir';
    const now = localNowISO();

    if (useSqlBackend()) {
      const res = await sqlExecute(
        'INSERT INTO shift_expenses (shift_id, amount, description, created_by, created_at) VALUES ($1, $2, $3, $4, $5)',
        [shiftId, amt, desc, by, now]
      );
      return { id: res.lastInsertId, shift_id: shiftId, amount: amt, description: desc, created_by: by, created_at: now };
    }
    const id = await idbAddOne('shift_expenses', {
      shift_id: shiftId,
      amount: amt,
      description: desc,
      created_by: by,
      created_at: now
    });
    return { id, shift_id: shiftId, amount: amt, description: desc, created_by: by, created_at: now };
  },

  async getShiftExpenses(shiftId) {
    if (!shiftId) return [];
    if (useSqlBackend()) {
      return sqlSelect('SELECT * FROM shift_expenses WHERE shift_id = $1 ORDER BY created_at DESC', [shiftId]);
    }
    const rows = await idbGetAllByIndex('shift_expenses', 'idx_shift_id', shiftId);
    rows.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    return rows;
  },

  async getShiftExpenseTotal(shiftId) {
    const list = await db.getShiftExpenses(shiftId);
    return list.reduce((s, e) => s + (parseInt(e.amount, 10) || 0), 0);
  },

  async deleteShiftExpense(id) {
    if (useSqlBackend()) {
      await sqlExecute('DELETE FROM shift_expenses WHERE id = $1', [id]);
      return true;
    }
    await idbDeleteOne('shift_expenses', id);
    return true;
  },

  async getExpensesByDate(from, to, limit) {
    limit = limit || 5000;
    if (useSqlBackend()) {
      const clauses = [];
      const vals = [];
      if (from) { vals.push(from + 'T00:00:00'); clauses.push('created_at >= $' + vals.length); }
      if (to) { vals.push(to + 'T23:59:59.999Z'); clauses.push('created_at <= $' + vals.length); }
      const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
      vals.push(limit);
      return sqlSelect(`SELECT * FROM shift_expenses ${where} ORDER BY created_at DESC LIMIT $${vals.length}`, vals);
    }
    const all = await idbGetAll('shift_expenses');
    const result = all.filter(e => {
      if (from && e.created_at < from + 'T00:00:00') return false;
      if (to && e.created_at > to + 'T23:59:59.999Z') return false;
      return true;
    });
    result.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    return result.slice(0, limit);
  },

  async getCurrentShift() {
    if (useSqlBackend()) {
      const rows = await sqlSelect("SELECT * FROM shifts WHERE status = 'open' ORDER BY id DESC LIMIT 1");
      return rows[0] || null;
    }
    const shifts = await idbGetAllByIndex('shifts', 'idx_status', 'open');
    if (!shifts.length) return null;
    shifts.sort((a, b) => b.id - a.id);
    return shifts[0];
  },

  async getShifts(limit, offset) {
    limit = limit || 50;
    offset = offset || 0;
    if (useSqlBackend()) {
      return sqlSelect('SELECT * FROM shifts ORDER BY opened_at DESC LIMIT $1 OFFSET $2', [limit, offset]);
    }
    const all = await idbGetAll('shifts');
    all.sort((a, b) => (b.opened_at || '').localeCompare(a.opened_at || ''));
    return all.slice(offset, offset + limit);
  },

  async getShiftSales(shiftId) {
    let completed;
    if (useSqlBackend()) {
      completed = await sqlSelect("SELECT total_amount, payment_method FROM transactions WHERE shift_id = $1 AND status = 'completed'", [shiftId]);
    } else {
      const all = await idbGetAllByIndex('transactions', 'idx_shift_id', shiftId);
      completed = all.filter(t => t.status === 'completed');
    }
    let total = 0, tunai = 0, qris = 0;
    completed.forEach(c => {
      total += c.total_amount;
      if (c.payment_method === 'tunai') tunai += c.total_amount;
      else qris += c.total_amount;
    });
    return { count: completed.length, total, total_tunai: tunai, total_qris: qris };
  },

  // ── Users ──
  async loginUser(username, password) {
    let user;
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM users WHERE username = $1 LIMIT 1', [username]);
      user = rows[0] || null;
    } else {
      user = await idbGetByIndex('users', 'idx_username', username);
    }
    if (!user) return null;
    const hash = await sha256(password);
    if (user.password_hash !== hash) return null;
    return { id: user.id, username: user.username, role: user.role };
  },

  async getUsers() {
    if (useSqlBackend()) {
      return sqlSelect('SELECT id, username, role, created_at, updated_at FROM users ORDER BY id ASC');
    }
    const all = await idbGetAll('users');
    all.sort((a, b) => a.id - b.id);
    return all;
  },

  async addUser(username, password, role) {
    const hash = await sha256(password);
    const now = localNowISO();
    if (useSqlBackend()) {
      const res = await sqlExecute(
        'INSERT INTO users (username, password_hash, role, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)',
        [username, hash, role, now, now]
      );
      return { id: res.lastInsertId, username, role, created_at: now, updated_at: now };
    }
    const existing = await idbGetByIndex('users', 'idx_username', username);
    if (existing) throw new Error('Username sudah digunakan');
    const id = await idbAddOne('users', { username, password_hash: hash, role, created_at: now, updated_at: now });
    return { id, username, role, created_at: now, updated_at: now };
  },

  async updateUser(id, updates) {
    const now = localNowISO();
    if (useSqlBackend()) {
      const rows = await sqlSelect('SELECT * FROM users WHERE id = $1', [id]);
      if (!rows.length) throw new Error('Pengguna tidak ditemukan');
      const cur = rows[0];
      const nextUsername = updates.username || cur.username;
      const nextRole = updates.role || cur.role;
      const nextHash = updates.password ? await sha256(updates.password) : cur.password_hash;
      await sqlExecute(
        'UPDATE users SET username = $1, password_hash = $2, role = $3, updated_at = $4 WHERE id = $5',
        [nextUsername, nextHash, nextRole, now, id]
      );
      return { id, username: nextUsername, role: nextRole, updated_at: now };
    }
    const existing = await idbGetOne('users', id);
    if (!existing) throw new Error('Pengguna tidak ditemukan');
    const merged = Object.assign({}, existing, updates, { updated_at: now });
    if (updates.password) {
      merged.password_hash = await sha256(updates.password);
      delete merged.password;
    }
    if (updates.username && updates.username !== existing.username) {
      const other = await idbGetByIndex('users', 'idx_username', updates.username);
      if (other && other.id !== id) throw new Error('Username sudah digunakan');
    }
    await idbPutOne('users', merged);
    return merged;
  },

  async deleteUser(id) {
    if (useSqlBackend()) {
      await sqlExecute('DELETE FROM users WHERE id = $1', [id]);
      return true;
    }
    await idbDeleteOne('users', id);
    return true;
  },

  // ── Native Backup / Restore (Tauri) ──
  async getDbPath() {
    if (isTauriEnv()) return tauriInvoke('get_db_path');
    if (_isLanMode) return 'SQLite PC via LAN (' + window.location.host + ')';
    return 'IndexedDB (Browser Mode)';
  },

  async backupDatabase() {
    if (!isTauriEnv()) throw new Error('Backup file .db hanya tersedia di aplikasi desktop Tauri.');
    try {
      await sqlExecute('PRAGMA wal_checkpoint(TRUNCATE)');
    } catch (e) {
      console.warn('WAL checkpoint warning:', e);
    }
    return tauriInvoke('backup_database_dialog');
  },

  async restoreDatabase() {
    if (!isTauriEnv()) throw new Error('Restore file .db hanya tersedia di aplikasi desktop Tauri.');
    try {
      await tauriInvoke('plugin:sql|close', { db: SQLITE_DB });
      _sqliteReady = false;
    } catch (e) {
      console.warn('SQL close warning:', e);
    }
    return tauriInvoke('restore_database_dialog');
  },

  async pickFolderDialog() {
    if (!isTauriEnv()) throw new Error('Pilih folder hanya tersedia di aplikasi desktop Tauri.');
    return tauriInvoke('pick_folder_dialog');
  },

  async runAutoBackup(dirPath, keepCount) {
    if (!isTauriEnv()) throw new Error('Auto-backup hanya tersedia di aplikasi desktop Tauri.');
    try {
      await sqlExecute('PRAGMA wal_checkpoint(TRUNCATE)');
    } catch (e) {
      console.warn('WAL checkpoint warning:', e);
    }
    const stamp = localNowISO().replace(/[:T]/g, '-');
    const savedPath = await tauriInvoke('auto_backup_to_dir', {
      dirPath,
      stamp,
      keepCount: parseInt(keepCount, 10) || 14
    });
    await db.saveSettings({ auto_backup_last_at: localNowISO() });
    return savedPath;
  },

  // ── Native ESC/POS Direct Print (Tauri Windows + LAN Mobile -> PC Printer) ──
  async listPrinters() {
    if (isTauriEnv()) return tauriInvoke('list_printers');
    if (_isLanMode) {
      const resp = await fetch('/api/printers', { cache: 'no-store' });
      if (!resp.ok) return [];
      return resp.json();
    }
    return [];
  },

  async printEscposReceipt(printerName, payload) {
    if (isTauriEnv()) {
      return tauriInvoke('print_escpos_receipt', { printerName, payload });
    }
    if (_isLanMode) {
      const resp = await fetch('/api/print-escpos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ printerName, payload })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal cetak ke printer PC');
      return data;
    }
    throw new Error('Direct print ESC/POS hanya tersedia di aplikasi desktop Tauri atau jaringan LAN.');
  },

  async printEscposShift(printerName, payload) {
    if (isTauriEnv()) {
      return tauriInvoke('print_escpos_shift', { printerName, payload });
    }
    if (_isLanMode) {
      const resp = await fetch('/api/print-shift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ printerName, payload })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal cetak struk shift ke printer PC');
      return data;
    }
    throw new Error('Direct print ESC/POS hanya tersedia di aplikasi desktop Tauri atau jaringan LAN.');
  },

  async testEscposPrinter(printerName, storeName, openDrawer, paperSize) {
    if (!isTauriEnv()) throw new Error('Tes printer ESC/POS hanya tersedia di aplikasi desktop Tauri.');
    return tauriInvoke('test_escpos_printer', { printerName, storeName, openDrawer: !!openDrawer, paperSize: paperSize || '58' });
  },

  // ── LAN Mobile Server (Tauri Desktop Host) ──
  async startLanServer(port) {
    if (!isTauriEnv()) throw new Error('Server LAN hanya bisa dijalankan dari aplikasi desktop PC.');
    return tauriInvoke('start_lan_server', { port: parseInt(port, 10) || 8787 });
  },

  async stopLanServer() {
    if (!isTauriEnv()) throw new Error('Server LAN hanya bisa dikontrol dari aplikasi desktop PC.');
    return tauriInvoke('stop_lan_server');
  },

  async getLanServerStatus() {
    if (!isTauriEnv()) return { running: _isLanMode, port: Number(window.location.port) || 8787, ip: window.location.hostname, url: window.location.origin };
    return tauriInvoke('get_lan_server_status');
  },

  // ── Native Auto-Updater (Tauri) ──
  async checkAppUpdate() {
    if (!isTauriEnv()) return null;
    return tauriInvoke('check_app_update');
  },

  async installAppUpdate() {
    if (!isTauriEnv()) throw new Error('Auto-update hanya tersedia di aplikasi desktop Tauri.');
    return tauriInvoke('install_app_update');
  },

  // ── Native Save File Dialog (PNG / XLSX) ──
  async saveBinaryFile(defaultName, filterName, extensions, uint8Array) {
    if (isTauriEnv()) {
      return tauriInvoke('save_file_dialog', {
        defaultName,
        filterName,
        extensions,
        data: Array.from(uint8Array)
      });
    }
    const blob = new Blob([uint8Array]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return defaultName;
  }
};
