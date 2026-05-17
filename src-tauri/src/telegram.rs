use grammers_client::{Client, SignInError};
use grammers_client::client::{LoginToken, PasswordToken, UpdatesConfiguration};
use grammers_client::update::Update;
use grammers_mtsender::SenderPool;
use grammers_session::storages::SqliteSession;
use grammers_session::updates::UpdatesLike;
use std::sync::Arc;
use tokio::sync::Mutex;
use tokio::sync::mpsc::UnboundedReceiver;
use std::path::PathBuf;
use tauri::{State, Emitter};

// Enum to store either login or password token
enum AuthToken {
    Login(LoginToken),
    Password(PasswordToken),
}

// Global state to hold the Telegram client and login token
pub struct TelegramState {
    pub client: Arc<Mutex<Option<Client>>>,
    pub auth_token: Arc<Mutex<Option<AuthToken>>>,
    pub session: Arc<SqliteSession>,
    pub app_handle: Arc<Mutex<Option<tauri::AppHandle>>>,
}

impl TelegramState {
    pub async fn new(session_path: PathBuf) -> Result<Self, String> {
        let session = Arc::new(
            SqliteSession::open(session_path)
                .await
                .map_err(|e| format!("Failed to open session: {}", e))?,
        );
        
        Ok(Self {
            client: Arc::new(Mutex::new(None)),
            auth_token: Arc::new(Mutex::new(None)),
            session,
            app_handle: Arc::new(Mutex::new(None)),
        })
    }
}

// API credentials (should match your frontend config)
const API_ID: i32 = 32387770;
const API_HASH: &str = "1d8e926bd037bf37d275e79d4f108f37";

#[derive(serde::Serialize)]
pub struct LoginResult {
    pub phone_code_hash: String,
}

#[derive(serde::Serialize)]
pub struct AuthSuccess {
    pub success: bool,
    pub user_id: i64,
}

#[derive(serde::Serialize)]
pub struct ChatInfo {
    pub id: i64,
    pub title: String,
    pub last_message: Option<String>,
}

#[derive(serde::Serialize)]
pub struct Message {
    pub id: i32,
    pub text: String,
    pub sender_id: i64,
    pub timestamp: i32,
    pub has_photo: bool,
    pub photo_id: Option<String>, // Unique identifier for the photo
}

/// Initialize the Telegram client and connect
#[tauri::command]
pub async fn telegram_init(
    state: State<'_, TelegramState>,
    app_handle: tauri::AppHandle,
) -> Result<(), String> {
    println!("[Rust] Initializing Telegram client...");
    
    // Store app handle for emitting events
    let mut handle_guard = state.app_handle.lock().await;
    *handle_guard = Some(app_handle.clone());
    drop(handle_guard);
    
    // Create SenderPool and Client
    let SenderPool { runner, updates, handle } = SenderPool::new(Arc::clone(&state.session), API_ID);
    let client = Client::new(handle);
    
    // Spawn the runner task in the background
    tokio::spawn(runner.run());
    
    println!("[Rust] Client created successfully");
    
    let mut client_guard = state.client.lock().await;
    *client_guard = Some(client.clone());
    drop(client_guard);
    
    // Start listening for updates in the background
    let app_handle_clone = app_handle.clone();
    let client_clone = client.clone();
    tokio::spawn(async move {
        if let Err(e) = handle_updates(client_clone, updates, app_handle_clone).await {
            println!("[Rust] Update handler error: {}", e);
        }
    });
    
    Ok(())
}

// Handle incoming updates and emit them to frontend  
async fn handle_updates(
    client: Client,
    updates: UnboundedReceiver<UpdatesLike>,
    app_handle: tauri::AppHandle,
) -> Result<(), Box<dyn std::error::Error>> {
    println!("[Rust] Starting update listener...");
    
    // Stream updates from client
    let mut update_stream = client.stream_updates(
        updates,
        UpdatesConfiguration {
            catch_up: false, // Disable catch-up to avoid duplicates
            ..Default::default()
        },
    ).await;
    
    loop {
        match update_stream.next().await {
            Ok(update) => {
                match update {
                    Update::NewMessage(message) => {
                        println!("[Rust] New message received! ID: {}", message.id());
                        
                        // Get message details
                        let chat_id = message.peer_id().bot_api_dialog_id();
                        let sender_id = match message.sender() {
                            Some(sender) => sender.id().bot_api_dialog_id(),
                            None => 0,
                        };
                        
                        let has_photo = message.photo().is_some();
                        let photo_id = if has_photo {
                            Some(format!("{}_{}", chat_id, message.id()))
                        } else {
                            None
                        };
                        
                        // Create message payload
                        let new_msg = Message {
                            id: message.id(),
                            text: message.text().to_string(),
                            sender_id,
                            timestamp: message.date().timestamp() as i32,
                            has_photo,
                            photo_id,
                        };
                        
                        // Emit event to frontend
                        let payload = serde_json::json!({
                            "chat_id": chat_id,
                            "message": new_msg,
                        });
                        
                        if let Err(e) = app_handle.emit("new-message", payload) {
                            println!("[Rust] Failed to emit new message event: {}", e);
                        } else {
                            println!("[Rust] Emitted new message event for chat {}", chat_id);
                        }
                    }
                    _ => {
                        // Ignore other update types for now
                    }
                }
            }
            Err(e) => {
                println!("[Rust] Error receiving update: {}", e);
                // Continue listening despite errors
            }
        }
    }
    
    println!("[Rust] Update listener stopped");
    Ok(())
}

/// Send verification code to phone number
#[tauri::command]
pub async fn telegram_send_code(
    phone: String,
    state: State<'_, TelegramState>,
) -> Result<LoginResult, String> {
    println!("[Rust] Sending code to phone: {}", phone);
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    let token = client
        .request_login_code(&phone, API_HASH)
        .await
        .map_err(|e| format!("Failed to send code: {}", e))?;
    
    // Store the login token for later use
    let mut token_guard = state.auth_token.lock().await;
    *token_guard = Some(AuthToken::Login(token));
    
    println!("[Rust] Code sent successfully");
    
    Ok(LoginResult {
        phone_code_hash: "code_sent".to_string(), // We don't expose the actual hash
    })
}

/// Sign in with verification code
#[tauri::command]
pub async fn telegram_sign_in(
    code: String,
    state: State<'_, TelegramState>,
) -> Result<AuthSuccess, String> {
    println!("[Rust] Signing in with code: {}", code);
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    // Get the stored login token
    let mut token_guard = state.auth_token.lock().await;
    let auth_token = token_guard.take().ok_or("No login token found. Please request code first.")?;
    
    let token = match auth_token {
        AuthToken::Login(t) => t,
        _ => return Err("Invalid token type. Please start login from the beginning.".to_string()),
    };
    
    match client.sign_in(&token, code.trim()).await {
        Ok(_user) => {
            println!("[Rust] Signed in successfully!");
            
            Ok(AuthSuccess {
                success: true,
                user_id: 0,
            })
        }
        Err(SignInError::PasswordRequired(password_token)) => {
            println!("[Rust] 2FA password required");
            // Store the password token for the next step
            *token_guard = Some(AuthToken::Password(password_token));
            Err("2FA password required".to_string())
        }
        Err(e) => {
            println!("[Rust] Sign in error: {}", e);
            Err(format!("Sign in failed: {}", e))
        }
    }
}

/// Sign in with 2FA password
#[tauri::command]
pub async fn telegram_sign_in_password(
    password: String,
    state: State<'_, TelegramState>,
) -> Result<AuthSuccess, String> {
    println!("[Rust] Signing in with 2FA password...");
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    // Get the stored password token
    let mut token_guard = state.auth_token.lock().await;
    let auth_token = token_guard.take().ok_or("No password token found")?;
    
    // Extract the password token
    let password_token = match auth_token {
        AuthToken::Password(pt) => pt,
        _ => return Err("Invalid token type. Please start login from the beginning.".to_string()),
    };
    
    client
        .check_password(password_token, password.trim())
        .await
        .map_err(|e| format!("Password check failed: {}", e))?;
    
    println!("[Rust] Signed in with 2FA successfully!");
    
    Ok(AuthSuccess {
        success: true,
        user_id: 0,
    })
}

/// Check if user is already authorized
#[tauri::command]
pub async fn telegram_is_authorized(state: State<'_, TelegramState>) -> Result<bool, String> {
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    Ok(client.is_authorized().await.map_err(|e| format!("Auth check failed: {}", e))?)
}

/// Get current user ID
#[tauri::command]
pub async fn telegram_get_me(state: State<'_, TelegramState>) -> Result<i64, String> {
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    let me = client.get_me().await.map_err(|e| format!("Failed to get current user: {}", e))?;
    
    Ok(me.id().bot_api_dialog_id())
}

/// Get list of chats/dialogs
#[tauri::command]
pub async fn telegram_get_dialogs(state: State<'_, TelegramState>) -> Result<Vec<ChatInfo>, String> {
    println!("[Rust] Fetching dialogs...");
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    let mut chats = Vec::new();
    let mut iter = client.iter_dialogs();
    
    println!("[Rust] Total dialogs: {}", iter.total().await.unwrap_or(0));
    
    while let Some(dialog) = iter.next().await.map_err(|e| format!("Failed to get dialog: {}", e))? {
        let peer = dialog.peer();
        // Get the last message if available
        let last_msg = dialog.last_message.as_ref().map(|m| m.text().to_string());
        
        chats.push(ChatInfo {
            id: peer.id().bot_api_dialog_id(),
            title: peer.name().unwrap_or_default().to_string(),
            last_message: last_msg,
        });
        
        if chats.len() >= 50 {
            break; // Limit to 50 chats for now
        }
    }
    
    println!("[Rust] Fetched {} dialogs", chats.len());
    Ok(chats)
}

/// Get messages from a chat
#[tauri::command]
pub async fn telegram_get_messages(
    chat_id: i64,
    limit: i32,
    state: State<'_, TelegramState>,
) -> Result<Vec<Message>, String> {
    println!("[Rust] Fetching messages for chat_id: {}, limit: {}", chat_id, limit);
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    // Find the peer by iterating through dialogs
    println!("[Rust] Looking for peer with chat_id: {}", chat_id);
    let mut dialogs = client.iter_dialogs();
    let mut peer_ref = None;
    
    while let Some(dialog) = dialogs.next().await.map_err(|e| format!("Failed to get dialog: {}", e))? {
        let peer = dialog.peer();
        if peer.id().bot_api_dialog_id() == chat_id {
            println!("[Rust] Found matching peer: {}", peer.name().unwrap_or_default());
            // Get the peer reference immediately while we still have the dialog
            peer_ref = Some(peer.to_ref().await.ok_or("Failed to get peer reference")?);
            break;
        }
    }
    
    let peer_ref = peer_ref.ok_or_else(|| format!("Chat with ID {} not found", chat_id))?;
    
    // Get messages from this peer
    println!("[Rust] Fetching {} messages from peer...", limit);
    let mut messages = Vec::new();
    let mut iter = client.iter_messages(peer_ref).limit(limit as usize);
    
    while let Some(msg) = iter.next().await.map_err(|e| format!("Failed to get message: {}", e))? {
        let sender_id = match msg.sender() {
            Some(sender) => sender.id().bot_api_dialog_id(),
            None => 0,
        };
        
        // Check if message has photo media
        let (has_photo, photo_id) = if msg.photo().is_some() {
            // Use message ID as photo identifier
            println!("[Rust] Found photo in message {}", msg.id());
            (true, Some(format!("{}_{}", chat_id, msg.id())))
        } else {
            (false, None)
        };
        
        messages.push(Message {
            id: msg.id(),
            text: msg.text().to_string(),
            sender_id,
            timestamp: msg.date().timestamp() as i32,
            has_photo,
            photo_id,
        });
    }
    
    // Reverse to show oldest first
    messages.reverse();
    
    println!("[Rust] Fetched {} messages", messages.len());
    Ok(messages)
}

/// Download a photo from a message
#[tauri::command]
pub async fn telegram_download_photo(
    chat_id: i64,
    message_id: i32,
    state: State<'_, TelegramState>,
) -> Result<Vec<u8>, String> {
    println!("[Rust] Downloading photo for chat_id: {}, message_id: {}", chat_id, message_id);
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    // Find the peer
    println!("[Rust] Looking for peer with chat_id: {}", chat_id);
    let mut dialogs = client.iter_dialogs();
    let mut peer_ref = None;
    
    while let Some(dialog) = dialogs.next().await.map_err(|e| format!("Failed to get dialog: {}", e))? {
        let peer = dialog.peer();
        if peer.id().bot_api_dialog_id() == chat_id {
            println!("[Rust] Found matching peer: {}", peer.name().unwrap_or_default());
            peer_ref = Some(peer.to_ref().await.ok_or("Failed to get peer reference")?);
            break;
        }
    }
    
    let peer_ref = peer_ref.ok_or_else(|| format!("Chat with ID {} not found", chat_id))?;
    
    // Find the specific message
    println!("[Rust] Looking for message with id: {}", message_id);
    let mut iter = client.iter_messages(peer_ref);
    let mut target_message = None;
    
    while let Some(msg) = iter.next().await.map_err(|e| format!("Failed to get message: {}", e))? {
        if msg.id() == message_id {
            println!("[Rust] Found message");
            target_message = Some(msg);
            break;
        }
    }
    
    let msg = target_message.ok_or_else(|| format!("Message {} not found", message_id))?;
    
    // Get the photo media
    let photo = msg.photo().ok_or("Message does not contain a photo")?;
    
    println!("[Rust] Downloading photo...");
    
    // Create a temporary file path
    let temp_dir = std::env::temp_dir();
    let temp_file = temp_dir.join(format!("telegram_photo_{}_{}.jpg", chat_id, message_id));
    
    // Download the photo to temp file
    client.download_media(&photo, &temp_file)
        .await
        .map_err(|e| format!("Failed to download photo: {}", e))?;
    
    // Read the file into bytes
    let bytes = std::fs::read(&temp_file)
        .map_err(|e| format!("Failed to read downloaded file: {}", e))?;
    
    // Clean up temp file
    let _ = std::fs::remove_file(&temp_file);
    
    println!("[Rust] Photo downloaded, size: {} bytes", bytes.len());
    
    Ok(bytes)
}

/// Send a message to a chat
#[tauri::command]
pub async fn telegram_send_message(
    chat_id: i64,
    text: String,
    state: State<'_, TelegramState>,
) -> Result<(), String> {
    println!("[Rust] Sending message to chat_id: {}", chat_id);
    println!("[Rust] Message text: {}", text);
    
    let client_guard = state.client.lock().await;
    let client = client_guard.as_ref().ok_or("Client not initialized")?;
    
    // Find the peer by iterating through dialogs (same as get_messages)
    println!("[Rust] Looking for peer with chat_id: {}", chat_id);
    let mut dialogs = client.iter_dialogs();
    let mut peer_ref = None;
    
    while let Some(dialog) = dialogs.next().await.map_err(|e| format!("Failed to get dialog: {}", e))? {
        let peer = dialog.peer();
        if peer.id().bot_api_dialog_id() == chat_id {
            println!("[Rust] Found matching peer: {}", peer.name().unwrap_or_default());
            peer_ref = Some(peer.to_ref().await.ok_or("Failed to get peer reference")?);
            break;
        }
    }
    
    let peer_ref = peer_ref.ok_or_else(|| format!("Chat with ID {} not found", chat_id))?;
    
    // Send the message
    println!("[Rust] Sending message...");
    client.send_message(peer_ref, text)
        .await
        .map_err(|e| format!("Failed to send message: {}", e))?;
    
    println!("[Rust] Message sent successfully");
    Ok(())
}
