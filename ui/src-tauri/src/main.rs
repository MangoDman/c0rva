// Corva desktop shell. The brain only accepts WebSocket clients that send no browser Origin
// header, so a web page cannot talk to it. This shell is a native client: it opens the
// connection itself (a Rust WebSocket sends no Origin) and relays frames to the interface.
// It connects to loopback addresses only.
use futures_util::{SinkExt, StreamExt};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;
use tokio::sync::mpsc;
use tokio_tungstenite::{connect_async, tungstenite::Message};

/// One brain session per window: the main window and the companion each have their own link.
#[derive(Default)]
struct Relay(Mutex<HashMap<String, mpsc::UnboundedSender<String>>>);

/// Only ws://127.0.0.1, ws://localhost or ws://[::1] with the brain's session path.
fn loopback(raw: &str) -> Result<url::Url, String> {
    let u = url::Url::parse(raw).map_err(|e| format!("bad address: {e}"))?;
    if u.scheme() != "ws" { return Err("the brain address must start with ws://".into()); }
    match u.host_str() {
        Some("127.0.0.1") | Some("localhost") | Some("[::1]") | Some("::1") => {}
        _ => return Err("the shell only connects to this computer (127.0.0.1, localhost or ::1)".into()),
    }
    if u.path() != "/v1/session" { return Err("expected the path /v1/session".into()); }
    Ok(u)
}


/// The Corva computer engine: the native client (screen capture, mouse and keyboard, accessibility, safety, the
/// on-screen pointer and drawings) as a helper program. When it is installed, every session runs through it, so
/// the interface gets everything the brain and the client can do. Without it the interface still talks to the brain
/// (chat, plans, approvals), but nothing acts on the computer.
fn engine_path() -> Option<std::path::PathBuf> {
    if let Ok(p) = std::env::var("CORVA_ENGINE") {
        if p == "off" { return None; }
        let p = std::path::PathBuf::from(p);
        if p.is_file() { return Some(p); }
    }
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    for rel in ["../Resources/corva-client", "corva-client"] { let c = dir.join(rel); if c.is_file() { return Some(c); } }
    // Development: the Swift release build inside this repository.
    let mut d = dir.to_path_buf();
    for _ in 0..12 { let c = d.join("app/.build/release/corva-client"); if c.is_file() { return Some(c); } if !d.pop() { break; } }
    None
}

#[tauri::command]
fn engine_status() -> serde_json::Value {
    match engine_path() { Some(p) => serde_json::json!({ "found": true, "path": p.to_string_lossy() }), None => serde_json::json!({ "found": false }) }
}

/// What the engine can use on this computer: screen recording, accessibility, input monitoring, displays.
#[tauri::command]
async fn engine_doctor() -> Result<String, String> {
    let p = engine_path().ok_or("The computer engine is not installed with this app.")?;
    let out = tokio::time::timeout(std::time::Duration::from_secs(20), Command::new(p).arg("doctor").output()).await
        .map_err(|_| "the check took too long".to_string())?.map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

/// Run one session through the engine. The first frame the interface sends is `session.create`; its mode picks the
/// engine's mode, and the engine makes the session itself. Everything the brain sends comes back as `brain://message`.
fn run_engine(app: AppHandle, label: String, engine: std::path::PathBuf, url: String, mut rx: mpsc::UnboundedReceiver<String>) {
    tauri::async_runtime::spawn(async move {
        let mode = loop {
            match rx.recv().await {
                Some(f) => if let Ok(v) = serde_json::from_str::<serde_json::Value>(&f) {
                    if v["type"] == "session.create" { break v["data"]["mode"].as_str().unwrap_or("dry-run").to_string(); }
                },
                None => return,
            }
        };
        let mode = if mode == "guide" { "guide" } else { "dry-run" };
        let mut cmd = Command::new(engine);
        cmd.args(["engine", "--brain", &url, "--mode", mode]);
        if label != "main" { cmd.arg("--no-overlay"); } // one on-screen pointer, not two
        cmd.stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::null()).kill_on_drop(true);
        let mut child = match cmd.spawn() { Ok(c) => c, Err(e) => { let _ = app.emit_to(label.as_str(), "brain://error", format!("could not start the computer engine: {e}")); let _ = app.emit_to(label.as_str(), "brain://closed", ()); return; } };
        let (Some(mut stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else { return };
        let mut lines = BufReader::new(stdout).lines();
        loop {
            tokio::select! {
                out = rx.recv() => match out {
                    Some(f) => { if stdin.write_all(f.as_bytes()).await.is_err() || stdin.write_all(b"\n").await.is_err() { break; } }
                    None => break,
                },
                line = lines.next_line() => match line {
                    Ok(Some(l)) => {
                        if serde_json::from_str::<serde_json::Value>(&l).map(|v| v["type"] == "engine.closed").unwrap_or(false) { break; }
                        let _ = app.emit_to(label.as_str(), "brain://message", l);
                    }
                    _ => break,
                },
            }
        }
        let _ = child.kill().await;
        let _ = app.emit_to(label.as_str(), "brain://closed", ());
    });
}

#[tauri::command]
async fn brain_connect(app: AppHandle, window: WebviewWindow, relay: State<'_, Relay>, url: String) -> Result<(), String> {
    let target = loopback(&url)?;
    if let Some(engine) = engine_path() {
        let (tx, rx) = mpsc::unbounded_channel::<String>();
        let label = window.label().to_string();
        relay.0.lock().unwrap().insert(label.clone(), tx); // replaces, and so ends, this window's earlier session
        run_engine(app, label, engine, target.to_string(), rx);
        return Ok(());
    }
    let (stream, _) = connect_async(target.as_str()).await.map_err(|e| format!("could not reach the brain: {e}. Start it with: corva serve"))?;
    let (mut sink, mut source) = stream.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    let label = window.label().to_string();
    relay.0.lock().unwrap().insert(label.clone(), tx); // replaces, and so closes, this window's earlier link
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                out = rx.recv() => match out {
                    Some(text) => { if sink.send(Message::text(text)).await.is_err() { break; } }
                    None => { let _ = sink.close().await; break; }
                },
                inc = source.next() => match inc {
                    Some(Ok(Message::Text(t))) => { let _ = app.emit_to(label.as_str(), "brain://message", t.to_string()); }
                    Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                    _ => {} // binary media frames are not shown in this interface
                },
            }
        }
        let _ = app.emit_to(label.as_str(), "brain://closed", ());
    });
    Ok(())
}

#[tauri::command]
fn brain_send(window: WebviewWindow, relay: State<'_, Relay>, frame: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&frame).map_err(|e| format!("not JSON: {e}"))?;
    match relay.0.lock().unwrap().get(window.label()) {
        Some(tx) => tx.send(frame).map_err(|_| "the brain link is closed".to_string()),
        None => Err("not connected".into()),
    }
}

#[tauri::command]
fn brain_close(window: WebviewWindow, relay: State<'_, Relay>) { relay.0.lock().unwrap().remove(window.label()); }

/// Corva's ask bar, in the manner of Siri on the Mac: a glass panel under the notch (below the menu bar) at the top
/// centre of the screen. It stays until you close it, so you can keep working, and grows downward to show answers.
const WIDTH: f64 = 600.0;
const TOP: f64 = 46.0;

fn companion(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window("companion") { return Ok(w); }
    let mut b = WebviewWindowBuilder::new(app, "companion", WebviewUrl::App("index.html#/companion".into()))
        .title("Corva").inner_size(WIDTH, 68.0).decorations(false).transparent(true).shadow(true)
        .always_on_top(true).skip_taskbar(true).resizable(false).visible_on_all_workspaces(true).visible(false);
    // Real glass behind the panel on macOS and Windows; elsewhere the page draws its own solid surface.
    b = b.effects(tauri::utils::config::WindowEffectsConfig { effects: vec![tauri::utils::WindowEffect::Popover], state: None, radius: Some(24.0), color: None, interactive: false });
    let w = b.build()?;
    if let Ok(Some(m)) = w.primary_monitor() {
        let f = m.scale_factor(); let screen = m.size().to_logical::<f64>(f); let origin = m.position().to_logical::<f64>(f);
        let _ = w.set_position(tauri::LogicalPosition::new(origin.x + (screen.width - WIDTH) / 2.0, origin.y + TOP));
    }
    Ok(w)
}

#[tauri::command]
fn companion_toggle(app: AppHandle) -> Result<bool, String> {
    let w = companion(&app).map_err(|e| e.to_string())?;
    if w.is_visible().unwrap_or(false) { w.hide().map_err(|e| e.to_string())?; Ok(false) }
    else { w.show().map_err(|e| e.to_string())?; let _ = w.set_focus(); let _ = w.emit("companion://summon", ()); Ok(true) }
}

/// Fit the window to its content, keeping the top edge where it is.
#[tauri::command]
fn companion_height(window: WebviewWindow, height: f64) -> Result<(), String> { window.set_size(LogicalSize::new(WIDTH, height.clamp(68.0, 560.0))).map_err(|e| e.to_string()) }

#[tauri::command]
fn companion_hide(window: WebviewWindow) -> Result<(), String> { window.hide().map_err(|e| e.to_string()) }

#[tauri::command]
fn companion_open_main(app: AppHandle) { if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); } }

/// The pet: a small see-through window that floats above everything and can be dragged anywhere on the screen.
fn pet_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window("pet") { return Ok(w); }
    let w = WebviewWindowBuilder::new(app, "pet", WebviewUrl::App("index.html#/pet".into()))
        .title("Corva pet").inner_size(132.0, 160.0).decorations(false).transparent(true).shadow(false)
        .always_on_top(true).skip_taskbar(true).resizable(false).visible_on_all_workspaces(true).visible(false).build()?;
    if let Ok(Some(m)) = w.primary_monitor() {
        let f = m.scale_factor(); let screen = m.size().to_logical::<f64>(f); let origin = m.position().to_logical::<f64>(f);
        let _ = w.set_position(tauri::LogicalPosition::new(origin.x + screen.width - 132.0 - 28.0, origin.y + screen.height - 160.0 - 110.0));
    }
    Ok(w)
}

/// Show or hide the pet window.
#[tauri::command]
fn pet_show(app: AppHandle, show: bool) -> Result<(), String> {
    let w = pet_window(&app).map_err(|e| e.to_string())?;
    if show { w.show().map_err(|e| e.to_string()) } else { w.hide().map_err(|e| e.to_string()) }
}

/// Resize the pet window around its horizontal centre, keeping the top edge, so the pill and composer can unfold below it.
#[tauri::command]
fn pet_resize(window: WebviewWindow, width: f64, height: f64) -> Result<(), String> {
    let f = window.scale_factor().map_err(|e| e.to_string())?;
    let pos = window.outer_position().map_err(|e| e.to_string())?.to_logical::<f64>(f);
    let size = window.outer_size().map_err(|e| e.to_string())?.to_logical::<f64>(f);
    window.set_size(LogicalSize::new(width, height)).map_err(|e| e.to_string())?;
    window.set_position(tauri::LogicalPosition::new(pos.x + (size.width - width) / 2.0, pos.y)).map_err(|e| e.to_string())
}

/// Bring the ask bar up (never hides it), for the pet's compose and voice buttons.
#[tauri::command]
fn companion_show(app: AppHandle) -> Result<(), String> {
    let w = companion(&app).map_err(|e| e.to_string())?;
    w.show().map_err(|e| e.to_string())?; let _ = w.set_focus(); let _ = w.emit("companion://summon", ()); Ok(())
}

/// Follow the app's own light/dark choice (or the system's when it is "system"), so glass and window frames match the page.
#[tauri::command]
fn app_theme(app: AppHandle, theme: String) {
    app.set_theme(match theme.as_str() { "light" => Some(tauri::Theme::Light), "dark" => Some(tauri::Theme::Dark), _ => None });
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(Relay::default())
        .setup(|app| {
            // Option+Space calls the companion from any app.
            let hotkey = Shortcut::new(Some(Modifiers::ALT), Code::Space);
            let handle = app.handle().clone();
            app.global_shortcut().on_shortcut(hotkey, move |_, _, ev| { if ev.state() == ShortcutState::Pressed { let _ = companion_toggle(handle.clone()); } })?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![brain_connect, brain_send, brain_close, engine_status, engine_doctor, app_theme, companion_toggle, companion_height, companion_hide, companion_open_main, pet_show, pet_resize, companion_show])
        .run(tauri::generate_context!())
        .expect("error while running Corva");
}

#[cfg(test)]
mod tests {
    use super::loopback;
    #[test] fn accepts_loopback() { assert!(loopback("ws://127.0.0.1:8765/v1/session").is_ok()); assert!(loopback("ws://localhost:9/v1/session").is_ok()); }
    #[test] fn refuses_remote_hosts() { assert!(loopback("ws://example.com:8765/v1/session").is_err()); assert!(loopback("ws://192.168.1.5:8765/v1/session").is_err()); }
    #[test] fn refuses_tls_and_other_paths() { assert!(loopback("wss://127.0.0.1/v1/session").is_err()); assert!(loopback("ws://127.0.0.1:8765/other").is_err()); }
}
