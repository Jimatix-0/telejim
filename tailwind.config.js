/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Enable class-based dark mode
  theme: {
    extend: {
      colors: {
        'telegram-blue': '#0088cc',
        // Semantic color tokens for theming - using rgb() function
        'app-bg': 'rgb(var(--color-app-bg) / <alpha-value>)',
        'app-surface': 'rgb(var(--color-app-surface) / <alpha-value>)',
        'app-border': 'rgb(var(--color-app-border) / <alpha-value>)',
        'app-text-primary': 'rgb(var(--color-text-primary) / <alpha-value>)',
        'app-text-secondary': 'rgb(var(--color-text-secondary) / <alpha-value>)',
        'app-text-tertiary': 'rgb(var(--color-text-tertiary) / <alpha-value>)',
        'msg-sent-bg': 'rgb(var(--color-msg-sent-bg) / <alpha-value>)',
        'msg-sent-text': 'rgb(var(--color-msg-sent-text) / <alpha-value>)',
        'msg-received-bg': 'rgb(var(--color-msg-received-bg) / <alpha-value>)',
        'msg-received-text': 'rgb(var(--color-msg-received-text) / <alpha-value>)',
      },
    },
  },
  plugins: [],
}
