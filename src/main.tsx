import React from 'react'
import ReactDOM from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import '@fontsource-variable/inter'
import '@fontsource/noto-sans-kr/400.css'
import '@fontsource/noto-sans-kr/500.css'
import '@fontsource/noto-sans-kr/700.css'
import './index.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { bootCloud } from './lib/api'
import { startI18n } from './lib/i18n'

/* The interface language follows the dictionary from the very first paint: landing → auth → app. */
startI18n()

/* Start the saved-session check before the first React render, so a returning learner's first React
   frame is the same centered 44px logo + «Hisob tekshirilmoqda…» screen as the static #splash —
   no Landing flash and no layout jump between the HTML shell and React. Telegram return keeps its
   own boot order inside App (redeem ?tg_login first, then bootCloud). */
try {
  const params = new URL(window.location.href).searchParams
  if (!params.has('tg_login') && !params.has('tg_open')) void bootCloud()
} catch {
  void bootCloud()
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* Nothing in the tree may ever leave a blank white screen behind. */}
    <ErrorBoundary>
      {/* v16 · A-09: every motion animation follows the OS «reduce motion» setting */}
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </ErrorBoundary>
  </React.StrictMode>,
)

// The installable PWA: the service worker caches the shell so Chrome/Edge/Android fire
// `beforeinstallprompt` and the app opens from the home screen without a connection.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}
