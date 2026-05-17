import React, { useEffect } from 'react'

import { useAppStore } from './store/useAppStore'
import { useTheme } from './hooks/useTheme'
import { AuthView } from './components/AuthView'
import { ChatListView } from './components/ChatListView'
import { ActiveChatView } from './components/ActiveChatView'

function App() {
  const currentView = useAppStore((state) => state.currentView)
  const { setTheme, theme } = useTheme()
  
  // Initialize theme on app start
  useEffect(() => {
    console.log('Initializing theme:', theme)
    setTheme(theme) // This will apply the theme based on stored preference or system preference
  }, [])
  
  console.log('App rendering, current view:', currentView)

  // CRITICAL: Only render ONE view at a time - no sidebars, no overlays
  return (
    <div className="app" style={{ width: '100vw', height: '100vh' }}>
      {currentView === 'auth' && <AuthView />}
      {currentView === 'chat-list' && <ChatListView />}
      {currentView === 'active-chat' && <ActiveChatView />}
    </div>
  )
}

export default App
