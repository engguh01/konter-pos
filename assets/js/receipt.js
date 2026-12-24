// NAGA ACC - Thermal Receipt Printer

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

  const itemsHtml = items.map(item => {
    const name = item.product_name.length > 25
      ? item.product_name.substring(0, 25) + '...'
      : item.product_name;
    return `
      <div class="receipt-item">
        <span>${name} x${item.quantity}</span>
        <span>${formatRupiah(item.subtotal)}</span>
      </div>
      <div style="text-align:right;font-size:12px;color:#666;">@ ${formatRupiah(item.price)}</div>
    `;
  }).join('');

  const paymentText = transaction.payment_method === 'tunai' ? 'TUNAI' : 'QRIS';
  const copyLabel = isCopy ? '<p style="font-size:11px;font-weight:700;letter-spacing:3px;">*** COPY ***</p>' : '';

  return `
    <div id="receiptArea" class="receipt-content">
      <div class="receipt-header">
        ${copyLabel}
        <h3>${STORE_INFO.name}</h3>
        <p>${STORE_INFO.address}</p>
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
        <p style="font-weight:600;font-size:14px;">Terima Kasih</p>
        <p style="font-size:12px;">Barang yang sudah dibeli tidak dapat dikembalikan</p>
        <p style="font-size:12px;">kecuali ada kerusakan dari pabrik</p>
      </div>
    </div>
  `;
}

function setPageHeight(doc) {
  const px = doc.body.scrollHeight || 50;
  const mm = Math.ceil(px / 3.779527559) + 3;
  const style = doc.createElement('style');
  style.textContent = '@page { size: 48mm ' + mm + 'mm; margin: 0; }';
  doc.head.appendChild(style);
}

function printReceipt(transaction, items) {
  function buildDoc(doc, isCopy) {
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Struk NAGA ACC</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Courier New', monospace; font-size: 14px; width: 48mm; }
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
  iframe.style.width = '48mm';
  iframe.style.height = '0';
  iframe.style.border = 'none';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  buildDoc(win.document, false);
  setPageHeight(win.document);
  win.focus();
  win.print();

  setTimeout(() => {
    buildDoc(win.document, true);
    setPageHeight(win.document);
    win.focus();
    win.print();

    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 2000);
  }, 1000);
}

async function downloadReceipt(transaction, items) {
  const date = new Date(transaction.created_at).toLocaleDateString('id-ID').replace(/\//g, '-');
  const id = String(transaction.id).padStart(6, '0');
  const filename = 'struk-naga-' + id + '-' + date + '.png';

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position:fixed;left:-9999px;top:0;';

  const style = document.createElement('style');
  style.textContent = '*{margin:0;padding:0;box-sizing:border-box}body{font-family:"Courier New",monospace;font-size:14px;width:48mm;background:#fff}.receipt-content{padding:4mm}.receipt-content .receipt-header{text-align:center;margin-bottom:8px}.receipt-content .receipt-header h3{font-size:18px;font-weight:800;margin:0;letter-spacing:2px}.receipt-content .receipt-header p{margin:2px 0;font-size:12px}.receipt-content .receipt-divider{border-top:1px dashed #000;margin:6px 0}.receipt-content .receipt-item{display:flex;justify-content:space-between;font-size:13px}.receipt-content .receipt-footer{text-align:center;margin-top:8px;font-size:13px}';

  const body = document.createElement('div');
  body.style.cssText = 'width:48mm;background:#fff;';
  body.innerHTML = generateReceiptHTML(transaction, items, false);

  wrapper.appendChild(style);
  wrapper.appendChild(body);
  document.body.appendChild(wrapper);

  try {
    const blob = await modernScreenshot.domToBlob(body, {
      scale: 2,
      backgroundColor: '#ffffff'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
    if (typeof showToast === 'function') showToast('Gagal cetak struk', 'error');
  }
}
