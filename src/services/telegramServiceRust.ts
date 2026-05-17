import { invoke } from '@tauri-apps/api/core'

export interface LoginResult {
  phone_code_hash: string
}

export interface AuthSuccess {
  success: boolean
  user_id: number
}

export interface ChatInfo {
  id: number
  title: string
  last_message?: string
}

export interface Message {
  id: number
  text: string
  sender_id: number
  timestamp: number
  has_photo: boolean
  photo_id?: string
}

class TelegramServiceRust {
  private phoneCodeHash: string = ''
  private currentPhone: string = ''

  /**
   * Initialize the Telegram client
   */
  async initialize(): Promise<void> {
    console.log('[TelegramServiceRust] Initializing...')
    await invoke('telegram_init')
    console.log('[TelegramServiceRust] Initialized successfully')
  }

  /**
   * Check if user is already authorized
   */
  async isAuthorized(): Promise<boolean> {
    console.log('[TelegramServiceRust] Checking authorization...')
    const result = await invoke<boolean>('telegram_is_authorized')
    console.log('[TelegramServiceRust] Authorized:', result)
    return result
  }

  /**
   * Get current user ID
   */
  async getMe(): Promise<number> {
    console.log('[TelegramServiceRust] Getting current user ID...')
    const userId = await invoke<number>('telegram_get_me')
    console.log('[TelegramServiceRust] Current user ID:', userId)
    return userId
  }

  /**
   * Send verification code to phone number
   */
  async sendCode(phoneNumber: string): Promise<{ phoneCodeHash: string }> {
    console.log('[TelegramServiceRust] Sending code to:', phoneNumber)
    this.currentPhone = phoneNumber
    
    const result = await invoke<LoginResult>('telegram_send_code', {
      phone: phoneNumber,
    })
    
    this.phoneCodeHash = result.phone_code_hash
    console.log('[TelegramServiceRust] Code sent, hash:', this.phoneCodeHash.substring(0, 10) + '...')
    
    return { phoneCodeHash: result.phone_code_hash }
  }

  /**
   * Sign in with verification code
   */
  async signIn(code: string): Promise<AuthSuccess> {
    console.log('[TelegramServiceRust] Signing in with code...')
    
    const result = await invoke<AuthSuccess>('telegram_sign_in', {
      code,
    })
    
    console.log('[TelegramServiceRust] Sign in result:', result)
    return result
  }

  /**
   * Sign in with 2FA password
   */
  async signInPassword(password: string): Promise<AuthSuccess> {
    console.log('[TelegramServiceRust] Signing in with 2FA password...')
    
    const result = await invoke<AuthSuccess>('telegram_sign_in_password', {
      password,
    })
    
    console.log('[TelegramServiceRust] 2FA sign in successful')
    return result
  }

  /**
   * Get list of chats/dialogs
   */
  async getDialogs(): Promise<ChatInfo[]> {
    console.log('[TelegramServiceRust] Fetching dialogs...')
    
    const chats = await invoke<ChatInfo[]>('telegram_get_dialogs')
    
    console.log('[TelegramServiceRust] Fetched', chats.length, 'dialogs')
    return chats
  }

  /**
   * Get messages from a chat
   */
  async getMessages(chatId: number, limit: number = 50): Promise<Message[]> {
    console.log('[TelegramServiceRust] Fetching messages for chat:', chatId)
    
    const messages = await invoke<Message[]>('telegram_get_messages', {
      chatId,
      limit,
    })
    
    console.log('[TelegramServiceRust] Fetched', messages.length, 'messages')
    return messages
  }

  /**
   * Send a message to a chat
   */
  async sendMessage(chatId: number, text: string): Promise<void> {
    console.log('[TelegramServiceRust] Sending message to chat:', chatId)
    
    await invoke('telegram_send_message', {
      chatId,
      text,
    })
    
    console.log('[TelegramServiceRust] Message sent successfully')
  }

  /**
   * Download a photo from a message and return as blob URL
   */
  async downloadPhoto(chatId: number, messageId: number): Promise<string> {
    console.log('[TelegramServiceRust] Downloading photo for message:', messageId)
    
    const bytes = await invoke<number[]>('telegram_download_photo', {
      chatId,
      messageId,
    })
    
    console.log('[TelegramServiceRust] Received bytes:', bytes.length, 'first few:', bytes.slice(0, 10))
    
    // Convert array of numbers to Uint8Array
    const uint8Array = new Uint8Array(bytes)
    
    // Create blob from bytes
    const blob = new Blob([uint8Array], { type: 'image/jpeg' })
    
    console.log('[TelegramServiceRust] Blob created, size:', blob.size, 'type:', blob.type)
    
    // Create object URL
    const blobUrl = URL.createObjectURL(blob)
    
    console.log('[TelegramServiceRust] Blob URL created:', blobUrl)
    
    return blobUrl
  }
}

export const telegramServiceRust = new TelegramServiceRust()
