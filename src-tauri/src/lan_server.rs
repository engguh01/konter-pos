use crate::escpos::{self, ReceiptPayload, ShiftReceiptPayload};
use serde::{Deserialize, Serialize};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePool, SqlitePoolOptions};
use sqlx::{Column, Row, TypeInfo, ValueRef};
use std::net::UdpSocket;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tiny_http::{Header, Method, Response, Server};

#[derive(Debug, Clone, Serialize)]
pub struct LanServerStatus {
    pub running: bool,
    pub port: u16,
    pub ip: String,
    pub url: String,
}

struct ActiveServer {
    port: u16,
    ip: String,
    stop_flag: Arc<AtomicBool>,
    server: Arc<Server>,
}

static LAN_STATE: OnceLock<Mutex<Option<ActiveServer>>> = OnceLock::new();

fn state_lock() -> &'static Mutex<Option<ActiveServer>> {
    LAN_STATE.get_or_init(|| Mutex::new(None))
}

pub fn get_local_lan_ip() -> String {
    for target in ["8.8.8.8:80", "192.168.1.1:80", "10.0.0.1:80", "172.16.0.1:80"] {
        if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
            if sock.connect(target).is_ok() {
                if let Ok(addr) = sock.local_addr() {
                    let ip = addr.ip().to_string();
                    if !ip.starts_with("127.") && ip != "0.0.0.0" {
                        return ip;
                    }
                }
            }
        }
    }
    "127.0.0.1".to_string()
}

#[derive(Deserialize)]
struct SqlRequest {
    query: String,
    #[serde(default)]
    values: Vec<serde_json::Value>,
}

#[derive(Deserialize)]
struct LanPrintRequest {
    #[serde(rename = "printerName")]
    printer_name: String,
    payload: ReceiptPayload,
}

#[derive(Deserialize)]
struct LanShiftPrintRequest {
    #[serde(rename = "printerName")]
    printer_name: String,
    payload: ShiftReceiptPayload,
}

fn bind_value<'q>(
    q: sqlx::query::Query<'q, sqlx::Sqlite, sqlx::sqlite::SqliteArguments<'q>>,
    v: &'q serde_json::Value,
) -> sqlx::query::Query<'q, sqlx::Sqlite, sqlx::sqlite::SqliteArguments<'q>> {
    match v {
        serde_json::Value::Null => q.bind(None::<String>),
        serde_json::Value::Bool(b) => q.bind(if *b { 1i64 } else { 0i64 }),
        serde_json::Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                q.bind(i)
            } else if let Some(f) = n.as_f64() {
                q.bind(f)
            } else {
                q.bind(n.to_string())
            }
        }
        serde_json::Value::String(s) => q.bind(s.as_str()),
        other => q.bind(other.to_string()),
    }
}

fn row_to_json(row: &sqlx::sqlite::SqliteRow) -> serde_json::Value {
    let mut map = serde_json::Map::new();
    for (i, col) in row.columns().iter().enumerate() {
        let name = col.name().to_string();
        let val = match row.try_get_raw(i) {
            Ok(raw) if raw.is_null() => serde_json::Value::Null,
            Ok(_) => {
                let tname = col.type_info().name();
                match tname {
                    "INTEGER" | "INT" | "BIGINT" | "SMALLINT" | "TINYINT" => row
                        .try_get::<i64, _>(i)
                        .map(serde_json::Value::from)
                        .unwrap_or(serde_json::Value::Null),
                    "REAL" | "FLOAT" | "DOUBLE" | "NUMERIC" => row
                        .try_get::<f64, _>(i)
                        .map(serde_json::Value::from)
                        .unwrap_or(serde_json::Value::Null),
                    "BOOLEAN" => row
                        .try_get::<bool, _>(i)
                        .map(serde_json::Value::from)
                        .unwrap_or(serde_json::Value::Null),
                    "TEXT" | "VARCHAR" | "CHAR" => row
                        .try_get::<String, _>(i)
                        .map(serde_json::Value::String)
                        .unwrap_or(serde_json::Value::Null),
                    _ => {
                        if let Ok(n) = row.try_get::<i64, _>(i) {
                            serde_json::Value::from(n)
                        } else if let Ok(f) = row.try_get::<f64, _>(i) {
                            serde_json::Value::from(f)
                        } else if let Ok(s) = row.try_get::<String, _>(i) {
                            serde_json::Value::String(s)
                        } else {
                            serde_json::Value::Null
                        }
                    }
                }
            }
            Err(_) => serde_json::Value::Null,
        };
        map.insert(name, val);
    }
    serde_json::Value::Object(map)
}

fn json_response(status: u16, body: String) -> Response<std::io::Cursor<Vec<u8>>> {
    let mut resp = Response::from_string(body).with_status_code(status);
    if let Ok(h) = Header::from_bytes(&b"Content-Type"[..], &b"application/json; charset=utf-8"[..]) {
        resp = resp.with_header(h);
    }
    if let Ok(h) = Header::from_bytes(&b"Access-Control-Allow-Origin"[..], &b"*"[..]) {
        resp = resp.with_header(h);
    }
    if let Ok(h) = Header::from_bytes(&b"Cache-Control"[..], &b"no-store"[..]) {
        resp = resp.with_header(h);
    }
    resp
}

fn handle_request(
    mut req: tiny_http::Request,
    app: &AppHandle,
    pool: &SqlitePool,
) {
    let raw_url = req.url().to_string();
    let path_only = raw_url.split('?').next().unwrap_or("/");
    let method = req.method().clone();

    if method == Method::Options {
        let mut resp = Response::empty(204);
        if let Ok(h) = Header::from_bytes(&b"Access-Control-Allow-Origin"[..], &b"*"[..]) {
            resp = resp.with_header(h);
        }
        if let Ok(h) = Header::from_bytes(&b"Access-Control-Allow-Methods"[..], &b"GET, POST, OPTIONS"[..]) {
            resp = resp.with_header(h);
        }
        if let Ok(h) = Header::from_bytes(&b"Access-Control-Allow-Headers"[..], &b"Content-Type"[..]) {
            resp = resp.with_header(h);
        }
        let _ = req.respond(resp);
        return;
    }

    if path_only == "/api/ping" {
        let server_now = tauri::async_runtime::block_on(async {
            sqlx::query_scalar::<_, String>("SELECT strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime')")
                .fetch_one(pool)
                .await
                .unwrap_or_default()
        });
        let body = serde_json::json!({
            "ok": true,
            "mode": "lan",
            "server_now": server_now
        })
        .to_string();
        let _ = req.respond(json_response(200, body));
        return;
    }

    if path_only == "/api/printers" && method == Method::Get {
        let res = match escpos::list_printers() {
            Ok(list) => json_response(200, serde_json::to_string(&list).unwrap_or_else(|_| "[]".to_string())),
            Err(e) => json_response(500, serde_json::json!({ "error": e }).to_string()),
        };
        let _ = req.respond(res);
        return;
    }

    if path_only == "/api/sql/select" && method == Method::Post {
        let mut body = String::new();
        if req.as_reader().read_to_string(&mut body).is_err() {
            let _ = req.respond(json_response(400, r#"{"error":"Body tidak valid"}"#.to_string()));
            return;
        }
        let parsed: SqlRequest = match serde_json::from_str(&body) {
            Ok(p) => p,
            Err(e) => {
                let _ = req.respond(json_response(400, serde_json::json!({ "error": e.to_string() }).to_string()));
                return;
            }
        };
        let res = tauri::async_runtime::block_on(async {
            let mut q = sqlx::query(&parsed.query);
            for v in &parsed.values {
                q = bind_value(q, v);
            }
            q.fetch_all(pool).await
        });
        match res {
            Ok(rows) => {
                let json_rows: Vec<serde_json::Value> = rows.iter().map(row_to_json).collect();
                let _ = req.respond(json_response(
                    200,
                    serde_json::to_string(&json_rows).unwrap_or_else(|_| "[]".to_string()),
                ));
            }
            Err(e) => {
                let _ = req.respond(json_response(500, serde_json::json!({ "error": e.to_string() }).to_string()));
            }
        }
        return;
    }

    if path_only == "/api/sql/execute" && method == Method::Post {
        let mut body = String::new();
        if req.as_reader().read_to_string(&mut body).is_err() {
            let _ = req.respond(json_response(400, r#"{"error":"Body tidak valid"}"#.to_string()));
            return;
        }
        let parsed: SqlRequest = match serde_json::from_str(&body) {
            Ok(p) => p,
            Err(e) => {
                let _ = req.respond(json_response(400, serde_json::json!({ "error": e.to_string() }).to_string()));
                return;
            }
        };
        let res = tauri::async_runtime::block_on(async {
            let mut q = sqlx::query(&parsed.query);
            for v in &parsed.values {
                q = bind_value(q, v);
            }
            q.execute(pool).await
        });
        match res {
            Ok(done) => {
                let out = serde_json::json!({
                    "rowsAffected": done.rows_affected(),
                    "lastInsertId": done.last_insert_rowid()
                });
                let _ = req.respond(json_response(200, out.to_string()));
            }
            Err(e) => {
                let _ = req.respond(json_response(500, serde_json::json!({ "error": e.to_string() }).to_string()));
            }
        }
        return;
    }

    if path_only == "/api/print-escpos" && method == Method::Post {
        let mut body = String::new();
        if req.as_reader().read_to_string(&mut body).is_err() {
            let _ = req.respond(json_response(400, r#"{"error":"Body tidak valid"}"#.to_string()));
            return;
        }
        let parsed: LanPrintRequest = match serde_json::from_str(&body) {
            Ok(p) => p,
            Err(e) => {
                let _ = req.respond(json_response(400, serde_json::json!({ "error": e.to_string() }).to_string()));
                return;
            }
        };
        match escpos::print_escpos_receipt(parsed.printer_name, parsed.payload) {
            Ok(_) => {
                let _ = req.respond(json_response(200, r#"{"ok":true}"#.to_string()));
            }
            Err(e) => {
                let _ = req.respond(json_response(500, serde_json::json!({ "error": e }).to_string()));
            }
        }
        return;
    }

    if path_only == "/api/print-shift" && method == Method::Post {
        let mut body = String::new();
        if req.as_reader().read_to_string(&mut body).is_err() {
            let _ = req.respond(json_response(400, r#"{"error":"Body tidak valid"}"#.to_string()));
            return;
        }
        let parsed: LanShiftPrintRequest = match serde_json::from_str(&body) {
            Ok(p) => p,
            Err(e) => {
                let _ = req.respond(json_response(400, serde_json::json!({ "error": e.to_string() }).to_string()));
                return;
            }
        };
        match escpos::print_escpos_shift(parsed.printer_name, parsed.payload) {
            Ok(_) => {
                let _ = req.respond(json_response(200, r#"{"ok":true}"#.to_string()));
            }
            Err(e) => {
                let _ = req.respond(json_response(500, serde_json::json!({ "error": e }).to_string()));
            }
        }
        return;
    }

    // Serve static frontend assets from Tauri embedded dist/
    let asset_path = if path_only == "/" || path_only.is_empty() {
        "index.html"
    } else {
        path_only.trim_start_matches('/')
    };

    if let Some(asset) = app.asset_resolver().get(asset_path.to_string()) {
        let mut resp = Response::from_data(asset.bytes);
        if let Ok(h) = Header::from_bytes(&b"Content-Type"[..], asset.mime_type.as_bytes()) {
            resp = resp.with_header(h);
        }
        let _ = req.respond(resp);
    } else {
        let _ = req.respond(Response::from_string("Not Found").with_status_code(404));
    }
}

pub fn start_internal(app: &AppHandle, db_path: PathBuf, port: u16) -> Result<LanServerStatus, String> {
    let mut guard = state_lock().lock().map_err(|_| "Lock error".to_string())?;
    if let Some(active) = guard.as_ref() {
        if active.port == port {
            let ip = get_local_lan_ip();
            return Ok(LanServerStatus {
                running: true,
                port,
                url: format!("http://{}:{}", ip, port),
                ip,
            });
        }
        // Stop existing server on different port
        active.stop_flag.store(true, Ordering::SeqCst);
        active.server.unblock();
        *guard = None;
    }

    let bind_addr = format!("0.0.0.0:{}", port);
    let server = Arc::new(
        Server::http(&bind_addr)
            .map_err(|e| format!("Gagal membuka port {}: {}", port, e))?,
    );

    let opts = SqliteConnectOptions::new()
        .filename(&db_path)
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .busy_timeout(Duration::from_secs(5));

    let pool = tauri::async_runtime::block_on(async {
        SqlitePoolOptions::new()
            .max_connections(4)
            .connect_with(opts)
            .await
    })
    .map_err(|e| format!("Gagal menghubungkan SQLite untuk server LAN: {}", e))?;

    let stop_flag = Arc::new(AtomicBool::new(false));
    let thread_stop = stop_flag.clone();
    let thread_server = server.clone();
    let app_clone = app.clone();

    thread::spawn(move || {
        while !thread_stop.load(Ordering::SeqCst) {
            match thread_server.recv() {
                Ok(req) => {
                    if thread_stop.load(Ordering::SeqCst) {
                        break;
                    }
                    handle_request(req, &app_clone, &pool);
                }
                Err(_) => break,
            }
        }
    });

    let ip = get_local_lan_ip();
    let url = format!("http://{}:{}", ip, port);
    *guard = Some(ActiveServer {
        port,
        ip: ip.clone(),
        stop_flag,
        server,
    });

    Ok(LanServerStatus {
        running: true,
        port,
        ip,
        url,
    })
}

pub fn stop_internal() -> Result<LanServerStatus, String> {
    let mut guard = state_lock().lock().map_err(|_| "Lock error".to_string())?;
    if let Some(active) = guard.take() {
        active.stop_flag.store(true, Ordering::SeqCst);
        active.server.unblock();
    }
    let ip = get_local_lan_ip();
    Ok(LanServerStatus {
        running: false,
        port: 8787,
        url: String::new(),
        ip,
    })
}

pub fn status_internal() -> LanServerStatus {
    if let Ok(guard) = state_lock().lock() {
        if let Some(active) = guard.as_ref() {
            let ip = get_local_lan_ip();
            return LanServerStatus {
                running: true,
                port: active.port,
                url: format!("http://{}:{}", ip, active.port),
                ip,
            };
        }
    }
    let ip = get_local_lan_ip();
    LanServerStatus {
        running: false,
        port: 8787,
        url: String::new(),
        ip,
    }
}

#[tauri::command]
pub fn start_lan_server(app: AppHandle, port: Option<u16>) -> Result<LanServerStatus, String> {
    let p = port.unwrap_or(8787);
    let db_path = crate::resolve_db_path(&app)?;
    start_internal(&app, db_path, p)
}

#[tauri::command]
pub fn stop_lan_server() -> Result<LanServerStatus, String> {
    stop_internal()
}

#[tauri::command]
pub fn get_lan_server_status() -> LanServerStatus {
    status_internal()
}
