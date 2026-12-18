import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/noto-sans-kr/400.css'
import '@fontsource/noto-sans-kr/500.css'
import '@fontsource/noto-sans-kr/700.css'
import './index.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { startI18n } from './lib/i18n'

/* The interface language follows the dictionary from the very first paint: landing → auth → app. */
startI18n()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* Nothing in the tree may ever leave a blank white screen behind. */}
    <ErrorBoundary>
      <App />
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
