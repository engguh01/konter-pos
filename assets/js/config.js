// NAGA ACC POS — Konfigurasi (full offline — IndexedDB)

const APP_VERSION = 'v1.1.3';

// Info toko (public, aman di-hardcode)
const STORE_INFO = {
  name: 'NAGA ACC',
  address: 'Jl. Ampera 124, Sidareja, Cilacap',
  phone: ''
};

// Format rupiah
function formatRupiah(val) {
  return 'Rp' + Number(val).toLocaleString('id-ID');
}

function rupiahValue(id) {
  var el = document.getElementById(id);
  if (!el) return 0;
  var v = el.value.replace(/\D/g, '');
  return parseInt(v) || 0;
}

function setupRupiahInputs() {
  document.querySelectorAll('[data-rupiah]').forEach(function(el) {
    el.setAttribute('inputmode', 'numeric');
    el.setAttribute('autocomplete', 'off');
    el.addEventListener('focus', function() {
      var v = this.value.replace(/\D/g, '');
      this.value = v === '0' || v === '' ? '' : parseInt(v).toString();
    });
    el.addEventListener('blur', function() {
      var v = this.value.replace(/\D/g, '');
      this.value = v ? parseInt(v).toLocaleString('id-ID') : '';
    });
    el.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' || e.key === 'Tab') this.blur();
    });
  });
}
