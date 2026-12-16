import { Component, type ErrorInfo, type ReactNode } from 'react'

/**
 * The last line of defence against a white screen.
 *
 * A runtime error anywhere in the tree lands here instead of blanking the app: the person sees a
 * plain Uzbek card with two honest ways out (reload, or open the landing page), and the crash is kept
 * in `sessionStorage` so a reload that fails again shows the same message rather than looping.
 * The app's own data is untouched — progress lives in localStorage and on the server.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; detail: string }> {
  state = { failed: false, detail: '' }

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, detail: error instanceof Error ? error.message : String(error ?? '') }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    try {
      sessionStorage.setItem(
        'iqra.lastCrash',
        JSON.stringify({
          at: new Date().toISOString(),
          message: error instanceof Error ? error.message : String(error ?? ''),
          stack: error instanceof Error ? String(error.stack ?? '').slice(0, 1500) : '',
          component: String(info.componentStack ?? '').slice(0, 1500),
        }),
      )
    } catch {
      /* storage may be closed; the screen still shows */
    }
  }

  private reload = () => {
    // A hard reload is the cure for a stale bundle after a deploy; the cache is rebuilt on load.
    try {
      void navigator.serviceWorker?.getRegistrations?.().then((regs) => regs.forEach((r) => r.update()))
    } catch {
      /* no service worker: nothing to update */
    }
    window.location.reload()
  }

  private goHome = () => {
    try {
      window.location.assign('/')
    } catch {
      window.location.reload()
    }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid min-h-[100dvh] w-full place-items-center bg-canvas px-6 py-10" data-testid="error-boundary">
        <div className="w-full max-w-[430px] rounded-[22px] border border-hairline bg-card p-6 text-center shadow-lift">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-badSoft text-[24px] font-black text-bad">
            !
          </div>
          <h1 className="t-title mt-4">Nimadir xato ketdi</h1>
          <p className="t-secondary mt-2 text-ink2">
            Sahifani yuklashda kutilmagan xatolik bo‘ldi. O‘quv progress va hisobingiz saqlangan —
            qayta yuklasangiz, o‘sha joydan davom etasiz.
          </p>

          <div className="mt-5 space-y-2">
            <button type="button" onClick={this.reload} className="btn-primary tap h-12 justify-center text-[15px]" data-testid="error-reload">
              Qayta yuklash
            </button>
            <button type="button" onClick={this.goHome} className="btn-quiet tap h-11 w-full justify-center text-[14px]" data-testid="error-home">
              Bosh sahifaga qaytish
            </button>
          </div>

          <p className="t-caption mt-4 text-ink3">
            Xatolik davom etsa, Aloqa orqali yozing — qurilma va brauzer nomini qo‘shing.
          </p>
          {this.state.detail && (
            <details className="mt-3 text-left">
              <summary className="t-caption cursor-pointer text-ink3">Texnik ma’lumot</summary>
              <pre className="mt-1.5 max-h-32 overflow-auto rounded-[10px] bg-inset p-2 text-[10px] leading-[14px] text-ink3">
                {this.state.detail}
              </pre>
            </details>
          )}
        </div>
      </div>
    )
  }
}
