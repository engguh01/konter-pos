// KONTER POS - Thermal Receipt Printer

function generateReceiptHTML(transaction, items, isCopy) {
  const date = new Date(transaction.created_at).toLocaleString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const maxNameLen = STORE_INFO.paperSize === '80' ? 40 : 25;
  const itemsHtml = items.map(item => {
    const rawName = item.product_name || '';
    const name = rawName.length > maxNameLen ? rawName.substring(0, maxNameLen) + '...' : rawName;
    const noteLine = item.note
      ? `<div style="font-size:11px;color:#444;padding-left:4px;">HP: ${escapeHtml(item.note)}</div>`
      : '';
    return `
      <div class="receipt-item">
        <span>${escapeHtml(name)} x${item.quantity}</span>
        <span>${formatRupiah(item.subtotal)}</span>
      </div>
      ${noteLine}
      <div style="text-align:right;font-size:12px;color:#666;">@ ${formatRupiah(item.price)}</div>
    `;
  }).join('');

  const paymentText = transaction.payment_method === 'tunai' ? 'TUNAI' : 'QRIS';
  const copyLabel = isCopy ? '<p style="font-size:11px;font-weight:700;letter-spacing:3px;">*** COPY ***</p>' : '';
  const phoneLine = STORE_INFO.phone ? `<p>${escapeHtml(STORE_INFO.phone)}</p>` : '';
  const footer1 = STORE_INFO.footer1 ? `<p style="font-weight:600;font-size:14px;">${escapeHtml(STORE_INFO.footer1)}</p>` : '';
  const footer2 = STORE_INFO.footer2 ? `<p style="font-size:12px;">${escapeHtml(STORE_INFO.footer2)}</p>` : '';

  return `
    <div id="receiptArea" class="receipt-content">
      <div class="receipt-header">
        ${copyLabel}
        <h3>${escapeHtml(STORE_INFO.name)}</h3>
        ${STORE_INFO.address ? `<p>${escapeHtml(STORE_INFO.address)}</p>` : ''}
        ${phoneLine}
        <div class="receipt-divider"></div>
        <p style="font-size:12px;">${date}</p>
        <p style="font-size:12px;">#${String(transaction.id).padStart(6, '0')}</p>
        <div class="receipt-divider"></div>
      </div>

      <div>
        ${itemsHtml}
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-item">
        <span>Subtotal</span>
        <span>${formatRupiah(transaction.total_amount + transaction.discount)}</span>
      </div>
      <div class="receipt-item">
        <span>Diskon</span>
        <span>${formatRupiah(transaction.discount)}</span>
      </div>
      <div class="receipt-item" style="font-weight:800;font-size:16px;">
        <span>TOTAL</span>
        <span>${formatRupiah(transaction.total_amount)}</span>
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-item">
        <span>Bayar (${paymentText})</span>
        <span>${formatRupiah(transaction.paid_amount)}</span>
      </div>
      <div class="receipt-item">
        <span>Kembali</span>
        <span>${formatRupiah(transaction.change_amount)}</span>
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-footer">
        ${footer1}
        ${footer2}
      </div>
    </div>
  `;
}

function getPrintWidthMM() {
  return STORE_INFO.paperSize === '80' ? '72mm' : '48mm';
}

function setPageHeight(doc) {
  const px = doc.body.scrollHeight || 50;
  const mm = Math.ceil(px / 3.779527559) + 3;
  const style = doc.createElement('style');
  style.textContent = '@page { size: ' + getPrintWidthMM() + ' ' + mm + 'mm; margin: 0; }';
  doc.head.appendChild(style);
}

let _isPrintingReceipt = false;

function buildEscposBytesJS(payload, isCopy) {
  const lw = String(payload.paper_size || '58').trim() === '80' ? 48 : 32;
  const bytes = [];
  const push = arr => { for (let i = 0; i < arr.length; i++) bytes.push(arr[i]); };
  const clean = s => String(s || '').replace(/[^\x20-\x7E]/g, ' ');
  const pushText = s => {
    const t = clean(s);
    for (let i = 0; i < t.length; i++) bytes.push(t.charCodeAt(i));
  };
  const fmtRp = v => {
    const n = Number(v || 0);
    return (n < 0 ? '-Rp' : 'Rp') + Math.abs(n).toLocaleString('id-ID');
  };
  const lr = (left, right) => {
    const l = clean(left);
    const r = clean(right);
    if (l.length + r.length + 1 <= lw) {
      return l + ' '.repeat(lw - l.length - r.length) + r + '\n';
    }
    return l.slice(0, Math.max(0, lw - r.length - 1)) + ' ' + r + '\n';
  };
  const divider = '-'.repeat(lw) + '\n';

  push([0x1B, 0x40]); // Init
  push([0x1B, 0x61, 0x01]); // Center
  if (isCopy) {
    push([0x1B, 0x45, 0x01]);
    pushText('*** COPY ***\n');
    push([0x1B, 0x45, 0x00]);
  }
  push([0x1B, 0x21, 0x18]);
  pushText((payload.store_name || 'KONTER POS') + '\n');
  push([0x1B, 0x21, 0x00]);
  if (payload.store_address) pushText(payload.store_address + '\n');
  if (payload.store_phone) pushText(payload.store_phone + '\n');
  pushText(divider);
  pushText(payload.date_str + '\n');
  pushText('#' + String(payload.transaction_id).padStart(6, '0') + '\n');
  pushText(divider);

  push([0x1B, 0x61, 0x00]); // Left
  (payload.items || []).forEach(it => {
    pushText((it.product_name || '') + '\n');
    if (it.note) pushText('  HP: ' + it.note + '\n');
    pushText(lr('  ' + it.quantity + ' x ' + fmtRp(it.price), fmtRp(it.subtotal)));
  });

  pushText(divider);
  pushText(lr('Subtotal', fmtRp(payload.subtotal)));
  if (payload.discount > 0) pushText(lr('Diskon', fmtRp(payload.discount)));
  push([0x1B, 0x45, 0x01]);
  pushText(lr('TOTAL', fmtRp(payload.total_amount)));
  push([0x1B, 0x45, 0x00]);
  pushText(divider);
  pushText(lr('Bayar (' + String(payload.payment_method || 'tunai').toUpperCase() + ')', fmtRp(payload.paid_amount)));
  pushText(lr('Kembali', fmtRp(payload.change_amount)));
  pushText(divider);

  push([0x1B, 0x61, 0x01]); // Center footer
  if (payload.footer_1) {
    push([0x1B, 0x45, 0x01]);
    pushText(payload.footer_1 + '\n');
    push([0x1B, 0x45, 0x00]);
  }
  if (payload.footer_2) pushText(payload.footer_2 + '\n');
  push([0x1B, 0x64, 0x04]); // Feed 4 lines
  push([0x1D, 0x56, 0x42, 0x00]); // Partial cut

  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function sendToRawBT(base64Escpos) {
  window.location.href = 'rawbt:base64,' + base64Escpos;
}

async function printReceipt(transaction, items) {
  if (_isPrintingReceipt) {
    if (typeof showToast === 'function') {
      showToast('Sedang mencetak struk sebelumnya, mohon tunggu...', 'warning');
    }
    return;
  }
  _isPrintingReceipt = true;

  const isDesktop = typeof db !== 'undefined' && db.isTauri && db.isTauri();
  const isLan = typeof db !== 'undefined' && db.isLan && db.isLan();
  const mobileMode = localStorage.getItem('konter_mobile_print_mode') || 'pc_lan';

  const buildEscposPayload = () => {
    const dateStr = new Date(transaction.created_at).toLocaleString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    return {
      store_name: STORE_INFO.name || 'KONTER POS',
      store_address: STORE_INFO.address || '',
      store_phone: STORE_INFO.phone || '',
      footer_1: STORE_INFO.footer1 || '',
      footer_2: STORE_INFO.footer2 || '',
      transaction_id: Number(transaction.id) || 0,
      date_str: dateStr,
      payment_method: transaction.payment_method || 'tunai',
      subtotal: Number(transaction.total_amount || 0) + Number(transaction.discount || 0),
      discount: Number(transaction.discount || 0),
      total_amount: Number(transaction.total_amount || 0),
      paid_amount: Number(transaction.paid_amount || 0),
      change_amount: Number(transaction.change_amount || 0),
      items: (items || []).map(it => ({
        product_name: it.product_name || '',
        price: Number(it.price || 0),
        quantity: Number(it.quantity || 1),
        subtotal: Number(it.subtotal || 0),
        note: it.note || ''
      })),
      print_copy: false,
      is_copy: false,
      open_drawer: !!STORE_INFO.openDrawer,
      paper_size: STORE_INFO.paperSize || '58'
    };
  };

  // Mode 1: Bluetooth HP via RawBT Android (ketika dibuka di browser HP/mobile)
  if (!isDesktop && mobileMode === 'rawbt') {
    try {
      const basePayload = buildEscposPayload();
      sendToRawBT(buildEscposBytesJS(basePayload, false));
      if (STORE_INFO.printCopy) {
        if (typeof showToast === 'function') {
          showToast('Struk Original dikirim ke RawBT. Copy dalam 3 detik...', 'info');
        }
        await new Promise(resolve => setTimeout(resolve, 3000));
        sendToRawBT(buildEscposBytesJS(basePayload, true));
        if (typeof showToast === 'function') {
          showToast('Struk Copy dikirim ke RawBT Bluetooth', 'success');
        }
      } else if (typeof showToast === 'function') {
        showToast('Struk dikirim ke RawBT Bluetooth', 'success');
      }
      return;
    } catch (err) {
      console.error('RawBT print error:', err);
      if (typeof showToast === 'function') showToast('Gagal kirim ke RawBT: ' + err, 'error');
      return;
    } finally {
      _isPrintingReceipt = false;
    }
  }

  // Mode 2: Direct Print ESC/POS (Desktop PC Tauri ATAU dari HP -> Printer PC via LAN)
  const usePcEscpos = (isDesktop && STORE_INFO.printerMode === 'escpos' && STORE_INFO.printerName)
    || (isLan && mobileMode === 'pc_lan' && STORE_INFO.printerName);

  if (usePcEscpos) {
    try {
      const basePayload = buildEscposPayload();
      await db.printEscposReceipt(STORE_INFO.printerName, basePayload);

      if (STORE_INFO.printCopy) {
        if (typeof showToast === 'function') {
          showToast('Struk Original dicetak. Mencetak Copy dalam 3 detik...', 'info');
        }
        await new Promise(resolve => setTimeout(resolve, 3000));
        await db.printEscposReceipt(STORE_INFO.printerName, Object.assign({}, basePayload, {
          is_copy: true,
          open_drawer: false
        }));
        if (typeof showToast === 'function') {
          showToast('Struk Copy dicetak ke ' + STORE_INFO.printerName, 'success');
        }
      } else if (typeof showToast === 'function') {
        showToast('Struk dicetak ke ' + STORE_INFO.printerName, 'success');
      }
      return;
    } catch (err) {
      console.error('ESC/POS print error:', err);
      if (typeof showToast === 'function') {
        showToast('Gagal direct print ESC/POS: ' + err, 'error');
      }
      return;
    } finally {
      _isPrintingReceipt = false;
    }
  }

  const widthMM = getPrintWidthMM();
  function buildDoc(doc, isCopy) {
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Struk ${escapeHtml(STORE_INFO.name)}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Courier New', monospace; font-size: 14px; width: ${widthMM}; }
          .receipt-content { padding: 4mm; }
          .receipt-content .receipt-header { text-align: center; margin-bottom: 8px; }
          .receipt-content .receipt-header h3 { font-size: 18px; font-weight: 800; margin: 0; letter-spacing: 2px; }
          .receipt-content .receipt-header p { margin: 2px 0; font-size: 12px; }
          .receipt-content .receipt-divider { border-top: 1px dashed #000; margin: 6px 0; }
          .receipt-content .receipt-item { display: flex; justify-content: space-between; font-size: 13px; }
          .receipt-content .receipt-footer { text-align: center; margin-top: 8px; font-size: 13px; }
        </style>
      </head>
      <body>
        ${generateReceiptHTML(transaction, items, isCopy)}
      </body>
      </html>
    `);
    doc.close();
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.top = '-10000px';
  iframe.style.left = '-10000px';
  iframe.style.width = widthMM;
  iframe.style.height = '0';
  iframe.style.border = 'none';
  document.body.appendChild(iframe);

  try {
    const win = iframe.contentWindow;
    buildDoc(win.document, false);
    setPageHeight(win.document);
    win.focus();
    win.print();

    if (STORE_INFO.printCopy) {
      if (typeof showToast === 'function') {
        showToast('Mencetak Struk Copy dalam 3 detik...', 'info');
      }
      setTimeout(() => {
        try {
          buildDoc(win.document, true);
          setPageHeight(win.document);
          win.focus();
          win.print();
        } catch (e) {
          console.error('Print copy error:', e);
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            _isPrintingReceipt = false;
          }, 2000);
        }
      }, 3000);
    } else {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        _isPrintingReceipt = false;
      }, 2000);
    }
  } catch (err) {
    console.error('Print dialog error:', err);
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    _isPrintingReceipt = false;
  }
}

async function downloadReceipt(transaction, items) {
  const date = new Date(transaction.created_at).toLocaleDateString('id-ID').replace(/\//g, '-');
  const id = String(transaction.id).padStart(6, '0');
  const storeSlug = STORE_INFO.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'konter-pos';
  const filename = 'struk-' + storeSlug + '-' + id + '-' + date + '.png';

  const widthMM = getPrintWidthMM();
  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position:fixed;left:-9999px;top:0;';

  const style = document.createElement('style');
  style.textContent = '*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Courier New",monospace;font-size:14px;width:' + widthMM + ';background:#fff}.receipt-content{padding:4mm}.receipt-content .receipt-header{text-align:center;margin-bottom:8px}.receipt-content .receipt-header h3{font-size:18px;font-weight:800;margin:0;letter-spacing:2px}.receipt-content .receipt-header p{margin:2px 0;font-size:12px}.receipt-content .receipt-divider{border-top:1px dashed #000;margin:6px 0}.receipt-content .receipt-item{display:flex;justify-content:space-between;font-size:13px}.receipt-content .receipt-footer{text-align:center;margin-top:8px;font-size:13px}';

  const body = document.createElement('div');
  body.style.cssText = 'width:' + widthMM + ';background:#fff;';
  body.innerHTML = generateReceiptHTML(transaction, items, false);

  wrapper.appendChild(style);
  wrapper.appendChild(body);
  document.body.appendChild(wrapper);

  try {
    const blob = await modernScreenshot.domToBlob(body, {
      scale: 2,
      backgroundColor: '#ffffff'
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const saved = await db.saveBinaryFile(filename, 'Gambar PNG', ['png'], bytes);
    if (saved && db.isTauri && db.isTauri() && typeof showToast === 'function') {
      showToast('Struk tersimpan di: ' + saved, 'success');
    }
  } finally {
    document.body.removeChild(wrapper);
  }
}

async function downloadReceiptById(id) {
  try {
    await db.init();
    const trans = await db.getTransaction(id);
    const items = await db.getTransactionItems(id);
    await downloadReceipt(trans, items);
  } catch (err) {
    console.error('Download receipt error:', err);
    if (typeof showToast === 'function') showToast('Gagal download struk', 'error');
  }
}

async function printReceiptFromDetail(id) {
  try {
    await db.init();
    const trans = await db.getTransaction(id);
    const items = await db.getTransactionItems(id);
    printReceipt(trans, items);
  } catch (err) {
    console.error('Print receipt error:', err);
    if (typeof showToast === 'function') showToast('Gagal mencetak struk', 'error');
  }
}

// === CETAK STRUK REKAP TUTUP SHIFT (58mm / 80mm — PC ESC/POS, LAN, RawBT, Dialog) ===
function buildShiftEscposBytesJS(p) {
  const lw = String(p.paper_size || '58').trim() === '80' ? 48 : 32;
  const bytes = [];
  const push = arr => { for (let i = 0; i < arr.length; i++) bytes.push(arr[i]); };
  const clean = s => String(s || '').replace(/[^\x20-\x7E]/g, ' ');
  const pushText = s => { const t = clean(s); for (let i = 0; i < t.length; i++) bytes.push(t.charCodeAt(i)); };
  const fmtRp = v => { const n = Number(v || 0); return (n < 0 ? '-Rp' : 'Rp') + Math.abs(n).toLocaleString('id-ID'); };
  const lr = (left, right) => {
    const l = clean(left), r = clean(right);
    if (l.length + r.length + 1 <= lw) return l + ' '.repeat(lw - l.length - r.length) + r + '\n';
    return l.slice(0, Math.max(0, lw - r.length - 1)) + ' ' + r + '\n';
  };
  const divider = '-'.repeat(lw) + '\n';

  push([0x1B, 0x40]);
  push([0x1B, 0x61, 0x01]);
  push([0x1B, 0x45, 0x01]);
  pushText('REKAP TUTUP SHIFT\n');
  push([0x1B, 0x45, 0x00]);
  push([0x1B, 0x21, 0x18]);
  pushText((p.store_name || 'KONTER POS') + '\n');
  push([0x1B, 0x21, 0x00]);
  pushText('Shift #' + p.shift_id + '\n');
  pushText(divider);

  push([0x1B, 0x61, 0x00]);
  pushText(lr('Buka', p.opened_at));
  pushText(lr('Tutup', p.closed_at));
  pushText(lr('Kasir', (p.opened_by || '-') + ' / ' + (p.closed_by || '-')));
  pushText(divider);
  pushText(lr('Transaksi', p.tx_count + ' trx'));
  push([0x1B, 0x45, 0x01]);
  pushText(lr('Total Omset', fmtRp(p.total_sales)));
  push([0x1B, 0x45, 0x00]);
  pushText(lr('  Tunai', fmtRp(p.total_tunai)));
  pushText(lr('  QRIS', fmtRp(p.total_qris)));
  if (p.total_discount > 0) pushText(lr('  Diskon', fmtRp(p.total_discount)));
  pushText(divider);
  pushText(lr('Uang Awal', fmtRp(p.opening_cash)));
  pushText(lr('Kas Keluar', fmtRp(-p.expense_total)));
  (p.expenses || []).forEach(ex => {
    pushText(lr(' - ' + ex.description, fmtRp(ex.amount)));
  });
  pushText(lr('Diharapkan', fmtRp(p.expected_cash)));
  pushText(lr('Uang Akhir', fmtRp(p.closing_cash)));
  const diffStr = p.difference === 0 ? 'PAS' : p.difference > 0 ? '+' + fmtRp(p.difference) + ' (LEBIH)' : fmtRp(p.difference) + ' (KURANG)';
  push([0x1B, 0x45, 0x01]);
  pushText(lr('Selisih', diffStr));
  push([0x1B, 0x45, 0x00]);
  if (p.notes) {
    pushText(divider);
    pushText('Catatan: ' + p.notes + '\n');
  }
  pushText(divider);
  push([0x1B, 0x64, 0x04]);
  push([0x1D, 0x56, 0x42, 0x00]);

  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function printShiftReceipt(info) {
  const payload = {
    store_name: STORE_INFO.name || 'KONTER POS',
    shift_id: Number(info.shiftId) || 0,
    opened_by: info.openedBy || 'kasir',
    closed_by: info.closedBy || 'kasir',
    opened_at: info.openedAt ? new Date(info.openedAt).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-',
    closed_at: info.closedAt ? new Date(info.closedAt).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-',
    tx_count: Number(info.txCount) || 0,
    total_sales: Number(info.totalSales) || 0,
    total_tunai: Number(info.totalTunai) || 0,
    total_qris: Number(info.totalQris) || 0,
    total_discount: Number(info.totalDiscount) || 0,
    opening_cash: Number(info.openingCash) || 0,
    expense_total: Number(info.expenseTotal) || 0,
    expected_cash: Number(info.expectedCash) || 0,
    closing_cash: Number(info.closingCash) || 0,
    difference: Number(info.difference) || 0,
    notes: info.notes || '',
    expenses: (info.expenses || []).map(e => ({ description: e.description || '', amount: Number(e.amount) || 0 })),
    paper_size: STORE_INFO.paperSize || '58'
  };

  const isDesktop = typeof db !== 'undefined' && db.isTauri && db.isTauri();
  const isLan = typeof db !== 'undefined' && db.isLan && db.isLan();
  const mobileMode = localStorage.getItem('konter_mobile_print_mode') || 'pc_lan';

  if (!isDesktop && mobileMode === 'rawbt') {
    sendToRawBT(buildShiftEscposBytesJS(payload));
    if (typeof showToast === 'function') showToast('Struk Rekap Shift dikirim ke RawBT Bluetooth', 'success');
    return;
  }

  const usePcEscpos = (isDesktop && STORE_INFO.printerMode === 'escpos' && STORE_INFO.printerName)
    || (isLan && mobileMode === 'pc_lan' && STORE_INFO.printerName);

  if (usePcEscpos) {
    try {
      await db.printEscposShift(STORE_INFO.printerName, payload);
      if (typeof showToast === 'function') showToast('Struk Rekap Shift dicetak ke ' + STORE_INFO.printerName, 'success');
      return;
    } catch (err) {
      if (typeof showToast === 'function') showToast('Gagal cetak struk shift: ' + err, 'error');
      return;
    }
  }

  // Fallback browser print dialog
  const widthMM = getPrintWidthMM();
  const diffLabel = payload.difference === 0 ? 'Rp0 (PAS)' : payload.difference > 0 ? '+' + formatRupiah(payload.difference) + ' (LEBIH)' : formatRupiah(payload.difference) + ' (KURANG)';
  const expLines = (payload.expenses || []).map(e => `<div class="receipt-item" style="font-size:11px;color:#444;"><span>- ${escapeHtml(e.description)}</span><span>${formatRupiah(e.amount)}</span></div>`).join('');
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:-10000px;left:-10000px;width:' + widthMM + ';height:0;border:none;';
  document.body.appendChild(iframe);
  try {
    const win = iframe.contentWindow;
    win.document.open();
    win.document.write(`<!DOCTYPE html><html><head><title>Rekap Shift #${payload.shift_id}</title>
      <style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Courier New',monospace;font-size:13px;width:${widthMM}}.receipt-content{padding:4mm}.receipt-header{text-align:center;margin-bottom:6px}.receipt-header h3{font-size:16px;font-weight:800}.receipt-divider{border-top:1px dashed #000;margin:6px 0}.receipt-item{display:flex;justify-content:space-between;font-size:12px;margin:2px 0}</style>
      </head><body><div class="receipt-content">
        <div class="receipt-header">
          <p style="font-weight:700;letter-spacing:1px;">REKAP TUTUP SHIFT</p>
          <h3>${escapeHtml(payload.store_name)}</h3>
          <p>Shift #${payload.shift_id}</p>
        </div>
        <div class="receipt-divider"></div>
        <div class="receipt-item"><span>Buka</span><span>${escapeHtml(payload.opened_at)}</span></div>
        <div class="receipt-item"><span>Tutup</span><span>${escapeHtml(payload.closed_at)}</span></div>
        <div class="receipt-item"><span>Kasir</span><span>${escapeHtml(payload.opened_by)} / ${escapeHtml(payload.closed_by)}</span></div>
        <div class="receipt-divider"></div>
        <div class="receipt-item"><span>Transaksi</span><span>${payload.tx_count} trx</span></div>
        <div class="receipt-item" style="font-weight:800;"><span>Total Omset</span><span>${formatRupiah(payload.total_sales)}</span></div>
        <div class="receipt-item"><span>Tunai</span><span>${formatRupiah(payload.total_tunai)}</span></div>
        <div class="receipt-item"><span>QRIS</span><span>${formatRupiah(payload.total_qris)}</span></div>
        <div class="receipt-divider"></div>
        <div class="receipt-item"><span>Uang Awal</span><span>${formatRupiah(payload.opening_cash)}</span></div>
        <div class="receipt-item"><span>Kas Keluar</span><span>-${formatRupiah(payload.expense_total)}</span></div>
        ${expLines}
        <div class="receipt-item"><span>Diharapkan</span><span>${formatRupiah(payload.expected_cash)}</span></div>
        <div class="receipt-item"><span>Uang Akhir</span><span>${formatRupiah(payload.closing_cash)}</span></div>
        <div class="receipt-item" style="font-weight:800;"><span>Selisih</span><span>${diffLabel}</span></div>
        ${payload.notes ? `<div class="receipt-divider"></div><p style="font-size:11px;">Catatan: ${escapeHtml(payload.notes)}</p>` : ''}
      </div></body></html>`);
    win.document.close();
    setPageHeight(win.document);
    win.focus();
    win.print();
  } finally {
    setTimeout(() => { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); }, 2000);
  }
}
