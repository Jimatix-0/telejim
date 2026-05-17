import { create } from 'zustand'
import { TelegramClient } from 'telegram'
import { Api } from 'telegram/tl'

export type ViewType = 'auth' | 'chat-list' | 'active-chat'

interface User {
  id: string
  firstName: string
  lastName?: string
  username?: string
  phone: string
}

interface Chat {
  id: string
  title: string
  type: 'private' | 'group' | 'channel'
  photo?: string
  lastMessage?: string
  unreadCount?: number
  entity: Api.User | Api.Chat | Api.Channel
}

interface Message {
  id: number
  text: string
  senderId: string
  timestamp: Date
  isOutgoing: boolean
}

interface AppState {
  // View state
  currentView: ViewType
  setCurrentView: (view: ViewType) => void
  
  // Telegram client
  client: TelegramClient | null
  setClient: (client: TelegramClient | null) => void
  
  // User
  user: User | null
  setUser: (user: User | null) => void
  
  // Chats
  chats: Chat[]
  setChats: (chats: Chat[]) => void
  selectedChat: Chat | null
  setSelectedChat: (chat: Chat | null) => void
  
  // Messages
  messages: Message[]
  setMessages: (messages: Message[]) => void
  addMessage: (message: Message) => void
  
  // Actions
  openChat: (chat: Chat) => void
  goBackToChatList: () => void
  logout: () => void
}

export const useAppStore = create<AppState>((set) => ({
  // Initial state
  currentView: 'auth',
  client: null,
  user: null,
  chats: [],
  selectedChat: null,
  messages: [],
  
  // View setters
  setCurrentView: (view) => set({ currentView: view }),
  
  // Client setters
  setClient: (client) => set({ client }),
  
  // User setters
  setUser: (user) => set({ user }),
  
  // Chat setters
  setChats: (chats) => set({ chats }),
  setSelectedChat: (chat) => set({ selectedChat: chat }),
  
  // Message setters
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ 
    messages: [...state.messages, message] 
  })),
  
  // Actions
  openChat: (chat) => set({ 
    selectedChat: chat, 
    currentView: 'active-chat',
    messages: [] // Clear messages when switching chats
  }),
  
  goBackToChatList: () => set({ 
    currentView: 'chat-list',
    selectedChat: null,
    messages: []
  }),
  
  logout: () => set({
    currentView: 'auth',
    client: null,
    user: null,
    chats: [],
    selectedChat: null,
    messages: []
  }),
}))
