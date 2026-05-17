mod telegram;

use std::path::PathBuf;
use telegram::TelegramState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      
      // Set up session directory
      let session_dir = dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("distraction-free-telegram");
      
      std::fs::create_dir_all(&session_dir).ok();
      let session_path = session_dir.join("session.db");
      
      println!("[Rust] Session path: {:?}", session_path);
      
      // Initialize Telegram state asynchronously
      let telegram_state = tauri::async_runtime::block_on(async {
        TelegramState::new(session_path).await
      }).expect("Failed to initialize Telegram state");
      
      app.manage(telegram_state);
      
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      telegram::telegram_init,
      telegram::telegram_send_code,
      telegram::telegram_sign_in,
      telegram::telegram_sign_in_password,
      telegram::telegram_is_authorized,
      telegram::telegram_get_me,
      telegram::telegram_get_dialogs,
      telegram::telegram_get_messages,
      telegram::telegram_download_photo,
      telegram::telegram_send_message,
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
