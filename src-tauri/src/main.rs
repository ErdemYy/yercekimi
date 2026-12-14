#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use std::{fs, io::Read, path::PathBuf};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

const LIMIT: u64 = 8 * 1024 * 1024;

fn data_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let path = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path.join("library.json"))
}

fn read_limited(path: PathBuf) -> Result<String, String> {
    let mut text = String::new();
    fs::File::open(path)
        .map_err(|e| e.to_string())?
        .take(LIMIT + 1)
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    if text.len() as u64 > LIMIT {
        return Err("File exceeds 8 MiB".into());
    }
    Ok(text)
}

#[tauri::command]
fn read_library(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = data_file(&app)?;
    if path.exists() {
        read_limited(path).map(Some)
    } else {
        Ok(None)
    }
}

#[tauri::command]
fn write_library(app: tauri::AppHandle, data: String) -> Result<(), String> {
    static WRITE_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _lock = WRITE_LOCK.lock().map_err(|e| e.to_string())?;
    if data.len() as u64 > LIMIT {
        return Err("Library exceeds 8 MiB".into());
    }
    let path = data_file(&app)?;
    let temp = path.with_extension("tmp");
    fs::write(&temp, data).map_err(|e| e.to_string())?;
    fs::rename(temp, path).map_err(|e| e.to_string())
}

#[tauri::command]
async fn import_universe(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let file = app
        .dialog()
        .file()
        .add_filter("Yerçekimi JSON", &["json"])
        .blocking_pick_file();
    file.map(|p| {
        p.into_path()
            .map_err(|e| e.to_string())
            .and_then(read_limited)
    })
    .transpose()
}

#[tauri::command]
async fn export_file(
    app: tauri::AppHandle,
    name: String,
    format: String,
    bytes: Vec<u8>,
) -> Result<bool, String> {
    if bytes.len() > 40 * 1024 * 1024 || !matches!(format.as_str(), "png" | "json") {
        return Err("Unsupported export".into());
    }
    let file = app
        .dialog()
        .file()
        .add_filter(&format, &[&format])
        .set_file_name(name)
        .blocking_save_file();
    if let Some(p) = file {
        fs::write(p.into_path().map_err(|e| e.to_string())?, bytes).map_err(|e| e.to_string())?;
        return Ok(true);
    }
    Ok(false)
}

fn reveal(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

static CLOSING: AtomicBool = AtomicBool::new(false);

fn request_close(app: &tauri::AppHandle) {
    if CLOSING.swap(true, Ordering::AcqRel) {
        return;
    }
    let _ = app.emit("persist-before-close", ());
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(3));
        handle.exit(0);
    });
}

#[tauri::command]
fn finish_close(app: tauri::AppHandle) {
    if CLOSING.load(Ordering::Acquire) {
        app.exit(0);
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| reveal(app)))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_library,
            write_library,
            import_universe,
            export_file,
            finish_close
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                request_close(window.app_handle());
            }
        })
        .setup(|app| {
            let open =
                MenuItem::with_id(app, "open", "Yerçekimi'ni aç / Open", true, None::<&str>)?;
            let pause = MenuItem::with_id(app, "pause", "Duraklat / Pause", true, None::<&str>)?;
            let hide = MenuItem::with_id(
                app,
                "hide",
                "Tepsiye gizle / Hide to tray",
                true,
                None::<&str>,
            )?;
            let quit = MenuItem::with_id(app, "quit", "Çık / Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &pause, &hide, &quit])?;
            let tray = TrayIconBuilder::new()
                .tooltip("Yerçekimi")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => reveal(app),
                    "pause" => {
                        let _ = app.emit("pause-simulation", ());
                    }
                    "hide" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.hide();
                        }
                    }
                    "quit" => request_close(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        reveal(tray.app_handle());
                    }
                });
            tray.icon(tauri::image::Image::from_bytes(include_bytes!(
                "../icons/tray.png"
            ))?)
            .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Yerçekimi failed to start");
}
