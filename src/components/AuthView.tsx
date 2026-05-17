import React, { useState, useEffect } from 'react'
import { useAppStore } from '../store/useAppStore'
import { telegramServiceRust } from '../services/telegramServiceRust'

type AuthStep = 'phone' | 'code' | '2fa'

export const AuthView: React.FC = () => {
  const { setCurrentView } = useAppStore()
  
  const [authStep, setAuthStep] = useState<AuthStep>('phone')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [initializing, setInitializing] = useState(true)
  const [error, setError] = useState('')
  const [needs2FA, setNeeds2FA] = useState(false)

  // Initialize on mount and check if already authorized
  useEffect(() => {
    const init = async () => {
      try {
        console.log('=== Initializing Telegram Client (Rust Backend) ===')
        await telegramServiceRust.initialize()
        
        const isAuthorized = await telegramServiceRust.isAuthorized()
        console.log('Already authorized:', isAuthorized)
        
        if (isAuthorized) {
          console.log('User already logged in, redirecting to chat list')
          setCurrentView('chat-list')
        }
      } catch (err: any) {
        console.error('Initialization error:', err)
        setError(`Failed to initialize: ${err}`)
      } finally {
        setInitializing(false)
      }
    }
    
    init()
  }, [setCurrentView])

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    console.log('=== PHONE SUBMIT STARTED (Rust Backend) ===')
    console.log('Phone number:', phoneNumber)
    setError('')
    setLoading(true)

    try {
      console.log('Sending verification code via Rust...')
      await telegramServiceRust.sendCode(phoneNumber)
      
      setAuthStep('code')
      console.log('=== PHONE SUBMIT COMPLETED - Moving to code step ===')
    } catch (err: any) {
      console.error('=== PHONE SUBMIT ERROR ===')
      console.error('Error:', err)
      const errorMessage = err || 'Failed to send verification code'
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    console.log('=== CODE SUBMIT STARTED (Rust Backend) ===')
    setError('')
    setLoading(true)

    try {
      const result = await telegramServiceRust.signIn(phoneCode)
      
      console.log('Sign in successful:', result)
      // Successfully authenticated
      setCurrentView('chat-list')
    } catch (err: any) {
      console.error('Code verification error:', err)
      
      // Check if 2FA is required
      if (err.includes && err.includes('2FA')) {
        console.log('2FA required, switching to password step')
        setNeeds2FA(true)
        setAuthStep('2fa')
      } else {
        setError(err || 'Invalid verification code')
      }
    } finally {
      setLoading(false)
    }
  }

  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    console.log('=== 2FA SUBMIT STARTED (Rust Backend) ===')
    setError('')
    setLoading(true)

    try {
      const result = await telegramServiceRust.signInPassword(password)
      
      console.log('2FA sign in successful:', result)
      setCurrentView('chat-list')
    } catch (err: any) {
      console.error('2FA error:', err)
      setError(err || 'Invalid password')
    } finally {
      setLoading(false)
    }
  }

  if (initializing) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="bg-app-surface rounded-2xl shadow-2xl p-10 w-full max-w-md text-center">
          <h1 className="text-4xl font-bold text-app-text-primary mb-4">
            Distraction-Free Telegram
          </h1>
          <div className="flex justify-center items-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-telegram-blue"></div>
          </div>
          <p className="text-app-text-secondary">Initializing...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="bg-app-surface rounded-2xl shadow-2xl p-10 w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-app-text-primary mb-2">
            Distraction-Free
          </h1>
          <h2 className="text-2xl font-semibold text-telegram-blue">
            Telegram
          </h2>
          <p className="text-xs text-app-text-secondary mt-2">Powered by Rust Backend</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-red-700 dark:text-red-400 text-sm whitespace-pre-line">{error}</p>
          </div>
        )}

        {authStep === 'phone' && (
          <form onSubmit={handlePhoneSubmit}>
            <div className="mb-6">
              <label className="block text-app-text-primary text-sm font-semibold mb-2">
                Phone Number
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1234567890"
                className="w-full px-4 py-3 border border-app-border bg-app-surface text-app-text-primary placeholder:text-app-text-tertiary rounded-lg focus:outline-none focus:ring-2 focus:ring-telegram-blue focus:border-transparent"
                disabled={loading}
                required
              />
              <p className="text-xs text-app-text-secondary mt-2">
                Enter your phone number with country code
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-telegram-blue text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending Code...' : 'Send Verification Code'}
            </button>
          </form>
        )}

        {authStep === 'code' && (
          <form onSubmit={handleCodeSubmit}>
            <div className="mb-6">
              <label className="block text-app-text-primary text-sm font-semibold mb-2">
                Verification Code
              </label>
              <input
                type="text"
                value={phoneCode}
                onChange={(e) => setPhoneCode(e.target.value)}
                placeholder="12345"
                className="w-full px-4 py-3 border border-app-border bg-app-surface text-app-text-primary placeholder:text-app-text-tertiary rounded-lg focus:outline-none focus:ring-2 focus:ring-telegram-blue focus:border-transparent text-center text-2xl tracking-widest"
                disabled={loading}
                required
              />
              <p className="text-xs text-app-text-secondary mt-2">
                Enter the code sent to {phoneNumber}
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-telegram-blue text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Verifying...' : 'Verify Code'}
            </button>
          </form>
        )}

        {authStep === '2fa' && (
          <form onSubmit={handle2FASubmit}>
            <div className="mb-6">
              <label className="block text-app-text-primary text-sm font-semibold mb-2">
                Two-Factor Authentication
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-3 border border-app-border bg-app-surface text-app-text-primary placeholder:text-app-text-tertiary rounded-lg focus:outline-none focus:ring-2 focus:ring-telegram-blue focus:border-transparent"
                disabled={loading}
                required
              />
              <p className="text-xs text-app-text-secondary mt-2">
                Your account has 2FA enabled
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-telegram-blue text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Verifying...' : 'Sign In'}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <p className="text-xs text-app-text-tertiary">
            By signing in, you agree to use this unofficial client at your own risk
          </p>
        </div>
      </div>
    </div>
  )
}
