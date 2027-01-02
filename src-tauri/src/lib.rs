mod escpos;
mod lan_server;

use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_sql::{Migration, MigrationKind};
use tauri_plugin_updater::UpdaterExt;

const DB_FILENAME: &str = "konter_pos.db";

pub(crate) fn resolve_db_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Gagal menemukan folder data aplikasi: {}", e))?;
    Ok(dir.join(DB_FILENAME))
}

#[tauri::command]
fn show_main_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn get_db_path(app: AppHandle) -> Result<String, String> {
    let path = resolve_db_path(&app)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn backup_database_dialog(app: AppHandle) -> Result<Option<String>, String> {
    let db_path = resolve_db_path(&app)?;
    if !db_path.exists() {
        return Err(format!(
            "File database belum ditemukan di {}",
            db_path.display()
        ));
    }

    let file_path = app
        .dialog()
        .file()
        .set_title("Simpan Backup Database Konter POS")
        .set_file_name("konter-pos-backup.db")
        .add_filter("SQLite Database", &["db"])
        .blocking_save_file();

    let Some(dest) = file_path else {
        return Ok(None);
    };

    let dest_path = dest
        .into_path()
        .map_err(|e| format!("Path tujuan tidak valid: {}", e))?;

    fs::copy(&db_path, &dest_path)
        .map_err(|e| format!("Gagal menyalin file database: {}", e))?;

    Ok(Some(dest_path.to_string_lossy().to_string()))
}

#[tauri::command]
fn restore_database_dialog(app: AppHandle) -> Result<Option<String>, String> {
    let db_path = resolve_db_path(&app)?;

    let file_path = app
        .dialog()
        .file()
        .set_title("Pilih File Backup Database (.db)")
        .add_filter("SQLite Database", &["db"])
        .blocking_pick_file();

    let Some(src) = file_path else {
        return Ok(None);
    };

    let src_path = src
        .into_path()
        .map_err(|e| format!("Path file sumber tidak valid: {}", e))?;

    let bytes = fs::read(&src_path).map_err(|e| format!("Gagal membaca file backup: {}", e))?;
    if bytes.len() < 16 || &bytes[0..16] != b"SQLite format 3\0" {
        return Err("File yang dipilih bukan database SQLite yang valid.".to_string());
    }

    if let Some(parent) = db_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Gagal membuat folder data: {}", e))?;
    }

    // Hentikan server LAN sementara agar file SQLite tidak terkunci di Windows saat restore
    let _ = lan_server::stop_internal();

    if db_path.exists() {
        let bak_path = db_path.with_extension("db.bak");
        let _ = fs::copy(&db_path, &bak_path);
    }

    // Hapus file WAL/SHM lama agar tidak menimpa/merusak database yang baru dipulihkan
    let wal_path = PathBuf::from(format!("{}-wal", db_path.display()));
    let shm_path = PathBuf::from(format!("{}-shm", db_path.display()));
    let _ = fs::remove_file(&wal_path);
    let _ = fs::remove_file(&shm_path);

    fs::write(&db_path, &bytes).map_err(|e| format!("Gagal memulihkan database: {}", e))?;

    Ok(Some(src_path.to_string_lossy().to_string()))
}

#[tauri::command]
fn pick_folder_dialog(app: AppHandle) -> Result<Option<String>, String> {
    let folder = app
        .dialog()
        .file()
        .set_title("Pilih Folder Tujuan Auto-Backup")
        .blocking_pick_folder();

    let Some(dir) = folder else {
        return Ok(None);
    };
    let path = dir
        .into_path()
        .map_err(|e| format!("Path folder tidak valid: {}", e))?;
    Ok(Some(path.to_string_lossy().to_string()))
}

#[tauri::command]
fn auto_backup_to_dir(
    app: AppHandle,
    dir_path: String,
    stamp: String,
    keep_count: usize,
) -> Result<String, String> {
    let db_path = resolve_db_path(&app)?;
    if !db_path.exists() {
        return Err("File database belum ditemukan.".to_string());
    }
    let target_dir = PathBuf::from(dir_path.trim());
    if !target_dir.exists() {
        fs::create_dir_all(&target_dir)
            .map_err(|e| format!("Folder backup tidak dapat diakses: {}", e))?;
    }

    let safe_stamp: String = stamp
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    let filename = format!("konter-pos-auto-{}.db", safe_stamp);
    let dest_path = target_dir.join(&filename);

    fs::copy(&db_path, &dest_path)
        .map_err(|e| format!("Gagal menyalin auto-backup: {}", e))?;

    // Rotasi otomatis: simpan hanya `keep_count` file backup terbaru
    if keep_count > 0 {
        if let Ok(entries) = fs::read_dir(&target_dir) {
            let mut backups: Vec<PathBuf> = entries
                .filter_map(|e| e.ok().map(|x| x.path()))
                .filter(|p| {
                    p.file_name()
                        .and_then(|n| n.to_str())
                        .map(|n| n.starts_with("konter-pos-auto-") && n.ends_with(".db"))
                        .unwrap_or(false)
                })
                .collect();
            backups.sort();
            if backups.len() > keep_count {
                let to_remove = backups.len() - keep_count;
                for old in backups.into_iter().take(to_remove) {
                    let _ = fs::remove_file(old);
                }
            }
        }
    }

    Ok(dest_path.to_string_lossy().to_string())
}

#[tauri::command]
fn save_file_dialog(
    app: AppHandle,
    default_name: String,
    filter_name: String,
    extensions: Vec<String>,
    data: Vec<u8>,
) -> Result<Option<String>, String> {
    let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
    let file_path = app
        .dialog()
        .file()
        .set_title("Simpan File")
        .set_file_name(&default_name)
        .add_filter(&filter_name, &ext_refs)
        .blocking_save_file();

    let Some(dest) = file_path else {
        return Ok(None);
    };

    let dest_path = dest
        .into_path()
        .map_err(|e| format!("Path tujuan tidak valid: {}", e))?;

    fs::write(&dest_path, &data).map_err(|e| format!("Gagal menyimpan file: {}", e))?;
    Ok(Some(dest_path.to_string_lossy().to_string()))
}

#[derive(Serialize)]
struct UpdateInfo {
    version: String,
    current_version: String,
    body: String,
}

#[tauri::command]
async fn check_app_update(app: AppHandle) -> Result<Option<UpdateInfo>, String> {
    let updater = app
        .updater()
        .map_err(|e| format!("Gagal inisialisasi updater: {}", e))?;
    match updater.check().await {
        Ok(Some(update)) => Ok(Some(UpdateInfo {
            version: update.version.clone(),
            current_version: update.current_version.clone(),
            body: update.body.clone().unwrap_or_default(),
        })),
        Ok(None) => Ok(None),
        Err(e) => Err(format!("Gagal mengecek update: {}", e)),
    }
}

#[tauri::command]
async fn install_app_update(app: AppHandle) -> Result<(), String> {
    let updater = app
        .updater()
        .map_err(|e| format!("Gagal inisialisasi updater: {}", e))?;
    let update = updater
        .check()
        .await
        .map_err(|e| format!("Gagal mengecek update: {}", e))?
        .ok_or_else(|| "Tidak ada update yang tersedia.".to_string())?;

    update
        .download_and_install(|_chunk, _total| {}, || {})
        .await
        .map_err(|e| format!("Gagal mengunduh/memasang update: {}", e))?;

    app.restart();
}

fn db_migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "create_initial_konter_pos_schema",
        sql: r#"
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                is_device_tracked INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                price INTEGER NOT NULL DEFAULT 0,
                cost_price INTEGER,
                stock INTEGER NOT NULL DEFAULT 0,
                category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
                barcode TEXT UNIQUE,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
            CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
            CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);

            CREATE TABLE IF NOT EXISTS product_device_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
                device_name TEXT NOT NULL,
                device_key TEXT NOT NULL,
                usage_count INTEGER NOT NULL DEFAULT 1,
                last_used_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE(product_id, device_key)
            );
            CREATE INDEX IF NOT EXISTS idx_device_logs_product ON product_device_logs(product_id);
            CREATE INDEX IF NOT EXISTS idx_device_logs_key ON product_device_logs(device_key);

            CREATE TABLE IF NOT EXISTS shifts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                opening_cash INTEGER NOT NULL DEFAULT 0,
                opened_by TEXT NOT NULL,
                opened_at TEXT NOT NULL,
                closed_at TEXT,
                closed_by TEXT,
                closing_cash INTEGER,
                expected_cash INTEGER,
                difference INTEGER,
                notes TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'open'
            );
            CREATE INDEX IF NOT EXISTS idx_shifts_status ON shifts(status);
            CREATE INDEX IF NOT EXISTS idx_shifts_opened_at ON shifts(opened_at);

            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                total_amount INTEGER NOT NULL DEFAULT 0,
                discount INTEGER NOT NULL DEFAULT 0,
                payment_method TEXT NOT NULL DEFAULT 'tunai',
                paid_amount INTEGER NOT NULL DEFAULT 0,
                change_amount INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'completed',
                shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
                cashier_username TEXT,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
            CREATE INDEX IF NOT EXISTS idx_transactions_shift_id ON transactions(shift_id);
            CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

            CREATE TABLE IF NOT EXISTS transaction_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
                product_id INTEGER,
                product_name TEXT NOT NULL,
                price INTEGER NOT NULL DEFAULT 0,
                cost_price INTEGER,
                quantity INTEGER NOT NULL DEFAULT 1,
                subtotal INTEGER NOT NULL DEFAULT 0,
                note TEXT DEFAULT ''
            );
            CREATE INDEX IF NOT EXISTS idx_tx_items_tx_id ON transaction_items(transaction_id);

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'kasir',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL DEFAULT ''
            );

            INSERT OR IGNORE INTO categories (name, is_device_tracked) VALUES
                ('Voucher', 0),
                ('Tempered Glass', 1),
                ('Hydrogel', 1),
                ('Aksesoris', 0),
                ('Lainnya', 0);

            INSERT OR IGNORE INTO settings (key, value) VALUES
                ('store_name', 'KONTER POS'),
                ('store_address', 'Alamat Konter Anda'),
                ('store_phone', ''),
                ('receipt_footer_1', 'Terima Kasih'),
                ('receipt_footer_2', 'Barang yang sudah dibeli tidak dapat dikembalikan'),
                ('print_copy', '1'),
                ('low_stock_threshold', '3'),
                ('printer_mode', 'dialog'),
                ('printer_name', ''),
                ('open_drawer', '0');
        "#,
        kind: MigrationKind::Up,
    },
    Migration {
        version: 2,
        description: "add_product_soft_delete",
        sql: r#"
            ALTER TABLE products ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;
            CREATE INDEX IF NOT EXISTS idx_products_deleted ON products(is_deleted);
        "#,
        kind: MigrationKind::Up,
    },
    Migration {
        version: 3,
        description: "add_shift_expenses",
        sql: r#"
            CREATE TABLE IF NOT EXISTS shift_expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
                amount INTEGER NOT NULL DEFAULT 0,
                description TEXT NOT NULL,
                created_by TEXT NOT NULL DEFAULT 'kasir',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_shift_expenses_shift ON shift_expenses(shift_id);
            CREATE INDEX IF NOT EXISTS idx_shift_expenses_date ON shift_expenses(created_at);
        "#,
        kind: MigrationKind::Up,
    },
    Migration {
        version: 4,
        description: "add_stock_logs",
        sql: r#"
            CREATE TABLE IF NOT EXISTS stock_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
                product_name TEXT NOT NULL,
                change_qty INTEGER NOT NULL,
                stock_before INTEGER NOT NULL DEFAULT 0,
                stock_after INTEGER NOT NULL DEFAULT 0,
                reason TEXT NOT NULL DEFAULT 'restok',
                note TEXT DEFAULT '',
                created_by TEXT NOT NULL DEFAULT 'admin',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_stock_logs_product ON stock_logs(product_id);
            CREATE INDEX IF NOT EXISTS idx_stock_logs_date ON stock_logs(created_at);
        "#,
        kind: MigrationKind::Up,
    }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:konter_pos.db", db_migrations())
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(1500));
                if let Some(win) = handle.get_webview_window("main") {
                    if !win.is_visible().unwrap_or(false) {
                        let _ = win.show();
                        let _ = win.set_focus();
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            show_main_window,
            get_db_path,
            backup_database_dialog,
            restore_database_dialog,
            pick_folder_dialog,
            auto_backup_to_dir,
            save_file_dialog,
            check_app_update,
            install_app_update,
            escpos::list_printers,
            escpos::print_escpos_receipt,
            escpos::print_escpos_shift,
            escpos::test_escpos_printer,
            lan_server::start_lan_server,
            lan_server::stop_lan_server,
            lan_server::get_lan_server_status
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
