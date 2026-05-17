import React, { useState, useEffect } from 'react'
import { telegramServiceRust } from '../services/telegramServiceRust'

interface MessageBubbleProps {
  message: {
    id: number
    text: string
    senderId: string
    timestamp: Date
    isOutgoing: boolean
    has_photo?: boolean
    photo_id?: string
  }
  chatId: string
  onImageLoaded?: () => void
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, chatId, onImageLoaded }) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoLoading, setPhotoLoading] = useState(false)
  const [photoError, setPhotoError] = useState(false)

  useEffect(() => {
    let isMounted = true
    let blobUrl: string | null = null

    const loadPhoto = async () => {
      if (!message.has_photo) return

      try {
        setPhotoLoading(true)
        setPhotoError(false)
        console.log('[MessageBubble] Loading photo for message:', message.id)

        const url = await telegramServiceRust.downloadPhoto(
          parseInt(chatId),
          message.id
        )

        if (isMounted) {
          blobUrl = url
          setPhotoUrl(url)
          console.log('[MessageBubble] Photo loaded successfully')
        } else {
          // Component unmounted, revoke the URL immediately
          URL.revokeObjectURL(url)
        }
      } catch (err) {
        console.error('[MessageBubble] Failed to load photo:', err)
        if (isMounted) {
          setPhotoError(true)
        }
      } finally {
        if (isMounted) {
          setPhotoLoading(false)
        }
      }
    }

    loadPhoto()

    // Cleanup: revoke blob URL when component unmounts or message changes
    return () => {
      isMounted = false
      if (blobUrl) {
        console.log('[MessageBubble] Revoking blob URL for message:', message.id)
        URL.revokeObjectURL(blobUrl)
      }
    }
  }, [message.id, message.has_photo, chatId])

  return (
    <div className={`flex ${message.isOutgoing ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-md px-4 py-2 rounded-2xl ${
          message.isOutgoing
            ? 'bg-[rgb(var(--color-msg-sent-bg))] text-[rgb(var(--color-msg-sent-text))] rounded-br-sm'
            : 'bg-[rgb(var(--color-msg-received-bg))] text-[rgb(var(--color-msg-received-text))] rounded-bl-sm shadow-sm'
        }`}
      >
        {/* Photo */}
        {message.has_photo && (
          <div className="mb-2">
            {photoLoading && (
              <div className="w-64 h-64 flex items-center justify-center bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse">
                <svg
                  className="w-8 h-8 text-gray-400 dark:text-gray-500 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              </div>
            )}
            {photoError && (
              <div className="w-64 h-32 flex items-center justify-center bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <p className="text-sm text-red-600 dark:text-red-400">Failed to load image</p>
              </div>
            )}
            {photoUrl && !photoLoading && !photoError && (
              <img
                src={photoUrl}
                alt="Photo"
                className="max-w-full rounded-lg"
                style={{ maxHeight: '400px', objectFit: 'contain' }}
                loading="lazy"
                onLoad={() => {
                  console.log('[MessageBubble] Image loaded for message:', message.id)
                  // Notify parent that image has loaded (may need to adjust scroll)
                  onImageLoaded?.()
                }}
              />
            )}
          </div>
        )}

        {/* Text */}
        {message.text && (
          <p className="text-sm whitespace-pre-wrap break-words">{message.text}</p>
        )}

        {/* Timestamp */}
        <p
          className={`text-xs mt-1 ${
            message.isOutgoing ? 'text-blue-100 dark:text-blue-200' : 'text-app-text-tertiary'
          }`}
        >
          {message.timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </div>
    </div>
  )
}
