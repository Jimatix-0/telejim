import React, { useEffect, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { telegramServiceRust } from '../services/telegramServiceRust'
import { ThemeToggle } from './ThemeToggle'

export const ChatListView: React.FC = () => {
  const { user, chats, setChats, openChat, logout } = useAppStore()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadChats()
  }, [])

  const loadChats = async () => {
    try {
      setLoading(true)
      setError('')
      
      console.log('[ChatListView] Loading chats via Rust backend...')
      const dialogs = await telegramServiceRust.getDialogs()
      console.log('[ChatListView] Received dialogs:', dialogs)
      
      const chatList = dialogs.map((dialog) => {
        return {
          id: dialog.id.toString(),
          title: dialog.title,
          type: 'private' as const, // We'll determine this later
          entity: null,
          lastMessage: dialog.last_message || '',
          unreadCount: 0, // Not implemented yet
        }
      })
      
      setChats(chatList)
      console.log('[ChatListView] Chats loaded successfully:', chatList.length)
    } catch (err: any) {
      console.error('[ChatListView] Error loading chats:', err)
      setError(err || 'Failed to load chats')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    // TODO: Implement logout in Rust backend
    logout()
  }

  if (loading) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-app-bg">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-telegram-blue mx-auto mb-4"></div>
          <p className="text-app-text-secondary">Loading your chats...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-app-bg">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
          <button
            onClick={loadChats}
            className="px-6 py-2 bg-telegram-blue text-white rounded-lg hover:bg-blue-600"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-screen h-screen flex flex-col bg-app-surface">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-app-border bg-app-surface">
        <div>
          <h1 className="text-2xl font-bold text-app-text-primary">Chats</h1>
          <p className="text-sm text-app-text-secondary">
            {user?.firstName} {user?.lastName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-sm text-app-text-secondary hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto bg-app-bg">
        {chats.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-app-text-secondary">No chats found</p>
          </div>
        ) : (
          <div className="divide-y divide-app-border">
            {chats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => openChat(chat)}
                className="w-full px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center space-x-4 text-left focus:outline-none focus:bg-gray-100 dark:focus:bg-gray-700"
              >
                {/* Avatar */}
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-telegram-blue to-indigo-500 flex items-center justify-center text-white font-semibold text-lg">
                    {chat.title.charAt(0).toUpperCase()}
                  </div>
                </div>

                {/* Chat Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-app-text-primary truncate">
                      {chat.title}
                    </h3>
                    {chat.unreadCount > 0 && (
                      <span className="ml-2 px-2 py-1 text-xs font-semibold text-white bg-telegram-blue rounded-full">
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-app-text-secondary truncate">
                    {chat.lastMessage || 'No messages yet'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
