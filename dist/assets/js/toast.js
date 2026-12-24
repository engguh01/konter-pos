// NAGA ACC - Custom Toast & Confirm (ganti native alert/confirm)

function showToast(message, type = 'info') {
  const icons = { success: 'check-circle-fill', error: 'exclamation-triangle-fill', warning: 'exclamation-triangle-fill', info: 'info-circle-fill' };
  const icon = icons[type] || icons.info;

  const el = document.createElement('div');
  el.className = `toast-naga toast-${type}`;
  el.innerHTML = `<i class="bi bi-${icon} me-2"></i><span>${message}</span>`;
  document.body.appendChild(el);

  requestAnimationFrame(() => el.classList.add('show'));

  setTimeout(() => {
    el.classList.remove('show');
    el.addEventListener('transitionend', () => el.remove());
  }, 3000);
}

function showConfirm(message) {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'confirm-backdrop';
    backdrop.innerHTML = '<div class="confirm-dialog"><div class="modal-shift-header"><i class="bi bi-question-circle me-2"></i>Konfirmasi</div><div class="confirm-body"></div><div class="modal-shift-footer confirm-footer"><button class="btn btn-secondary confirm-cancel">Batal</button><button class="btn btn-primary confirm-ok">Ya</button></div></div>';
    backdrop.querySelector('.confirm-body').textContent = message;
    document.body.appendChild(backdrop);

    requestAnimationFrame(() => backdrop.classList.add('show'));

    const cleanup = (val) => {
      backdrop.classList.remove('show');
      backdrop.addEventListener('transitionend', () => { backdrop.remove(); resolve(val); });
    };

    backdrop.addEventListener('click', e => { if (e.target === backdrop) cleanup(false); });
    backdrop.querySelector('.confirm-cancel').onclick = () => cleanup(false);
    backdrop.querySelector('.confirm-ok').onclick = () => cleanup(true);
  });
}
