// NAGA ACC - PWA Install Prompt
(function() {
  var deferredPrompt = null;
  var dismissed = sessionStorage.getItem('naga_pwa_dismissed');
  if (dismissed) return;

  window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    deferredPrompt = e;
    showBanner();
  });

  window.addEventListener('appinstalled', function() {
    deferredPrompt = null;
    hideBanner();
    sessionStorage.removeItem('naga_pwa_dismissed');
  });

  if (window.matchMedia('(display-mode: standalone)').matches) return;

  function showBanner() {
    if (document.getElementById('pwaBanner')) return;
    var banner = document.createElement('div');
    banner.id = 'pwaBanner';
    banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9999;background:#181e4c;color:#fff;padding:12px 16px;display:flex;align-items:center;gap:12px;box-shadow:0 -4px 16px rgba(0,0,0,.3);animation:slideUp 0.3s ease;font-size:.88rem;';
    banner.innerHTML =
      '<div style="flex:1;min-width:0;">' +
        '<div style="font-weight:600;margin-bottom:2px;">Install aplikasi NAGA ACC?</div>' +
        '<div style="font-size:.78rem;opacity:.7;">Akses cepat dari homescreen</div>' +
      '</div>' +
      '<button id="pwaInstallBtn" style="padding:6px 14px;background:#f5ce0f;color:#181e4c;border:none;border-radius:6px;font-weight:700;font-size:.85rem;cursor:pointer;white-space:nowrap;">Install</button>' +
      '<button id="pwaDismissBtn" style="background:none;border:none;color:rgba(255,255,255,.5);font-size:1.2rem;cursor:pointer;padding:4px 6px;line-height:1;">&times;</button>';
    document.body.appendChild(banner);

    document.getElementById('pwaInstallBtn').addEventListener('click', function() {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function(result) {
          deferredPrompt = null;
          if (result.outcome === 'accepted') {
            sessionStorage.removeItem('naga_pwa_dismissed');
          }
          hideBanner();
        });
      }
    });

    document.getElementById('pwaDismissBtn').addEventListener('click', function() {
      sessionStorage.setItem('naga_pwa_dismissed', '1');
      hideBanner();
    });
  }

  function hideBanner() {
    var el = document.getElementById('pwaBanner');
    if (el) {
      el.style.animation = 'slideDown 0.2s ease forwards';
      setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
    }
  }
})();
