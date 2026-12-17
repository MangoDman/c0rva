// Corva desktop shell. The brain only accepts WebSocket clients that send no browser Origin
// header, so a web page cannot talk to it. This shell is a native client: it opens the
// connection itself (a Rust WebSocket sends no Origin) and relays frames to the interface.
// It connects to loopback addresses only.
use futures_util::{SinkExt, StreamExt};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::mpsc;
use tokio_tungstenite::{connect_async, tungstenite::Message};

#[derive(Default)]
struct Relay(Mutex<Option<mpsc::UnboundedSender<String>>>);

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
async fn brain_connect(app: AppHandle, relay: State<'_, Relay>, url: String) -> Result<(), String> {
    let target = loopback(&url)?;
    let (stream, _) = connect_async(target.as_str()).await.map_err(|e| format!("could not reach the brain: {e}. Start it with: corva serve"))?;
    let (mut sink, mut source) = stream.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    *relay.0.lock().unwrap() = Some(tx); // replaces, and so closes, any earlier link
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                out = rx.recv() => match out {
                    Some(text) => { if sink.send(Message::text(text)).await.is_err() { break; } }
                    None => { let _ = sink.close().await; break; }
                },
                inc = source.next() => match inc {
                    Some(Ok(Message::Text(t))) => { let _ = app.emit("brain://message", t.to_string()); }
                    Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                    _ => {} // binary media frames are not shown in this interface
                },
            }
        }
        let _ = app.emit("brain://closed", ());
    });
    Ok(())
}

#[tauri::command]
fn brain_send(relay: State<'_, Relay>, frame: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&frame).map_err(|e| format!("not JSON: {e}"))?;
    match relay.0.lock().unwrap().as_ref() {
        Some(tx) => tx.send(frame).map_err(|_| "the brain link is closed".to_string()),
        None => Err("not connected".into()),
    }
}

#[tauri::command]
fn brain_close(relay: State<'_, Relay>) { *relay.0.lock().unwrap() = None; }

fn main() {
    tauri::Builder::default()
        .manage(Relay::default())
        .invoke_handler(tauri::generate_handler![brain_connect, brain_send, brain_close])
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
