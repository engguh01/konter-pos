// KONTER POS — Custom Modern Dropdown (menggantikan native browser <select> popup)
'use strict';

(function () {
  let activeMenu = null;
  let activeTrigger = null;

  function closeActiveMenu() {
    if (activeMenu) {
      activeMenu.remove();
      activeMenu = null;
    }
    if (activeTrigger) {
      activeTrigger.classList.remove('is-open');
      activeTrigger.setAttribute('aria-expanded', 'false');
      activeTrigger = null;
    }
  }

  function enhanceSelect(sel) {
    if (!sel || sel.dataset.cselectBound === '1') return;
    sel.dataset.cselectBound = '1';

    const wrap = document.createElement('div');
    wrap.className = 'cselect-wrap';
    if (sel.classList.contains('form-select-sm')) wrap.classList.add('cselect-sm');
    if (sel.parentElement && sel.parentElement.classList.contains('input-group')) {
      wrap.classList.add('cselect-in-group');
      if (sel.style.maxWidth) wrap.style.maxWidth = sel.style.maxWidth;
    }
    if (sel.id === 'setMobilePrintMode') wrap.classList.add('cselect-h44');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const labelSpan = document.createElement('span');
    labelSpan.className = 'cselect-label';
    const chevron = document.createElement('i');
    chevron.className = 'bi bi-chevron-down cselect-arrow';

    trigger.appendChild(labelSpan);
    trigger.appendChild(chevron);

    // Insert wrapper right before select and hide native select cleanly
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(trigger);
    sel.classList.add('cselect-native-hidden');
    wrap.appendChild(sel);

    function syncLabel() {
      const opt = sel.options[sel.selectedIndex];
      labelSpan.textContent = opt ? opt.textContent : '';
      trigger.disabled = !!sel.disabled;
      wrap.classList.toggle('is-disabled', !!sel.disabled);
    }

    // Intercept programmatic .value = '...' assignments
    const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (valueDesc && valueDesc.get && valueDesc.set) {
      Object.defineProperty(sel, 'value', {
        get() { return valueDesc.get.call(this); },
        set(v) {
          valueDesc.set.call(this, v);
          syncLabel();
        }
      });
    }

    // Watch dynamic option list changes & disabled attribute changes
    const observer = new MutationObserver(() => syncLabel());
    observer.observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });

    sel.addEventListener('change', syncLabel);
    syncLabel();

    function openMenu() {
      if (sel.disabled) return;
      if (activeTrigger === trigger) {
        closeActiveMenu();
        return;
      }
      closeActiveMenu();

      const menu = document.createElement('div');
      menu.className = 'cselect-menu';
      menu.setAttribute('role', 'listbox');

      const opts = Array.from(sel.options);
      opts.forEach((opt, idx) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'cselect-option';
        if (idx === sel.selectedIndex) item.classList.add('is-selected');
        if (opt.disabled) item.disabled = true;

        const txt = document.createElement('span');
        txt.textContent = opt.textContent;
        item.appendChild(txt);

        if (idx === sel.selectedIndex) {
          const chk = document.createElement('i');
          chk.className = 'bi bi-check2 cselect-check';
          item.appendChild(chk);
        }

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const changed = sel.selectedIndex !== idx;
          sel.selectedIndex = idx;
          syncLabel();
          closeActiveMenu();
          if (changed) {
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
          trigger.focus();
        });
        menu.appendChild(item);
      });

      document.body.appendChild(menu);

      // Position menu relative to trigger (auto-flip if near bottom)
      const rect = trigger.getBoundingClientRect();
      const menuHeight = Math.min(menu.scrollHeight || 240, 260);
      const spaceBelow = window.innerHeight - rect.bottom - 10;
      const openUp = spaceBelow < menuHeight && rect.top > spaceBelow;

      menu.style.minWidth = Math.max(rect.width, 130) + 'px';
      menu.style.maxWidth = Math.min(window.innerWidth - 20, Math.max(rect.width + 60, 280)) + 'px';
      let left = rect.left;
      if (left + menu.offsetWidth > window.innerWidth - 10) {
        left = Math.max(10, window.innerWidth - menu.offsetWidth - 10);
      }
      menu.style.left = left + 'px';
      if (openUp) {
        menu.style.bottom = (window.innerHeight - rect.top + 4) + 'px';
        menu.style.top = 'auto';
        menu.classList.add('open-up');
      } else {
        menu.style.top = (rect.bottom + 4) + 'px';
        menu.style.bottom = 'auto';
      }

      requestAnimationFrame(() => menu.classList.add('show'));
      trigger.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      activeMenu = menu;
      activeTrigger = trigger;

      // Scroll selected option into view
      const selEl = menu.querySelector('.is-selected');
      if (selEl) selEl.scrollIntoView({ block: 'nearest' });
    }

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu();
    });
  }

  function initAllSelects() {
    document.querySelectorAll('select.form-select').forEach(enhanceSelect);
  }

  document.addEventListener('click', (e) => {
    if (activeMenu && !activeMenu.contains(e.target) && activeTrigger && !activeTrigger.contains(e.target)) {
      closeActiveMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeMenu) {
      closeActiveMenu();
    }
  });
  window.addEventListener('resize', closeActiveMenu);
  window.addEventListener('scroll', (e) => {
    if (activeMenu && e.target !== activeMenu) closeActiveMenu();
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllSelects);
  } else {
    initAllSelects();
  }

  window.refreshCustomSelects = initAllSelects;
})();
