use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct ReceiptItemPayload {
    pub product_name: String,
    pub price: i64,
    pub quantity: i64,
    pub subtotal: i64,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Deserialize)]
pub struct ReceiptPayload {
    pub store_name: String,
    #[serde(default)]
    pub store_address: String,
    #[serde(default)]
    pub store_phone: String,
    #[serde(default)]
    pub footer_1: String,
    #[serde(default)]
    pub footer_2: String,
    pub transaction_id: i64,
    pub date_str: String,
    pub payment_method: String,
    pub subtotal: i64,
    pub discount: i64,
    pub total_amount: i64,
    pub paid_amount: i64,
    pub change_amount: i64,
    pub items: Vec<ReceiptItemPayload>,
    #[serde(default)]
    pub print_copy: bool,
    #[serde(default)]
    pub is_copy: bool,
    #[serde(default)]
    pub open_drawer: bool,
    #[serde(default = "default_paper_size")]
    pub paper_size: String,
}

fn default_paper_size() -> String {
    "58".to_string()
}

fn line_width_for(paper_size: &str) -> usize {
    if paper_size.trim() == "80" {
        48 // Standard 80mm thermal printer (Font A = 48 chars)
    } else {
        32 // Standard 58mm thermal printer (Font A = 32 chars)
    }
}

fn format_rp(val: i64) -> String {
    let neg = val < 0;
    let digits = val.abs().to_string();
    let mut out = String::new();
    for (i, ch) in digits.chars().rev().enumerate() {
        if i > 0 && i % 3 == 0 {
            out.push('.');
        }
        out.push(ch);
    }
    let formatted: String = out.chars().rev().collect();
    if neg {
        format!("-Rp{}", formatted)
    } else {
        format!("Rp{}", formatted)
    }
}

fn sanitize_ascii(s: &str) -> String {
    s.chars()
        .map(|c| if c.is_ascii() && !c.is_control() { c } else { ' ' })
        .collect()
}

fn format_lr(left: &str, right: &str, line_width: usize) -> String {
    let l = sanitize_ascii(left);
    let r = sanitize_ascii(right);
    if l.len() + r.len() + 1 <= line_width {
        let spaces = line_width - l.len() - r.len();
        format!("{}{}{}\n", l, " ".repeat(spaces), r)
    } else {
        let max_l = line_width.saturating_sub(r.len() + 1);
        let truncated: String = l.chars().take(max_l).collect();
        format!("{} {}\n", truncated, r)
    }
}

fn push_receipt_body(buf: &mut Vec<u8>, p: &ReceiptPayload, is_copy: bool) {
    let lw = line_width_for(&p.paper_size);

    // Initialize printer: ESC @
    buf.extend_from_slice(&[0x1B, 0x40]);

    // Center align: ESC a 1
    buf.extend_from_slice(&[0x1B, 0x61, 0x01]);

    if is_copy {
        buf.extend_from_slice(&[0x1B, 0x45, 0x01]); // Bold on
        buf.extend_from_slice(b"*** COPY ***\n");
        buf.extend_from_slice(&[0x1B, 0x45, 0x00]); // Bold off
    }

    // Double height + bold for store name: ESC ! 0x18
    buf.extend_from_slice(&[0x1B, 0x21, 0x18]);
    buf.extend_from_slice(sanitize_ascii(&p.store_name).as_bytes());
    buf.push(b'\n');
    // Reset text style: ESC ! 0x00
    buf.extend_from_slice(&[0x1B, 0x21, 0x00]);

    if !p.store_address.trim().is_empty() {
        buf.extend_from_slice(sanitize_ascii(&p.store_address).as_bytes());
        buf.push(b'\n');
    }
    if !p.store_phone.trim().is_empty() {
        buf.extend_from_slice(sanitize_ascii(&p.store_phone).as_bytes());
        buf.push(b'\n');
    }

    let divider = format!("{}\n", "-".repeat(lw));
    buf.extend_from_slice(divider.as_bytes());

    buf.extend_from_slice(sanitize_ascii(&p.date_str).as_bytes());
    buf.push(b'\n');
    buf.extend_from_slice(format!("#{:06}\n", p.transaction_id).as_bytes());
    buf.extend_from_slice(divider.as_bytes());

    // Left align: ESC a 0
    buf.extend_from_slice(&[0x1B, 0x61, 0x00]);

    for item in &p.items {
        let name = sanitize_ascii(&item.product_name);
        buf.extend_from_slice(format!("{}\n", name).as_bytes());
        if !item.note.trim().is_empty() {
            buf.extend_from_slice(format!("  HP: {}\n", sanitize_ascii(&item.note)).as_bytes());
        }
        let qty_price = format!("  {} x {}", item.quantity, format_rp(item.price));
        let sub_str = format_rp(item.subtotal);
        buf.extend_from_slice(format_lr(&qty_price, &sub_str, lw).as_bytes());
    }

    buf.extend_from_slice(divider.as_bytes());
    buf.extend_from_slice(format_lr("Subtotal", &format_rp(p.subtotal), lw).as_bytes());
    if p.discount > 0 {
        buf.extend_from_slice(format_lr("Diskon", &format_rp(p.discount), lw).as_bytes());
    }

    // Bold TOTAL
    buf.extend_from_slice(&[0x1B, 0x45, 0x01]);
    buf.extend_from_slice(format_lr("TOTAL", &format_rp(p.total_amount), lw).as_bytes());
    buf.extend_from_slice(&[0x1B, 0x45, 0x00]);

    buf.extend_from_slice(divider.as_bytes());
    let pay_label = format!("Bayar ({})", p.payment_method.to_uppercase());
    buf.extend_from_slice(format_lr(&pay_label, &format_rp(p.paid_amount), lw).as_bytes());
    buf.extend_from_slice(format_lr("Kembali", &format_rp(p.change_amount), lw).as_bytes());
    buf.extend_from_slice(divider.as_bytes());

    // Center align footer
    buf.extend_from_slice(&[0x1B, 0x61, 0x01]);
    if !p.footer_1.trim().is_empty() {
        buf.extend_from_slice(&[0x1B, 0x45, 0x01]);
        buf.extend_from_slice(sanitize_ascii(&p.footer_1).as_bytes());
        buf.push(b'\n');
        buf.extend_from_slice(&[0x1B, 0x45, 0x00]);
    }
    if !p.footer_2.trim().is_empty() {
        buf.extend_from_slice(sanitize_ascii(&p.footer_2).as_bytes());
        buf.push(b'\n');
    }

    // Feed 4 lines: ESC d 4
    buf.extend_from_slice(&[0x1B, 0x64, 0x04]);
    // Partial cut (GS V 66 0) — safely ignored by tear-bar printers
    buf.extend_from_slice(&[0x1D, 0x56, 0x42, 0x00]);
}

pub fn build_receipt_bytes(payload: &ReceiptPayload) -> Vec<u8> {
    let mut buf = Vec::with_capacity(512);
    if payload.open_drawer && !payload.is_copy {
        // Kick RJ11 cash drawer only on Original receipt: ESC p 0 25 250
        buf.extend_from_slice(&[0x1B, 0x70, 0x00, 0x19, 0xFA]);
    }
    push_receipt_body(&mut buf, payload, payload.is_copy);
    if payload.print_copy && !payload.is_copy {
        push_receipt_body(&mut buf, payload, true);
    }
    buf
}

pub fn build_test_bytes(store_name: &str, open_drawer: bool, paper_size: &str) -> Vec<u8> {
    let lw = line_width_for(paper_size);
    let label = if paper_size.trim() == "80" { "80mm (48 kolom)" } else { "58mm (32 kolom)" };
    let divider = format!("{}\n", "-".repeat(lw));
    let mut buf = Vec::with_capacity(256);
    if open_drawer {
        buf.extend_from_slice(&[0x1B, 0x70, 0x00, 0x19, 0xFA]);
    }
    buf.extend_from_slice(&[0x1B, 0x40]); // Init
    buf.extend_from_slice(&[0x1B, 0x61, 0x01]); // Center
    buf.extend_from_slice(&[0x1B, 0x21, 0x18]); // Double height + bold
    buf.extend_from_slice(sanitize_ascii(store_name).as_bytes());
    buf.push(b'\n');
    buf.extend_from_slice(&[0x1B, 0x21, 0x00]); // Normal
    buf.extend_from_slice(divider.as_bytes());
    buf.extend_from_slice(b"TES PRINTER ESC/POS BERHASIL!\n");
    buf.extend_from_slice(format!("Lebar kertas: {}\n", label).as_bytes());
    buf.extend_from_slice(b"Direct print tanpa dialog aktif\n");
    buf.extend_from_slice(divider.as_bytes());
    buf.extend_from_slice(&[0x1B, 0x64, 0x04]); // Feed 4 lines
    buf.extend_from_slice(&[0x1D, 0x56, 0x42, 0x00]); // Partial cut
    buf
}

// ============================================================
// WINDOWS RAW SPOOLER IMPLEMENTATION
// ============================================================
#[cfg(windows)]
mod platform {
    use core::ffi::c_void;
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::ptr;
    use windows_sys::Win32::Graphics::Printing::{
        ClosePrinter, EndDocPrinter, EndPagePrinter, EnumPrintersW,
        StartDocPrinterW, StartPagePrinter, WritePrinter, DOC_INFO_1W,
        PRINTER_ENUM_CONNECTIONS, PRINTER_ENUM_LOCAL, PRINTER_INFO_4W,
    };

    #[link(name = "winspool")]
    extern "system" {
        fn OpenPrinterW(
            p_printer_name: *const u16,
            ph_printer: *mut *mut c_void,
            p_default: *const c_void,
        ) -> i32;
    }

    fn to_wide(s: &str) -> Vec<u16> {
        OsStr::new(s)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    unsafe fn from_wide_ptr(ptr: *const u16) -> String {
        if ptr.is_null() {
            return String::new();
        }
        let mut len = 0;
        while *ptr.add(len) != 0 {
            len += 1;
        }
        String::from_utf16_lossy(std::slice::from_raw_parts(ptr, len))
    }

    pub fn list_printers() -> Result<Vec<String>, String> {
        unsafe {
            let flags = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
            let mut needed: u32 = 0;
            let mut returned: u32 = 0;

            // First call to get required buffer size
            EnumPrintersW(
                flags,
                ptr::null_mut(),
                4,
                ptr::null_mut(),
                0,
                &mut needed,
                &mut returned,
            );

            if needed == 0 {
                return Ok(Vec::new());
            }

            let mut buffer: Vec<u8> = vec![0u8; needed as usize];
            let ok = EnumPrintersW(
                flags,
                ptr::null_mut(),
                4,
                buffer.as_mut_ptr(),
                needed,
                &mut needed,
                &mut returned,
            );

            if ok == 0 {
                return Err("Gagal membaca daftar printer Windows.".to_string());
            }

            let infos = buffer.as_ptr() as *const PRINTER_INFO_4W;
            let mut names = Vec::with_capacity(returned as usize);
            for i in 0..(returned as usize) {
                let info = &*infos.add(i);
                let name = from_wide_ptr(info.pPrinterName);
                if !name.is_empty() {
                    names.push(name);
                }
            }
            Ok(names)
        }
    }

    pub fn send_raw_bytes(printer_name: &str, data: &[u8]) -> Result<(), String> {
        if printer_name.trim().is_empty() {
            return Err("Nama printer belum dipilih di Pengaturan.".to_string());
        }

        unsafe {
            let wide_name = to_wide(printer_name);
            let mut handle = ptr::null_mut();

            if OpenPrinterW(wide_name.as_ptr(), &mut handle, ptr::null()) == 0 {
                return Err(format!(
                    "Tidak dapat membuka printer '{}'. Pastikan printer terhubung dan namanya benar.",
                    printer_name
                ));
            }

            let mut doc_name = to_wide("Konter POS Receipt");
            let mut data_type = to_wide("RAW");
            let doc_info = DOC_INFO_1W {
                pDocName: doc_name.as_mut_ptr(),
                pOutputFile: ptr::null_mut(),
                pDatatype: data_type.as_mut_ptr(),
            };

            let job_id = StartDocPrinterW(
                handle,
                1,
                (&doc_info as *const DOC_INFO_1W).cast(),
            );
            if job_id == 0 {
                ClosePrinter(handle);
                return Err("Gagal memulai dokumen cetak (StartDocPrinterW).".to_string());
            }

            if StartPagePrinter(handle) == 0 {
                EndDocPrinter(handle);
                ClosePrinter(handle);
                return Err("Gagal memulai halaman cetak (StartPagePrinter).".to_string());
            }

            let mut written: u32 = 0;
            let write_ok = WritePrinter(
                handle,
                data.as_ptr() as *const core::ffi::c_void,
                data.len() as u32,
                &mut written,
            );

            EndPagePrinter(handle);
            EndDocPrinter(handle);
            ClosePrinter(handle);

            if write_ok == 0 {
                return Err("Gagal mengirim data ESC/POS ke printer.".to_string());
            }

            Ok(())
        }
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn list_printers() -> Result<Vec<String>, String> {
        Ok(Vec::new())
    }

    pub fn send_raw_bytes(_printer_name: &str, _data: &[u8]) -> Result<(), String> {
        Err("Direct print ESC/POS saat ini khusus untuk aplikasi Windows.".to_string())
    }
}

#[tauri::command]
pub fn list_printers() -> Result<Vec<String>, String> {
    platform::list_printers()
}

#[derive(Debug, Deserialize)]
pub struct ShiftExpenseLine {
    pub description: String,
    pub amount: i64,
}

#[derive(Debug, Deserialize)]
pub struct ShiftReceiptPayload {
    pub store_name: String,
    pub shift_id: i64,
    #[serde(default)]
    pub opened_by: String,
    #[serde(default)]
    pub closed_by: String,
    #[serde(default)]
    pub opened_at: String,
    #[serde(default)]
    pub closed_at: String,
    #[serde(default)]
    pub tx_count: i64,
    #[serde(default)]
    pub total_sales: i64,
    #[serde(default)]
    pub total_tunai: i64,
    #[serde(default)]
    pub total_qris: i64,
    #[serde(default)]
    pub total_discount: i64,
    #[serde(default)]
    pub opening_cash: i64,
    #[serde(default)]
    pub expense_total: i64,
    #[serde(default)]
    pub expected_cash: i64,
    #[serde(default)]
    pub closing_cash: i64,
    #[serde(default)]
    pub difference: i64,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub expenses: Vec<ShiftExpenseLine>,
    #[serde(default = "default_paper_size")]
    pub paper_size: String,
}

pub fn build_shift_receipt_bytes(p: &ShiftReceiptPayload) -> Vec<u8> {
    let lw = line_width_for(&p.paper_size);
    let divider = format!("{}\n", "-".repeat(lw));
    let mut buf = Vec::with_capacity(512);

    buf.extend_from_slice(&[0x1B, 0x40]); // Init
    buf.extend_from_slice(&[0x1B, 0x61, 0x01]); // Center
    buf.extend_from_slice(&[0x1B, 0x45, 0x01]); // Bold
    buf.extend_from_slice(b"REKAP TUTUP SHIFT\n");
    buf.extend_from_slice(&[0x1B, 0x45, 0x00]);
    buf.extend_from_slice(&[0x1B, 0x21, 0x18]); // Double height + bold
    buf.extend_from_slice(sanitize_ascii(&p.store_name).as_bytes());
    buf.push(b'\n');
    buf.extend_from_slice(&[0x1B, 0x21, 0x00]);
    buf.extend_from_slice(format!("Shift #{}\n", p.shift_id).as_bytes());
    buf.extend_from_slice(divider.as_bytes());

    buf.extend_from_slice(&[0x1B, 0x61, 0x00]); // Left
    buf.extend_from_slice(format_lr("Buka", &p.opened_at, lw).as_bytes());
    buf.extend_from_slice(format_lr("Tutup", &p.closed_at, lw).as_bytes());
    buf.extend_from_slice(format_lr("Kasir", &format!("{} / {}", p.opened_by, p.closed_by), lw).as_bytes());
    buf.extend_from_slice(divider.as_bytes());

    buf.extend_from_slice(format_lr("Transaksi", &format!("{} trx", p.tx_count), lw).as_bytes());
    buf.extend_from_slice(&[0x1B, 0x45, 0x01]);
    buf.extend_from_slice(format_lr("Total Omset", &format_rp(p.total_sales), lw).as_bytes());
    buf.extend_from_slice(&[0x1B, 0x45, 0x00]);
    buf.extend_from_slice(format_lr("  Tunai", &format_rp(p.total_tunai), lw).as_bytes());
    buf.extend_from_slice(format_lr("  QRIS", &format_rp(p.total_qris), lw).as_bytes());
    if p.total_discount > 0 {
        buf.extend_from_slice(format_lr("  Diskon", &format_rp(p.total_discount), lw).as_bytes());
    }
    buf.extend_from_slice(divider.as_bytes());

    buf.extend_from_slice(format_lr("Uang Awal", &format_rp(p.opening_cash), lw).as_bytes());
    buf.extend_from_slice(format_lr("Kas Keluar", &format_rp(-p.expense_total), lw).as_bytes());
    if !p.expenses.is_empty() {
        for ex in &p.expenses {
            let label = format!(" - {}", sanitize_ascii(&ex.description));
            buf.extend_from_slice(format_lr(&label, &format_rp(ex.amount), lw).as_bytes());
        }
    }
    buf.extend_from_slice(format_lr("Diharapkan", &format_rp(p.expected_cash), lw).as_bytes());
    buf.extend_from_slice(format_lr("Uang Akhir", &format_rp(p.closing_cash), lw).as_bytes());

    let diff_status = if p.difference == 0 {
        "PAS".to_string()
    } else if p.difference > 0 {
        format!("+{} (LEBIH)", format_rp(p.difference))
    } else {
        format!("{} (KURANG)", format_rp(p.difference))
    };
    buf.extend_from_slice(&[0x1B, 0x45, 0x01]);
    buf.extend_from_slice(format_lr("Selisih", &diff_status, lw).as_bytes());
    buf.extend_from_slice(&[0x1B, 0x45, 0x00]);

    if !p.notes.trim().is_empty() {
        buf.extend_from_slice(divider.as_bytes());
        buf.extend_from_slice(format!("Catatan: {}\n", sanitize_ascii(&p.notes)).as_bytes());
    }
    buf.extend_from_slice(divider.as_bytes());
    buf.extend_from_slice(&[0x1B, 0x64, 0x04]); // Feed 4 lines
    buf.extend_from_slice(&[0x1D, 0x56, 0x42, 0x00]); // Partial cut
    buf
}

#[tauri::command]
pub fn print_escpos_receipt(printer_name: String, payload: ReceiptPayload) -> Result<(), String> {
    let bytes = build_receipt_bytes(&payload);
    platform::send_raw_bytes(&printer_name, &bytes)
}

#[tauri::command]
pub fn print_escpos_shift(printer_name: String, payload: ShiftReceiptPayload) -> Result<(), String> {
    let bytes = build_shift_receipt_bytes(&payload);
    platform::send_raw_bytes(&printer_name, &bytes)
}

#[tauri::command]
pub fn test_escpos_printer(
    printer_name: String,
    store_name: String,
    open_drawer: bool,
    paper_size: Option<String>,
) -> Result<(), String> {
    let size = paper_size.unwrap_or_else(|| "58".to_string());
    let bytes = build_test_bytes(&store_name, open_drawer, &size);
    platform::send_raw_bytes(&printer_name, &bytes)
}
