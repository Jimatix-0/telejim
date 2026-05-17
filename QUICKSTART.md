# 🚀 Quick Start Guide

## Prerequisites
- Node.js 18+ installed
- Telegram account
- API credentials from https://my.telegram.org/apps

## Get Started in 3 Steps

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Add Your Telegram API Credentials
Edit `src/config/telegram.ts`:
```typescript
export const TELEGRAM_CONFIG = {
  apiId: YOUR_API_ID,      // ← Replace with your number
  apiHash: 'YOUR_API_HASH', // ← Replace with your string
  // ... rest stays the same
}
```

### Step 3: Run the App
```bash
npm run electron:dev
```

## First Login
1. Enter your phone number (with country code, e.g., +1234567890)
2. Enter the verification code sent to Telegram
3. If you have 2FA enabled, enter your password
4. You're in! 🎉

## Using the App

### Navigation
- Click on any chat to open it (full-screen, distraction-free)
- Press `ESC` or click the back button to return to chat list
- Press `Enter` to send a message
- Press `Shift+Enter` for a new line

### The Distraction-Free Experience
When you open a chat, you'll see:
- ✅ The conversation
- ✅ A back button
- ✅ Message input
- ❌ NO sidebars
- ❌ NO other chats visible
- ❌ NO distractions

This is exactly what you wanted - complete focus on one conversation at a time!
