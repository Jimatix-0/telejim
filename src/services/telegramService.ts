import { TelegramClient } from 'telegram'
import { StringSession } from 'telegram/sessions'
import { Api } from 'telegram/tl'
import { ConnectionTCPObfuscated } from 'telegram/network/connection'
import { TELEGRAM_CONFIG } from '../config/telegram'

// CRITICAL: Prevent GramJS from using WebSocket in Tauri
// Override global WebSocket to force HTTP transport
const OriginalWebSocket = (window as any).WebSocket
;(window as any).WebSocket = class FakeWebSocket {
  constructor(url: string) {
    console.error('[WebSocket Override] Blocked WebSocket connection to:', url)
    throw new Error('WebSocket is disabled in this environment. Use HTTP transport.')
  }
}

let savedSession = ''

export class TelegramService {
  private client: TelegramClient | null = null

  async initialize(): Promise<TelegramClient> {
    console.log('[TelegramService] Initializing client...')
    console.log('[TelegramService] Saved session:', savedSession ? 'EXISTS' : 'EMPTY')
    console.log('[TelegramService] API ID:', TELEGRAM_CONFIG.apiId)
    console.log('[TelegramService] API Hash:', TELEGRAM_CONFIG.apiHash.substring(0, 8) + '...')
    
    const session = new StringSession(savedSession)
    
    this.client = new TelegramClient(
      session,
      TELEGRAM_CONFIG.apiId,
      TELEGRAM_CONFIG.apiHash,
      {
        connectionRetries: TELEGRAM_CONFIG.connectionRetries,
        useWSS: false, // Never use WebSocket
        connection: ConnectionTCPObfuscated, // Use TCP connection instead of WebSocket
      }
    )

    console.log('[TelegramService] Client created successfully')
    return this.client
  }

  async login(phoneNumber: string): Promise<{ phoneCodeHash: string }> {
    console.log('[TelegramService] Login called with phone:', phoneNumber)
    
    if (!this.client) {
      console.error('[TelegramService] Client not initialized!')
      throw new Error('Client not initialized')
    }

    console.log('[TelegramService] Connecting to Telegram...')
    await this.client.connect()
    console.log('[TelegramService] Connected successfully')
    
    console.log('[TelegramService] Sending verification code...')
    const { phoneCodeHash } = await this.client.sendCode(
      {
        apiId: TELEGRAM_CONFIG.apiId,
        apiHash: TELEGRAM_CONFIG.apiHash,
      },
      phoneNumber
    )

    console.log('[TelegramService] Code sent! Hash:', phoneCodeHash.substring(0, 10) + '...')
    return { phoneCodeHash }
  }

  async verifyCode(
    phoneNumber: string,
    phoneCode: string,
    phoneCodeHash: string
  ): Promise<boolean> {
    if (!this.client) throw new Error('Client not initialized')

    try {
      await this.client.invoke(
        new Api.auth.SignIn({
          phoneNumber,
          phoneCodeHash,
          phoneCode,
        })
      )

      // Save session for persistence
      savedSession = this.client.session.save() as unknown as string
      return true
    } catch (error: any) {
      if (error.errorMessage === 'SESSION_PASSWORD_NEEDED') {
        return false // Indicates 2FA is required
      }
      throw error
    }
  }

  async verify2FA(password: string): Promise<void> {
    if (!this.client) throw new Error('Client not initialized')

    await this.client.invoke(
      new Api.auth.CheckPassword({
        password: await this.client.computeCheck(password),
      })
    )

    savedSession = this.client.session.save() as unknown as string
  }

  async getCurrentUser(): Promise<Api.User> {
    if (!this.client) throw new Error('Client not initialized')

    const me = await this.client.getMe() as Api.User
    return me
  }

  async getDialogs(limit: number = 50): Promise<Api.Dialog[]> {
    if (!this.client) throw new Error('Client not initialized')

    const result = await this.client.getDialogs({ limit })
    return result as unknown as Api.Dialog[]
  }

  async getMessages(peer: Api.TypeInputPeer, limit: number = 50): Promise<Api.Message[]> {
    if (!this.client) throw new Error('Client not initialized')

    const messages = await this.client.getMessages(peer, { limit })
    return messages as Api.Message[]
  }

  async sendMessage(peer: Api.TypeInputPeer, message: string): Promise<Api.Message> {
    if (!this.client) throw new Error('Client not initialized')

    const result = await this.client.sendMessage(peer, { message })
    return result as unknown as Api.Message
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.disconnect()
      this.client = null
    }
  }

  getClient(): TelegramClient | null {
    return this.client
  }
}

export const telegramService = new TelegramService()
