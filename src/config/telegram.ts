// Telegram API Configuration
// Get your API credentials from: https://my.telegram.org/apps

export const TELEGRAM_CONFIG = {
  // IMPORTANT: Replace these with your actual API credentials
  apiId: 32387770, // Your API ID (number)
  apiHash: '1d8e926bd037bf37d275e79d4f108f37', // Your API Hash (string)
  
  // Session configuration
  sessionName: 'distraction_free_telegram',
  
  // Connection settings - Use HTTP transport for Tauri compatibility
  connectionRetries: 5,
  useWSS: false, // Don't use WebSocket Secure
  baseLogger: 'none' as const,
}

// Validation
export function validateTelegramConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  
  if (!TELEGRAM_CONFIG.apiId || TELEGRAM_CONFIG.apiId === 0) {
    errors.push('API ID is not set. Please add your API ID to src/config/telegram.ts')
  }
  
  if (!TELEGRAM_CONFIG.apiHash || TELEGRAM_CONFIG.apiHash === '') {
    errors.push('API Hash is not set. Please add your API Hash to src/config/telegram.ts')
  }
  
  return {
    valid: errors.length === 0,
    errors
  }
}
