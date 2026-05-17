import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'light' | 'dark' | 'system'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
  isDark: boolean
}

// Function to get the actual theme considering system preference
const getEffectiveTheme = (theme: Theme): 'light' | 'dark' => {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return theme
}

// Apply initial theme immediately (before React renders)
if (typeof window !== 'undefined') {
  const stored = localStorage.getItem('theme-storage')
  if (stored) {
    try {
      const { state } = JSON.parse(stored)
      const effectiveTheme = getEffectiveTheme(state.theme)
      if (effectiveTheme === 'dark') {
        document.documentElement.classList.add('dark')
      }
    } catch (e) {
      // Ignore parse errors
    }
  }
}

export const useTheme = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      isDark: getEffectiveTheme('system') === 'dark',
      
      setTheme: (theme: Theme) => {
        console.log('[Theme] Setting theme to:', theme)
        const effectiveTheme = getEffectiveTheme(theme)
        const isDark = effectiveTheme === 'dark'
        console.log('[Theme] Effective theme:', effectiveTheme, 'isDark:', isDark)
        
        // Update document class
        if (isDark) {
          document.documentElement.classList.add('dark')
        } else {
          document.documentElement.classList.remove('dark')
        }
        
        set({ theme, isDark })
      },
    }),
    {
      name: 'theme-storage',
      onRehydrateStorage: () => (state) => {
        console.log('[Theme] Rehydrating, state:', state)
        // Apply theme immediately after rehydration
        if (state) {
          const effectiveTheme = getEffectiveTheme(state.theme)
          console.log('[Theme] Applying theme on rehydrate:', effectiveTheme)
          if (effectiveTheme === 'dark') {
            document.documentElement.classList.add('dark')
          } else {
            document.documentElement.classList.remove('dark')
          }
        }
      },
    }
  )
)

// Listen for system theme changes
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    const { theme, setTheme } = useTheme.getState()
    if (theme === 'system') {
      setTheme('system') // Trigger update
    }
  })
}
