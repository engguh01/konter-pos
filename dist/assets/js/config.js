// KONTER POS — Konfigurasi & Helper

const APP_VERSION = 'v2.0.2';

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
  openDrawer: false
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
        openDrawer: s.open_drawer === '1'
      };
      applyStoreBranding();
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
  var d = date ? new Date(date) : new Date();
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function toLocalISOString(date) {
  var d = date ? new Date(date) : new Date();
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
