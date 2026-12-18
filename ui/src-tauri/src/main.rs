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
fn run_engine(app: AppHandle, label: String, engine: std::path::PathBuf, url: String, token: Option<String>, mut rx: mpsc::UnboundedReceiver<String>) {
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
        if let Some(t) = token { cmd.env("CORVA_OWNER_TOKEN", t); } // the brain Corva started serves only its owner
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
async fn brain_connect(app: AppHandle, window: WebviewWindow, relay: State<'_, Relay>, launched: State<'_, Launched>, url: String) -> Result<(), String> {
    let target = loopback(&url)?;
    if let Some(engine) = engine_path() {
        let (tx, rx) = mpsc::unbounded_channel::<String>();
        let label = window.label().to_string();
        relay.0.lock().unwrap().insert(label.clone(), tx); // replaces, and so ends, this window's earlier session
        let token = launched.1.lock().unwrap().clone().filter(|(p, _)| Some(*p) == target.port()).map(|(_, t)| t);
        run_engine(app, label, engine, target.to_string(), token, rx);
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
const WIDTH: f64 = 560.0; // 500 panel + 30 of room for the glow each side
const TOP: f64 = 16.0;

fn companion(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window("companion") { return Ok(w); }
    let b = WebviewWindowBuilder::new(app, "companion", WebviewUrl::App("index.html#/companion".into()))
        .title("Corva").inner_size(WIDTH, 112.0).decorations(false).transparent(true).shadow(false)
        .always_on_top(true).skip_taskbar(true).resizable(false).visible_on_all_workspaces(true).visible(false);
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
    else {
        if let Some(n) = app.get_webview_window("notice") { let _ = n.hide(); }
        tuck_main(&app); w.show().map_err(|e| e.to_string())?; let _ = w.set_focus(); let _ = w.emit("companion://summon", ());
        // The app runs in the background, so the window can come up before macOS has made it the key window. Ask again
        // a moment later so typing goes straight into the box without a click.
        let w2 = w.clone();
        std::thread::spawn(move || { for ms in [70u64, 160, 320] { std::thread::sleep(std::time::Duration::from_millis(ms)); let _ = w2.set_focus(); let _ = w2.emit("companion://focus", ()); } });
        Ok(true)
    }
}

/// Fit the window to its content, keeping the top edge where it is.
#[tauri::command]
fn companion_height(window: WebviewWindow, height: f64) -> Result<(), String> { window.set_size(LogicalSize::new(WIDTH, height.clamp(112.0, 640.0))).map_err(|e| e.to_string()) }

#[tauri::command]
fn companion_hide(window: WebviewWindow) -> Result<(), String> { window.hide().map_err(|e| e.to_string()) }


/// A second, smaller pill for messages ("Accessibility is not set"): the same glass and glow as the ask bar, at the top
/// centre, with a button to put it right. It shows without taking the keyboard, and goes away by itself.
const NOTICE_H: f64 = 124.0;
fn notice_window(app: &AppHandle) -> tauri::Result<(WebviewWindow, bool)> {
    if let Some(w) = app.get_webview_window("notice") { return Ok((w, false)); }
    let w = WebviewWindowBuilder::new(app, "notice", WebviewUrl::App("index.html#/notice".into()))
        .title("Corva").inner_size(WIDTH, NOTICE_H).decorations(false).transparent(true).shadow(false)
        .always_on_top(true).skip_taskbar(true).resizable(false).visible_on_all_workspaces(true).focused(false).visible(false).build()?;
    if let Ok(Some(m)) = w.primary_monitor() {
        let f = m.scale_factor(); let screen = m.size().to_logical::<f64>(f); let origin = m.position().to_logical::<f64>(f);
        let _ = w.set_position(tauri::LogicalPosition::new(origin.x + (screen.width - WIDTH) / 2.0, origin.y + TOP));
    }
    Ok((w, true))
}

/// Show a message pill. `payload` is JSON: { id, title, body, action, pane }.
#[tauri::command]
fn notice_show(app: AppHandle, payload: String) -> Result<(), String> {
    // The ask bar owns the same spot; if it is open, the message waits for it.
    if let Some(c) = app.get_webview_window("companion") { if c.is_visible().unwrap_or(false) { return Ok(()); } }
    let (w, fresh) = notice_window(&app).map_err(|e| e.to_string())?;
    std::thread::spawn(move || {
        if fresh { std::thread::sleep(std::time::Duration::from_millis(500)); }
        let _ = w.emit("notice://show", payload); let _ = w.show();
    });
    Ok(())
}

#[tauri::command]
fn notice_hide(app: AppHandle) { if let Some(w) = app.get_webview_window("notice") { let _ = w.hide(); } }

#[tauri::command]
fn companion_open_main(app: AppHandle) { if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); } }

/// Follow the app's own light/dark choice (or the system's when it is "system"), so glass and window frames match the page.
#[tauri::command]
fn app_theme(app: AppHandle, theme: String) {
    app.set_theme(match theme.as_str() { "light" => Some(tauri::Theme::Light), "dark" => Some(tauri::Theme::Dark), _ => None });
}

/// Which agent CLIs are signed in on this computer. Only each tool's own status command runs, with no API keys in its
/// environment and a short deadline; the answer is reduced to a word. Corva never opens another tool's credential files.
#[tauri::command]
async fn agent_accounts() -> serde_json::Value {
    use std::os::unix::fs::{MetadataExt, PermissionsExt};
    let home = std::env::var("HOME").unwrap_or_default();
    let dirs = [format!("{home}/.local/bin"), "/opt/homebrew/bin".into(), "/usr/local/bin".into(), format!("{home}/.npm-global/bin"), format!("{home}/.bun/bin"), "/usr/bin".into()];
    let me = unsafe { libc_getuid() };
    async fn run(dirs: &[String], bin: &str, args: &[&str], home: &str, me: u32) -> (String, String) {
        for d in dirs {
            let p = format!("{d}/{bin}");
            let Ok(m) = std::fs::metadata(&p) else { continue };
            if !m.is_file() || m.permissions().mode() & 0o111 == 0 || m.permissions().mode() & 0o022 != 0 || (m.uid() != me && m.uid() != 0) { continue; }
            let out = tokio::time::timeout(std::time::Duration::from_secs(5), Command::new(&p).args(args).env_clear().env("HOME", home).env("PATH", "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin").current_dir(home).stdin(std::process::Stdio::null()).output()).await;
            return match out { Ok(Ok(o)) => { let t = format!("{}{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr)); (if o.status.success() { "ok".into() } else { "fail".into() }, t.chars().take(4000).collect()) } _ => ("timeout".into(), String::new()) };
        }
        ("missing".into(), String::new())
    }
    let (c, ct) = run(&dirs, "codex", &["login", "status"], &home, me).await;
    let codex = match c.as_str() { "missing" => "missing", "timeout" => "unknown", "fail" => "signed-out", _ => { let t = ct.to_lowercase(); if t.contains("not logged in") { "signed-out" } else if t.contains("chatgpt") { "signed-in" } else if t.contains("api key") { "api-key-only" } else { "unknown" } } };
    let (k, kt) = run(&dirs, "claude", &["auth", "status"], &home, me).await;
    let claude = match k.as_str() { "missing" => "missing", "timeout" => "unknown", "fail" => "signed-out", _ => match (kt.find('{'), kt.rfind('}')) { (Some(a), Some(b)) if b > a => serde_json::from_str::<serde_json::Value>(&kt[a..=b]).ok().and_then(|v| v["loggedIn"].as_bool()).map(|l| if l { "signed-in" } else { "signed-out" }).unwrap_or("unknown"), _ => "unknown" } };
    serde_json::json!({ "codex": codex, "claude": claude })
}
extern "C" { #[link_name = "getuid"] fn libc_getuid() -> u32; }

/// The brain Corva starts for itself, through the Swift engine's `brain-run` (the Mac app's own launcher). The engine keeps
/// the brain alive for as long as it can read this pipe, so quitting Corva, or crashing, never leaves a brain behind.
#[derive(Default)]
struct Launched(tokio::sync::Mutex<Option<tokio::process::Child>>, std::sync::Mutex<Option<(u16, String)>>);

#[tauri::command]
async fn brain_launch(state: tauri::State<'_, Launched>, url: String, spec: String, accounts: Vec<String>, env: Vec<String>, language: Option<String>) -> Result<serde_json::Value, String> {
    use tokio::io::{AsyncBufReadExt, BufReader};
    let p = engine_path().ok_or("The computer engine is not installed with this app.")?;
    let mut guard = state.0.lock().await;
    if let Some(mut old) = guard.take() { drop(old.stdin.take()); let _ = tokio::time::timeout(std::time::Duration::from_secs(3), old.wait()).await; }
    let mut cmd = Command::new(p);
    cmd.arg("brain-run").arg("--url").arg(&url).arg("--spec").arg(&spec);
    if let Some(l) = language.filter(|l| !l.is_empty()) { cmd.arg("--language").arg(l); }
    for a in &accounts { cmd.arg("--account").arg(a); }
    for e in &env { cmd.arg("--env").arg(e); }
    let mut child = cmd.stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::null()).spawn().map_err(|e| e.to_string())?;
    let out = child.stdout.as_mut().ok_or("no output")?;
    let mut line = String::new();
    let got = tokio::time::timeout(std::time::Duration::from_secs(45), BufReader::new(out).read_line(&mut line)).await;
    let v = match got { Ok(Ok(n)) if n > 0 => serde_json::from_str::<serde_json::Value>(&line).unwrap_or(serde_json::json!({ "state": "failed", "message": "The brain gave an unreadable answer." })),
        _ => serde_json::json!({ "state": "failed", "message": "The brain did not start in time. See ~/Library/Logs/Corva/brain.log." }) };
    let mut v = v;
    // The owner token stays in this process: the interface never sees it, only the engine is handed it.
    let token = v.as_object_mut().and_then(|o| o.remove("token")).and_then(|t| t.as_str().map(String::from));
    *state.1.lock().unwrap() = match (v["port"].as_u64(), token) { (Some(p), Some(t)) => Some((p as u16, t)), _ => None };
    if v["state"] == "started" { *guard = Some(child); } else { drop(child.stdin.take()); }
    Ok(v)
}

/// Keys live in the login Keychain (the Mac app's entries). The value goes in on standard input, never as an argument.
#[tauri::command]
async fn key_save(account: String, value: String) -> Result<String, String> {
    use tokio::io::AsyncWriteExt;
    let p = engine_path().ok_or("The computer engine is not installed with this app.")?;
    let mut child = Command::new(p).arg("key").arg("set").arg(&account).stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::piped()).spawn().map_err(|e| e.to_string())?;
    if let Some(mut si) = child.stdin.take() { si.write_all(value.as_bytes()).await.map_err(|e| e.to_string())?; }
    let out = child.wait_with_output().await.map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

#[tauri::command]
async fn key_has(account: String) -> Result<bool, String> {
    let p = engine_path().ok_or("The computer engine is not installed with this app.")?;
    let out = Command::new(p).arg("key").arg("has").arg(&account).output().await.map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&out.stdout).trim() == "yes")
}

/// The Mac app's "Copy a report": versions, permissions and the brain's log tails, with keys and personal paths scrubbed.
#[tauri::command]
async fn engine_report(provider: String, model: Option<String>, mode: String, brain: String) -> Result<String, String> {
    let p = engine_path().ok_or("The computer engine is not installed with this app.")?;
    let out = tokio::time::timeout(std::time::Duration::from_secs(20), Command::new(p).arg("report").args(["--provider", &provider, "--model", &model.unwrap_or_default(), "--mode", &mode, "--brain", &brain]).output()).await
        .map_err(|_| "the report took too long".to_string())?.map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

/// This app's version, from its own bundle.
#[tauri::command]
fn app_version(app: AppHandle) -> String { app.package_info().version.to_string() }

/// The newest published release, or nothing. Only asks GitHub for its public release list; nothing is downloaded or installed.
#[tauri::command]
async fn latest_release() -> Result<String, String> {
    let out = tokio::time::timeout(std::time::Duration::from_secs(12), Command::new("/usr/bin/curl").args(["-fsS", "--max-time", "10", "-H", "Accept: application/vnd.github+json", "https://api.github.com/repos/MangoDman/c0rva/releases/latest"]).output()).await
        .map_err(|_| "GitHub did not answer in time".to_string())?.map_err(|e| e.to_string())?;
    if !out.status.success() { return Ok(String::new()); } // no release yet answers 404
    let v: serde_json::Value = serde_json::from_slice(&out.stdout).map_err(|e| e.to_string())?;
    Ok(v["tag_name"].as_str().unwrap_or("").to_string())
}

fn agent_file() -> Option<std::path::PathBuf> { std::env::var_os("HOME").map(|h| std::path::PathBuf::from(h).join("Library/LaunchAgents/com.corva.desktop.plist")) }

/// Open Corva at login: a per-user launch agent, the same way the Mac app's switch works. Off removes the file.
#[tauri::command]
fn login_item(enable: Option<bool>) -> Result<bool, String> {
    let f = agent_file().ok_or("no home folder")?;
    match enable {
        None => Ok(f.exists()),
        Some(false) => { let _ = std::fs::remove_file(&f); Ok(false) }
        Some(true) => {
            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            let app = exe.ancestors().find(|p| p.extension().map(|e| e == "app").unwrap_or(false)).ok_or("Corva is not running from an app bundle")?.to_path_buf();
            let plist = format!("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\"><dict><key>Label</key><string>com.corva.desktop</string><key>ProgramArguments</key><array><string>/usr/bin/open</string><string>-a</string><string>{}</string></array><key>RunAtLoad</key><true/></dict></plist>\n", app.display());
            if let Some(d) = f.parent() { std::fs::create_dir_all(d).map_err(|e| e.to_string())?; }
            std::fs::write(&f, plist).map_err(|e| e.to_string())?;
            Ok(true)
        }
    }
}

/// Start the ChatGPT sign-in. The Codex CLI runs its own sign-in in the browser and keeps its own credentials; Corva never
/// sees them (it only asks `codex login status` afterwards). Claude has no matching button on purpose: Anthropic's terms do
/// not let other apps use a Claude plan, so Claude works with an API key instead.
#[tauri::command]
fn agent_login() -> Result<String, String> {
    use std::os::unix::fs::{MetadataExt, PermissionsExt};
    let home = std::env::var("HOME").unwrap_or_default();
    let dirs = [format!("{home}/.local/bin"), "/opt/homebrew/bin".into(), "/usr/local/bin".into(), format!("{home}/.npm-global/bin"), format!("{home}/.bun/bin"), "/usr/bin".into()];
    let me = unsafe { libc_getuid() };
    for d in dirs {
        let p = format!("{d}/codex");
        let Ok(m) = std::fs::metadata(&p) else { continue };
        if !m.is_file() || m.permissions().mode() & 0o111 == 0 || m.permissions().mode() & 0o022 != 0 || (m.uid() != me && m.uid() != 0) { continue; }
        return std::process::Command::new(&p).arg("login").current_dir(&home).env("HOME", &home)
            .env("PATH", "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin")
            .stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null())
            .spawn().map(|_| "started".to_string()).map_err(|e| e.to_string());
    }
    Ok("missing".into())
}

/// Ask macOS for one permission the way a Mac app should: the system's own prompt, which also adds Corva to the list in
/// System Settings, so all that is left is the switch. Then open that page. Accessibility and Screen Recording have a
/// real request call; the microphone prompt appears the first time Corva listens, so it goes straight to its page.
#[cfg(target_os = "macos")]
mod access {
    use std::ffi::c_void;
    #[link(name = "ApplicationServices", kind = "framework")]
    extern "C" {
        fn AXIsProcessTrustedWithOptions(options: *const c_void) -> bool;
        static kAXTrustedCheckOptionPrompt: *const c_void;
        fn CGRequestScreenCaptureAccess() -> bool;
    }
    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        static kCFBooleanTrue: *const c_void;
        static kCFTypeDictionaryKeyCallBacks: c_void;
        static kCFTypeDictionaryValueCallBacks: c_void;
        fn CFDictionaryCreate(alloc: *const c_void, keys: *const *const c_void, values: *const *const c_void, n: isize, kcb: *const c_void, vcb: *const c_void) -> *const c_void;
        fn CFRelease(o: *const c_void);
    }
    pub fn accessibility() -> bool {
        unsafe {
            let k = [kAXTrustedCheckOptionPrompt]; let v = [kCFBooleanTrue];
            let d = CFDictionaryCreate(std::ptr::null(), k.as_ptr(), v.as_ptr(), 1, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
            let ok = AXIsProcessTrustedWithOptions(d); if !d.is_null() { CFRelease(d); } ok
        }
    }
    pub fn screen() -> bool { unsafe { CGRequestScreenCaptureAccess() } }
}

/// The same sequence the Corva Mac app uses: the engine asks macOS (so the prompt appears and Corva is listed in System
/// Settings), and the Settings page opens next, except for a microphone that has never been asked, where the system
/// prompt is the whole step. If the engine is not installed, the shell asks for Accessibility and Screen Recording itself.
#[tauri::command]
async fn request_permission(pane: String) -> Result<(), String> {
    let key = match pane.as_str() { "accessibility" | "screen" | "mic" => pane.clone(), _ => return open_settings(pane) };
    let mut asked_only = false;
    if let Some(p) = engine_path() {
        if let Ok(mut child) = Command::new(p).arg("request").arg(&key).stdout(std::process::Stdio::piped()).kill_on_drop(false).spawn() {
            if let Some(out) = child.stdout.take() {
                use tokio::io::{AsyncBufReadExt, BufReader};
                let mut line = String::new();
                let _ = tokio::time::timeout(std::time::Duration::from_secs(4), BufReader::new(out).read_line(&mut line)).await;
                asked_only = key == "mic" && line.trim() == "asked";
            }
            if key != "mic" { let _ = tokio::time::timeout(std::time::Duration::from_secs(2), child.wait()).await; }
        }
    } else {
        #[cfg(target_os = "macos")]
        { match key.as_str() { "accessibility" => { access::accessibility(); } "screen" => { access::screen(); } _ => {} } }
    }
    if asked_only { return Ok(()); }
    open_settings(pane)
}

/// Open the System Settings page for one permission.
#[tauri::command]
fn open_settings(pane: String) -> Result<(), String> {
    let url = match pane.as_str() {
        "accessibility" => "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility",
        "screen" => "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture",
        "mic" => "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone",
        "input" => "x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent",
        _ => return Err("unknown pane".into()),
    };
    std::process::Command::new("open").arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

/// Showing the pill activates Corva, which would pull the main window up over whatever you are using.
/// If the main window is open but you are not in it, tuck it away first; the menu bar item brings it back.
fn tuck_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") { if w.is_visible().unwrap_or(false) && !w.is_focused().unwrap_or(false) { let _ = w.hide(); } }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(Relay::default())
        .manage(Launched::default())
        .setup(|app| {
            // Corva lives in the menu bar: no Dock icon, no window jumping forward when a shortcut is used.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            // Closing the window tucks it away; Corva keeps running for the shortcuts. Quit is in the menu bar.
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.center(); // never open off-screen on a display that is no longer attached
                // A background-style app is not active at launch, and macOS then leaves the page unpainted (a grey window).
                // Show and activate it a moment after start so the interface draws at once.
                let w3 = w.clone();
                std::thread::spawn(move || { for ms in [200u64, 900] { std::thread::sleep(std::time::Duration::from_millis(ms)); let _ = w3.show(); let _ = w3.set_focus(); } });
                let w2 = w.clone();
                w.on_window_event(move |e| { if let tauri::WindowEvent::CloseRequested { api, .. } = e { api.prevent_close(); let _ = w2.hide(); } });
            }
            let open_i = tauri::menu::MenuItem::with_id(app, "open", "Open Corva", true, None::<&str>)?;
            let ask_i = tauri::menu::MenuItem::with_id(app, "ask", "Ask Corva", true, Some("Alt+Space"))?;
            let quit_i = tauri::menu::PredefinedMenuItem::quit(app, Some("Quit Corva"))?;
            let sep = tauri::menu::PredefinedMenuItem::separator(app)?;
            let menu = tauri::menu::Menu::with_items(app, &[&open_i, &ask_i, &sep, &quit_i])?;
            let mut tray = tauri::tray::TrayIconBuilder::new().tooltip("Corva").menu(&menu)
                .on_menu_event(|app, ev| match ev.id.as_ref() { "open" => companion_open_main(app.clone()), "ask" => { let _ = companion_toggle(app.clone()); } _ => {} });
            if let Some(icon) = app.default_window_icon() { tray = tray.icon(icon.clone()); }
            tray.build(app)?;
            // Option+Space calls the companion from any app.
            let hotkey = Shortcut::new(Some(Modifiers::ALT), Code::Space);
            let handle = app.handle().clone();
            app.global_shortcut().on_shortcut(hotkey, move |_, _, ev| { if ev.state() == ShortcutState::Pressed { let _ = companion_toggle(handle.clone()); } })?;
            // Hold Control+Space anywhere to talk, let go to send (the same gesture as the Corva Mac app). It opens the ask bar
            // and tells it when the keys go down and up. If another app already owns the keys, Option+Space still works.
            let talk = Shortcut::new(Some(Modifiers::CONTROL), Code::Space);
            let h2 = app.handle().clone();
            let _ = app.global_shortcut().on_shortcut(talk, move |_, _, ev| {
                let down = ev.state() == ShortcutState::Pressed;
                if let Ok(w) = companion(&h2) { if down && !w.is_visible().unwrap_or(false) { tuck_main(&h2); let _ = w.show(); } let _ = w.emit("companion://talk", if down { "down" } else { "up" }); }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![brain_connect, brain_send, brain_close, engine_status, engine_doctor, agent_accounts, agent_login, engine_report, app_version, latest_release, login_item, brain_launch, key_save, key_has, open_settings, request_permission, app_theme, companion_toggle, notice_show, notice_hide, companion_height, companion_hide, companion_open_main])
        .build(tauri::generate_context!())
        .expect("error while building Corva")
        .run(|app, event| {
            // Opening Corva again (Finder, Spotlight) while it runs in the background brings the window back.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event { companion_open_main(app.clone()); }
            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}

#[cfg(test)]
mod tests {
    use super::loopback;
    #[test] fn accepts_loopback() { assert!(loopback("ws://127.0.0.1:8765/v1/session").is_ok()); assert!(loopback("ws://localhost:9/v1/session").is_ok()); }
    #[test] fn refuses_remote_hosts() { assert!(loopback("ws://example.com:8765/v1/session").is_err()); assert!(loopback("ws://192.168.1.5:8765/v1/session").is_err()); }
    #[test] fn refuses_tls_and_other_paths() { assert!(loopback("wss://127.0.0.1/v1/session").is_err()); assert!(loopback("ws://127.0.0.1:8765/other").is_err()); }
}
