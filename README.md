# Distraction-Free Telegram Client

A minimalist, distraction-free Telegram desktop application built with Electron, React, and TypeScript.

## Features

✨ **Distraction-Free Interface**
- Complete separation of chat selection and active chat views
- When a chat is open, it's the ONLY thing on screen
- No sidebars, no clutter, just your conversation

🎯 **Core Functionality**
- Telegram authentication (phone, code, 2FA support)
- View recent chats and conversations
- Send and receive messages in real-time
- Clean, minimal UI focused on readability

⌨️ **Keyboard Shortcuts**
- `Esc` - Return to chat list from active chat
- `Enter` - Send message
- `Shift + Enter` - New line in message

## Setup Instructions

### 1. Get Telegram API Credentials

1. Visit [https://my.telegram.org/apps](https://my.telegram.org/apps)
2. Log in with your phone number
3. Create a new application
4. Copy your `api_id` (number) and `api_hash` (string)

### 2. Configure the Application

Open `src/config/telegram.ts` and add your credentials:

```typescript
export const TELEGRAM_CONFIG = {
  apiId: YOUR_API_ID, // Replace with your API ID (number)
  apiHash: 'YOUR_API_HASH', // Replace with your API Hash (string)
  sessionName: 'distraction_free_telegram',
  connectionRetries: 5,
  useWSS: false,
}
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Run the Application

```bash
npm run electron:dev
```

## Project Structure

```
.
├── electron/              # Electron main process
│   ├── main.ts           # Main Electron window
│   └── preload.ts        # Preload script
├── src/
│   ├── components/       # React components
│   │   ├── AuthView.tsx        # Login flow
│   │   ├── ChatListView.tsx    # Chat selection
│   │   └── ActiveChatView.tsx  # Active chat (distraction-free)
│   ├── config/
│   │   └── telegram.ts   # Telegram API configuration
│   ├── services/
│   │   └── telegramService.ts  # Telegram API client
│   ├── store/
│   │   └── useAppStore.ts      # Zustand state management
│   ├── App.tsx           # Main app component
│   ├── main.tsx          # React entry point
│   └── index.css         # Global styles
├── package.json
└── vite.config.ts
```

## Architecture

### State Management (Zustand)

The app uses a single global store with three main views:

1. **Auth View** - Login flow
2. **Chat List View** - Select conversations
3. **Active Chat View** - Focused messaging (DISTRACTION-FREE)

### View Switching

```typescript
// From chat list → active chat
openChat(chat)

// From active chat → chat list
goBackToChatList() // or press ESC
```

### Telegram Integration

The app uses GramJS (Telegram JavaScript library) with:
- StringSession for session persistence
- Full MTProto API support
- Real-time message handling

## Building for Production

```bash
npm run electron:build
```

This will create distributable packages for your platform in the `dist/` directory.

## Security Notes

- Your `api_id` and `api_hash` are sensitive - don't share them
- Session files (`.session`) contain your authentication - keep them private
- This is an unofficial client - use at your own discretion

## Customization

### Styling

The app uses Tailwind CSS. Modify `tailwind.config.js` to customize colors and themes.

### Adding Features

The architecture is designed to be extensible:
- Add new views in `src/components/`
- Add view types to `useAppStore.ts`
- Implement view switching logic in `App.tsx`

## Troubleshooting

### "API ID not set" error
Make sure you've updated `src/config/telegram.ts` with your credentials.

### Connection issues
Try setting `useWSS: true` in `src/config/telegram.ts` if you're behind a firewall.

### Session errors
Delete any `.session` files and log in again.

## License

MIT
