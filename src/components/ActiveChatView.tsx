import React, { useEffect, useState, useRef } from 'react'
import { useAppStore } from '../store/useAppStore'
import { telegramServiceRust } from '../services/telegramServiceRust'
import { MessageBubble } from './MessageBubble'
import { listen, UnlistenFn } from '@tauri-apps/api/event'

export const ActiveChatView: React.FC = () => {
  const { selectedChat, messages, setMessages, addMessage, goBackToChatList } = useAppStore()
  const [loading, setLoading] = useState(true)
  const [messageText, setMessageText] = useState('')
  const [sending, setSending] = useState(false)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [initialLoadComplete, setInitialLoadComplete] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const imageLoadTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Get current user ID on mount - CRITICAL for determining message direction
  useEffect(() => {
    const init = async () => {
      try {
        console.log('[ActiveChatView] Fetching current user ID...')
        const userId = await telegramServiceRust.getMe()
        setCurrentUserId(userId)
        console.log('[ActiveChatView] ✅ Current user ID set:', userId)
      } catch (err) {
        console.error('[ActiveChatView] ❌ Failed to get user ID:', err)
      }
    }
    init()
  }, [])

  useEffect(() => {
    if (selectedChat && currentUserId !== null) {
      loadMessages()
    }
  }, [selectedChat, currentUserId])

  // Listen for real-time new messages
  useEffect(() => {
    if (!selectedChat || currentUserId === null) return

    let unlisten: UnlistenFn | undefined
    const seenMessageIds = new Set<number>()

    const setupListener = async () => {
      console.log('[ActiveChatView] Setting up real-time message listener')
      console.log('[ActiveChatView] Current chat ID:', selectedChat.id, 'Current user ID:', currentUserId)
      
      unlisten = await listen<{ chat_id: number; message: any }>('new-message', (event) => {
        const { chat_id, message } = event.payload
        
        // Only process messages for the currently active chat
        if (chat_id.toString() !== selectedChat.id) {
          return
        }
        
        // Check if we've already processed this message ID
        if (seenMessageIds.has(message.id)) {
          console.log('[ActiveChatView] Already processed message', message.id, 'skipping')
          return
        }
        
        seenMessageIds.add(message.id)
        
        console.log('[ActiveChatView] New message:', {
          message_id: message.id,
          sender_id: message.sender_id,
          current_user_id: currentUserId,
          text: message.text?.substring(0, 30)
        })
        
        const isOutgoing = message.sender_id === currentUserId
        
        const newMessage = {
          id: message.id,
          text: message.text || '',
          senderId: message.sender_id.toString(),
          timestamp: new Date(message.timestamp * 1000),
          isOutgoing,
          has_photo: message.has_photo,
          photo_id: message.photo_id,
        }
        
        addMessage(newMessage)
        
        // Auto-scroll to new message
        setTimeout(() => {
          scrollToBottom()
        }, 100)
      })
      
      console.log('[ActiveChatView] Real-time listener set up')
    }

    setupListener()

    // Cleanup listener when component unmounts or chat changes
    return () => {
      console.log('[ActiveChatView] Cleaning up real-time listener')
      if (unlisten) {
        unlisten()
      }
    }
  }, [selectedChat?.id, currentUserId])

  // Scroll function with configurable behavior
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ 
      behavior, 
      block: 'end',
      inline: 'nearest'
    })
  }

  // Handle image loads - debounced to avoid multiple rapid scrolls
  const handleImageLoaded = () => {
    console.log('[ActiveChatView] Image loaded, adjusting scroll position')
    
    // Clear any existing timeout
    if (imageLoadTimeoutRef.current) {
      clearTimeout(imageLoadTimeoutRef.current)
    }
    
    // Debounce scroll updates when images load
    imageLoadTimeoutRef.current = setTimeout(() => {
      if (!initialLoadComplete) {
        // During initial load, instant scroll
        scrollToBottom('auto')
      } else {
        // After initial load, smooth scroll
        scrollToBottom('smooth')
      }
    }, 150) // Wait 150ms for multiple images to load
  }

  // Initial load: instant scroll to bottom after messages load
  useEffect(() => {
    if (!loading && messages.length > 0 && !initialLoadComplete) {
      console.log('[ActiveChatView] Initial load complete, scrolling to bottom instantly')
      // Use setTimeout to ensure DOM has updated with all messages
      setTimeout(() => {
        scrollToBottom('auto') // Instant scroll on initial load
        setInitialLoadComplete(true)
      }, 0)
    }
  }, [loading, messages.length, initialLoadComplete])

  // Reset initial load flag when chat changes
  useEffect(() => {
    setInitialLoadComplete(false)
  }, [selectedChat?.id])

  // Smooth scroll when new messages arrive after initial load
  useEffect(() => {
    if (initialLoadComplete && messages.length > 0) {
      console.log('[ActiveChatView] New message arrived, smooth scrolling')
      // Delay slightly to allow images to start loading
      setTimeout(() => {
        scrollToBottom('smooth')
      }, 100)
    }
  }, [messages.length, initialLoadComplete])

  const loadMessages = async () => {
    if (!selectedChat) return

    try {
      setLoading(true)
      console.log('[ActiveChatView] Loading messages for chat:', selectedChat.id, selectedChat.title)
      
      const msgs = await telegramServiceRust.getMessages(parseInt(selectedChat.id), 50)
      console.log('[ActiveChatView] Received messages:', msgs.length)
      
      // Determine which messages are outgoing by comparing sender_id with current user ID
      console.log('[ActiveChatView] Processing messages, current user ID:', currentUserId)
      
      const formattedMessages = msgs.map((msg) => {
        const isOutgoing = currentUserId !== null && msg.sender_id === currentUserId
        
        if (msg.has_photo) {
          console.log('[ActiveChatView] Message has photo:', msg.id, 'photo_id:', msg.photo_id)
        }
        
        // Debug the first few messages
        if (msgs.indexOf(msg) < 3 || msgs.indexOf(msg) >= msgs.length - 3) {
          console.log('[ActiveChatView] Message', msg.id, {
            sender_id: msg.sender_id,
            current_user_id: currentUserId,
            isOutgoing,
            text: msg.text?.substring(0, 30)
          })
        }
        
        return {
          id: msg.id,
          text: msg.text || '',
          senderId: msg.sender_id.toString(),
          timestamp: new Date(msg.timestamp * 1000),
          isOutgoing,
          has_photo: msg.has_photo,
          photo_id: msg.photo_id,
        }
      })
      
      setMessages(formattedMessages)
      console.log('[ActiveChatView] Messages loaded successfully')
    } catch (err: any) {
      console.error('[ActiveChatView] Failed to load messages:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!messageText.trim() || !selectedChat || sending) return

    try {
      setSending(true)
      console.log('[ActiveChatView] Sending message to chat:', selectedChat.id)
      
      await telegramServiceRust.sendMessage(parseInt(selectedChat.id), messageText)
      
      // Add the message to the UI optimistically
      const newMessage = {
        id: Date.now(), // Temporary ID
        text: messageText,
        senderId: currentUserId?.toString() || 'me',
        timestamp: new Date(),
        isOutgoing: true,
      }
      
      addMessage(newMessage)
      setMessageText('')
      console.log('[ActiveChatView] Message sent successfully')
    } catch (err: any) {
      console.error('[ActiveChatView] Failed to send message:', err)
      alert('Failed to send message: ' + err)
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Send on Enter, new line on Shift+Enter
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage(e)
    }
  }

  if (!selectedChat) {
    return null
  }

  return (
    <div className="w-screen h-screen flex flex-col bg-app-surface">
      {/* Header - ONLY the back button and chat title - NO THEME TOGGLE */}
      <div className="flex items-center px-4 py-3 border-b border-app-border bg-app-surface">
        <button
          onClick={goBackToChatList}
          className="mr-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-telegram-blue"
          title="Back to chats (Esc)"
        >
          <svg
            className="w-6 h-6 text-app-text-primary"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-telegram-blue to-indigo-500 flex items-center justify-center text-white font-semibold">
            {selectedChat.title.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-semibold text-app-text-primary">{selectedChat.title}</h2>
            <p className="text-xs text-app-text-secondary">{selectedChat.type}</p>
          </div>
        </div>
      </div>

      {/* Messages Area - COMPLETELY FOCUSED */}
      <div className="flex-1 overflow-y-auto px-6 py-4 bg-app-bg">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-telegram-blue"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-app-text-secondary">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message, index) => (
              <MessageBubble
                key={`${message.id}-${index}`}
                message={message}
                chatId={selectedChat.id}
                onImageLoaded={handleImageLoaded}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Message Input - Clean and minimal */}
      <div className="border-t border-app-border bg-app-surface px-6 py-4">
        <form onSubmit={handleSendMessage} className="flex items-end space-x-3">
          <textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 px-4 py-3 border border-app-border bg-app-surface text-app-text-primary placeholder:text-app-text-tertiary rounded-2xl focus:outline-none focus:ring-2 focus:ring-telegram-blue focus:border-transparent resize-none"
            rows={1}
            disabled={sending}
          />
          <button
            type="submit"
            disabled={!messageText.trim() || sending}
            className="px-6 py-3 bg-telegram-blue text-white rounded-2xl font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </form>
        <p className="text-xs text-app-text-tertiary mt-2 text-center">
          Press Enter to send • Shift+Enter for new line • Esc to go back
        </p>
      </div>
    </div>
  )
}
