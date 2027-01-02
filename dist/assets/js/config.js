// KONTER POS — Konfigurasi & Helper

const APP_VERSION = 'v2.3.0';

// Info toko dinamis (di-load dari database settings)
let STORE_INFO = {
  name: 'KONTER POS',
  address: 'Alamat Konter Anda',
  phone: '',
  footer1: 'Terima Kasih',
  footer2: 'Barang yang sudah dibeli tidak dapat dikembalikan',
  printCopy: true,
  lowStockThreshold: 3,
  printerMode: 'dialog',
  printerName: '',
  paperSize: '58',
  openDrawer: false,
  qrisImage: ''
};

async function loadStoreInfo() {
  try {
    if (typeof db !== 'undefined' && db.getSettings) {
      const s = await db.getSettings();
      STORE_INFO = {
        name: s.store_name || 'KONTER POS',
        address: s.store_address || '',
        phone: s.store_phone || '',
        footer1: s.receipt_footer_1 || 'Terima Kasih',
        footer2: s.receipt_footer_2 || '',
        printCopy: s.print_copy !== '0',
        lowStockThreshold: parseInt(s.low_stock_threshold, 10) || 3,
        printerMode: s.printer_mode || 'dialog',
        printerName: s.printer_name || '',
        paperSize: s.paper_size || '58',
        openDrawer: s.open_drawer === '1',
        qrisImage: s.qris_image || ''
      };
      applyStoreBranding();
      if (db.isTauri && db.isTauri() && s.lan_server_enabled === '1' && db.startLanServer) {
        db.startLanServer(parseInt(s.lan_server_port, 10) || 8787).catch(function (e) {
          console.warn('Auto-start LAN server warning:', e);
        });
      }
    }
  } catch (e) {
    console.warn('Gagal memuat pengaturan toko:', e);
  }
  return STORE_INFO;
}

function applyStoreBranding() {
  document.querySelectorAll('[data-store-name]').forEach(function (el) {
    el.textContent = STORE_INFO.name;
  });
  if (document.title) {
    document.title = document.title.replace(/^[^-]+-/, STORE_INFO.name + ' -');
  }
}

// Escape HTML untuk mencegah XSS saat render catatan/nama produk
function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Format tanggal/waktu lokal PC (WIB/WITA/WIT — bukan UTC)
function toLocalDateString(date) {
  var d = date ? new Date(date) : ((typeof db !== 'undefined' && db.now) ? db.now() : new Date());
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function toLocalISOString(date) {
  var d = date ? new Date(date) : ((typeof db !== 'undefined' && db.now) ? db.now() : new Date());
  var h = String(d.getHours()).padStart(2, '0');
  var mi = String(d.getMinutes()).padStart(2, '0');
  var s = String(d.getSeconds()).padStart(2, '0');
  return toLocalDateString(d) + 'T' + h + ':' + mi + ':' + s;
}

// Format rupiah
function formatRupiah(val) {
  return 'Rp' + Number(val || 0).toLocaleString('id-ID');
}

function rupiahValue(id) {
  var el = document.getElementById(id);
  if (!el) return 0;
  var v = el.value.replace(/\D/g, '');
  return parseInt(v, 10) || 0;
}

function rupiahValueNullable(id) {
  var el = document.getElementById(id);
  if (!el) return null;
  var v = el.value.replace(/\D/g, '');
  if (!v) return null;
  return parseInt(v, 10);
}

function setupRupiahInputs() {
  document.querySelectorAll('[data-rupiah]').forEach(function (el) {
    if (el.dataset.rupiahBound) return;
    el.dataset.rupiahBound = '1';
    el.setAttribute('inputmode', 'numeric');
    el.setAttribute('autocomplete', 'off');
    el.addEventListener('focus', function () {
      var v = this.value.replace(/\D/g, '');
      this.value = v === '' ? '' : parseInt(v, 10).toString();
    });
    el.addEventListener('blur', function () {
      var v = this.value.replace(/\D/g, '');
      this.value = v ? parseInt(v, 10).toLocaleString('id-ID') : '';
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === 'Tab') this.blur();
    });
  });
}

async function saveWorkbookXLSX(wb, filename) {
  if (typeof db !== 'undefined' && db.isTauri && db.isTauri()) {
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const saved = await db.saveBinaryFile(filename, 'Excel Workbook', ['xlsx'], new Uint8Array(out));
    if (saved && typeof showToast === 'function') {
      showToast('File Excel tersimpan di: ' + saved, 'success');
    }
    return saved;
  }
  XLSX.writeFile(wb, filename);
  return filename;
}

// ── Auto-Backup Scheduler (Tauri Desktop) ──
let _autoBackupTimer = null;
let _autoBackupRunning = false;

async function checkAndRunAutoBackup(trigger) {
  if (_autoBackupRunning) return false;
  if (typeof db === 'undefined' || !db.isTauri || !db.isTauri()) return false;

  try {
    const s = await db.getSettings();
    if (s.auto_backup_enabled !== '1' || !s.auto_backup_dir) return false;

    const interval = s.auto_backup_interval || 'daily';
    const lastAt = s.auto_backup_last_at || '';
    const now = new Date();
    let shouldRun = false;

    if (trigger === 'shift_close') {
      shouldRun = interval === 'on_shift_close';
    } else if (interval === 'daily') {
      const todayStr = toLocalDateString(now);
      const lastDate = lastAt ? lastAt.slice(0, 10) : '';
      const targetTime = s.auto_backup_time || '21:00';
      const nowTime = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      if (lastDate !== todayStr && nowTime >= targetTime) {
        shouldRun = true;
      }
    } else if (interval === 'every_6h') {
      if (!lastAt) {
        shouldRun = true;
      } else {
        const diffMs = now.getTime() - new Date(lastAt).getTime();
        if (isNaN(diffMs) || diffMs >= 6 * 60 * 60 * 1000) {
          shouldRun = true;
        }
      }
    }

    if (!shouldRun) return false;

    _autoBackupRunning = true;
    const saved = await db.runAutoBackup(s.auto_backup_dir, parseInt(s.auto_backup_keep, 10) || 14);
    if (typeof showToast === 'function') {
      showToast('Auto-backup database berhasil tersimpan', 'success');
    }
    const lastEl = document.getElementById('autoBackupLastAt');
    if (lastEl) lastEl.textContent = new Date().toLocaleString('id-ID');
    return saved;
  } catch (err) {
    console.warn('Auto-backup gagal:', err);
    return false;
  } finally {
    _autoBackupRunning = false;
  }
}

function startAutoBackupScheduler() {
  if (typeof db === 'undefined' || !db.isTauri || !db.isTauri()) return;
  if (_autoBackupTimer) return;
  setTimeout(() => checkAndRunAutoBackup('timer'), 10000);
  _autoBackupTimer = setInterval(() => checkAndRunAutoBackup('timer'), 5 * 60 * 1000);
}
