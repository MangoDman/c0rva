// Corva desktop shell. The brain only accepts WebSocket clients that send no browser Origin
// header, so a web page cannot talk to it. This shell is a native client: it opens the
// connection itself (a Rust WebSocket sends no Origin) and relays frames to the interface.
// It connects to loopback addresses only.
use futures_util::{SinkExt, StreamExt};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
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

#[tauri::command]
async fn brain_connect(app: AppHandle, window: WebviewWindow, relay: State<'_, Relay>, url: String) -> Result<(), String> {
    let target = loopback(&url)?;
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

/// Corva's drop: a black shape flush with the top edge (merging with the notch or menu bar) that drops into
/// a pill, opens into a panel, and can float to where the agent is working. It follows you across desktops.
const WIDTH: f64 = 480.0;
fn height(pose: &str) -> f64 { match pose { "open" => 660.0, "float" => 100.0, _ => 150.0 } }

/// On macOS a normal window is kept below the menu bar. Raising it above the menu bar's level lets it sit flush with the top edge, over the notch.
#[cfg(target_os = "macos")]
fn above_menu_bar(w: &WebviewWindow) {
    if let Ok(p) = w.ns_window() {
        // 25 is NSStatusWindowLevel, which is above the menu bar (24).
        unsafe { let o = p as *mut objc2::runtime::AnyObject; let _: () = objc2::msg_send![o, setLevel: 25isize]; }
    }
}
#[cfg(not(target_os = "macos"))]
fn above_menu_bar(_: &WebviewWindow) {}

fn companion(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window("companion") { return Ok(w); }
    let w = WebviewWindowBuilder::new(app, "companion", WebviewUrl::App("index.html#/companion".into()))
        .title("Corva").inner_size(WIDTH, height("knob")).decorations(false).transparent(true).shadow(false)
        .always_on_top(true).skip_taskbar(true).resizable(false).visible_on_all_workspaces(true).visible(false).build()?;
    above_menu_bar(&w);
    if let Ok(Some(m)) = w.primary_monitor() {
        let f = m.scale_factor(); let screen = m.size().to_logical::<f64>(f); let origin = m.position().to_logical::<f64>(f);
        let _ = w.set_position(tauri::LogicalPosition::new(origin.x + (screen.width - WIDTH) / 2.0, origin.y));
    }
    Ok(w)
}

#[tauri::command]
fn companion_toggle(app: AppHandle) -> Result<bool, String> {
    let w = companion(&app).map_err(|e| e.to_string())?;
    if w.is_visible().unwrap_or(false) { w.hide().map_err(|e| e.to_string())?; Ok(false) }
    else { w.show().map_err(|e| e.to_string())?; let _ = w.emit("companion://summon", ()); Ok(true) }
}

/// Change the window to fit a pose (knob, drop, float or open). Position is left alone.
#[tauri::command]
fn companion_pose(window: WebviewWindow, pose: String) -> Result<(), String> { above_menu_bar(&window); window.set_size(LogicalSize::new(WIDTH, height(&pose))).map_err(|e| e.to_string()) }

/// Put the window's top centre at (cx, top), in points from the top-left of the primary screen.
#[tauri::command]
fn companion_move(window: WebviewWindow, cx: f64, top: f64) -> Result<(), String> {
    let origin = window.primary_monitor().ok().flatten().map(|m| m.position().to_logical::<f64>(m.scale_factor())).unwrap_or(tauri::LogicalPosition::new(0.0, 0.0));
    window.set_position(tauri::LogicalPosition::new(origin.x + cx - WIDTH / 2.0, origin.y + top)).map_err(|e| e.to_string())
}

#[tauri::command]
fn companion_open_main(app: AppHandle) { if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); } }

/// The glow: a transparent, click-through window over the whole screen that lights its edges while an agent works.
/// Several windows can ask for it; it stays on while any of them still does.
#[derive(Default)]
struct Glow(Mutex<std::collections::HashSet<String>>);

fn glow_window(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window("glow") { return Ok(w); }
    let (mut size, mut pos) = ((1440.0, 900.0), (0.0, 0.0));
    if let Ok(Some(m)) = app.primary_monitor() { let f = m.scale_factor(); let s = m.size().to_logical::<f64>(f); let o = m.position().to_logical::<f64>(f); size = (s.width, s.height); pos = (o.x, o.y); }
    let w = WebviewWindowBuilder::new(app, "glow", WebviewUrl::App("index.html#/glow".into()))
        .title("Corva glow").inner_size(size.0, size.1).position(pos.0, pos.1).decorations(false).transparent(true).shadow(false)
        .always_on_top(true).skip_taskbar(true).resizable(false).focused(false).visible_on_all_workspaces(true).visible(false).build()?;
    let _ = w.set_ignore_cursor_events(true);
    #[cfg(target_os = "macos")]
    if let Ok(p) = w.ns_window() { unsafe { let o = p as *mut objc2::runtime::AnyObject; let _: () = objc2::msg_send![o, setLevel: 24isize]; } }
    Ok(w)
}

#[tauri::command]
fn glow_set(app: AppHandle, window: WebviewWindow, glow: State<'_, Glow>, on: bool) -> Result<(), String> {
    let any = { let mut set = glow.0.lock().unwrap(); if on { set.insert(window.label().to_string()); } else { set.remove(window.label()); } !set.is_empty() };
    let g = glow_window(&app).map_err(|e| e.to_string())?;
    if any { g.show().map_err(|e| e.to_string())?; let _ = g.emit("glow://on", ()); }
    else {
        let _ = g.emit("glow://off", ());
        let (app2, label) = (app.clone(), "glow");
        std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_millis(900)); if let Some(w) = app2.get_webview_window(label) { if let Some(st) = app2.try_state::<Glow>() { if st.0.lock().unwrap().is_empty() { let _ = w.hide(); } } } });
    }
    Ok(())
}

/// Tell the glow where the pill is, so the light can flow out of it. Points from the top-left of the screen.
#[tauri::command]
fn glow_box(app: AppHandle, x: f64, y: f64, w: f64, h: f64, r: f64) {
    if let Some(g) = app.get_webview_window("glow") { let _ = g.emit("glow://box", serde_json::json!({ "x": x, "y": y, "w": w, "h": h, "r": r })); }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(Relay::default())
        .manage(Glow::default())
        .setup(|app| {
            // Option+Space calls the companion from any app.
            let hotkey = Shortcut::new(Some(Modifiers::ALT), Code::Space);
            let handle = app.handle().clone();
            app.global_shortcut().on_shortcut(hotkey, move |_, _, ev| { if ev.state() == ShortcutState::Pressed { let _ = companion_toggle(handle.clone()); } })?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![brain_connect, brain_send, brain_close, companion_toggle, companion_pose, companion_move, companion_open_main, glow_set, glow_box])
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
