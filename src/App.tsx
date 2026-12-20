import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Moon, Settings as SettingsIcon, Sun, Volume2, VolumeX, Zap } from 'lucide-react'
import { TabBar, type Tab } from './components/TabBar'
import { Sidebar } from './components/Sidebar'
import { Bugun } from './screens/Bugun'
import { Mashq } from './screens/Mashq'
import { Sinov } from './screens/Sinov'
import { Natija } from './screens/Natija'
import { Jamoa } from './screens/Jamoa'
import { Sozlar } from './screens/Sozlar'
import { Grammatika } from './screens/Grammatika'
import { Oqish } from './screens/Oqish'
import { Library } from './screens/Library'
import { BookReader } from './screens/BookReader'
import { Gapirish } from './screens/Gapirish'
import { Xatolar } from './screens/Xatolar'
import { Materiallar } from './screens/Materiallar'
import { Boshlash } from './screens/Boshlash'
import { DailySheet } from './screens/DailySheet'
import { Suhbat } from './screens/Suhbat'
import { CertificateVerify } from './screens/CertificateVerify'
import { VideoSheet } from './components/VideoSheet'
import { AgentButton, AgentSheet } from './components/AgentSheet'
import { MiniPlayer } from './components/MiniPlayer'
import { StudioPlayer } from './components/StudioPlayer'
import { VideoStudio } from './components/VideoStudio'
import { AudioStudio } from './screens/AudioStudio'
import { MicroTracks } from './screens/MicroTracks'
import { WritingCoach } from './screens/WritingCoach'
import { TypingSprint } from './screens/TypingSprint'
import { studioPlayer as studioDock, useStudioPlayer } from './lib/studioPlayer'
import { useAudioStudio } from './lib/audioStudio'
import { AuthGate } from './screens/Auth'
import { Landing } from './screens/Landing'
import { Onboarding } from './screens/Onboarding'
import { Settings } from './screens/Settings'
import { KiipLogo } from './components/KiipLogo'
import { StreakXp } from './components/Lesson'
import { HintToast } from './components/Hint'
import { cx, IconSwap } from './components/ui'
import { RESUME_LABEL, type StepRoute } from './lib/plans'
import { videoFor } from './data/videos'
import { warmVoices } from './lib/speech'
import { bootCloud, cloudAvailable, completeTelegramLogin, completeTelegramOpen, takeTelegramLoginFromUrl, takeTelegramOpenFromUrl, useCloud } from './lib/api'
import { actions, useApp, streakDays, type Tier } from './lib/store'
import { usePlayer } from './lib/player'
import { initTheme, useTheme } from './lib/theme'
import { useAudio } from './lib/audio'
import { captureRefFromUrl } from './lib/ref'
import { pick } from './lib/i18n'

type Overlay = StepRoute | 'print' | null

const TRANSITION = { duration: 0.24, ease: [0, 0, 1, 0] as const }

const SCREEN: Record<Tab, string> = {
  bugun: 'Bugun',
  mashq: 'Mashq',
  sinov: 'Sinov',
  jamoa: 'Jamoa',
  natija: 'Natija',
}

export default function App() {
  const cloud = useCloud()
  const s = useApp()
  const [tab, setTab] = useState<Tab>('bugun')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [overlayRef, setOverlayRef] = useState<string | null>(null)
  const [agentOpen, setAgentOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [retake, setRetake] = useState(false)
  const [certClosed, setCertClosed] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authSignup, setAuthSignup] = useState(false)
  // v21 · the Reader remembers when it was opened from the Library so Back returns to the shelf.
  const [readerFromLibrary, setReaderFromLibrary] = useState(false)
  const playerState = usePlayer()
  const dock = useStudioPlayer()
  const audioState = useAudioStudio()
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    initTheme()
    warmVoices()
    // An invite link (?ref=…) is remembered before the account exists; sign-in hands it to the server.
    captureRefFromUrl()
    // v15 · iPhone Telegram return: the «Iqra'ga qaytish» button opens /?tg_login=<code>. Redeem the code
    // right here (the original polling tab or this tab — whichever comes first) and enter the app.
    const tgLogin = takeTelegramLoginFromUrl()
    const tgOpen = tgLogin ? '' : takeTelegramOpenFromUrl()
    if (tgLogin) {
      void completeTelegramLogin(tgLogin)
        .catch(() => false)
        .then(() => {
          void bootCloud()
        })
    } else if (tgOpen) {
      // v18 · Telegram bot «🌐 Iqra'ni ochish» — signed /?tg_open=<token> signs this window in directly.
      void completeTelegramOpen(tgOpen)
        .catch(() => false)
        .then(() => {
          void bootCloud()
        })
    } else {
      void bootCloud()
    }
    // v16 · returning from a Google / Kakao link redirect (?linked=google): land in Settings → Linked accounts
    try {
      if (new URL(window.location.href).searchParams.has('linked')) setSettingsOpen(true)
    } catch {
      /* no url to read */
    }
  }, [])

  // After a successful sign-in (or a sign-out from a signed-in session) the next logged-out visit
  // starts at the landing page again.
  useEffect(() => {
    if (['signedIn', 'syncing', 'synced'].includes(cloud.status)) setAuthOpen(false)
  }, [cloud.status])

  // The account's placement result fills in the stage and the daily goal on this device — once per
  // placement change, so a goal the learner picks later in Settings is never snapped back (#10927).
  const adoptedPlacementAt = useRef<number | null>(null)
  useEffect(() => {
    const p = cloud.placement
    if (!p) {
      adoptedPlacementAt.current = null
      return
    }
    const stamp = Number((p as { updatedAt?: number }).updatedAt ?? 0) || 1
    if (adoptedPlacementAt.current === stamp) return
    adoptedPlacementAt.current = stamp
    if (s.stage !== p.stage || s.tier !== (p.tier as Tier)) actions.adoptPlacement(p.stage, (p.tier as Tier) ?? 'core')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.placement])

  const open = (r: StepRoute | 'print', ref?: string) => {
    setOverlayRef(ref ?? null)
    if (r === 'sinov') {
      setTab('sinov')
      actions.setResume({ route: 'sinov', ...RESUME_LABEL.sinov })
      return
    }
    const label = RESUME_LABEL[r]
    if (label && r !== 'suhbat') actions.setResume({ route: r, ...label })
    setOverlay(r)
  }

  const goTab = (t: Tab) => {
    setTab(t)
    setOverlay(null)
    // A new tab opens at its own top, never at the scroll position of the last one.
    document.getElementById('main')?.scrollTo({ top: 0 })
  }

  const close = () => {
    setOverlay(null)
    setOverlayRef(null)
  }

  /* ── a scanned certificate QR: public, no gate in front of it ───────────── */

  const certId = (() => {
    try {
      return new URL(window.location.href).searchParams.get('cert')
    } catch {
      return null
    }
  })()

  if (certId && !certClosed) {
    return (
      <CertificateVerify
        id={certId}
        onEnter={() => {
          try {
            const url = new URL(window.location.href)
            url.searchParams.delete('cert')
            window.history.replaceState(null, '', url.toString())
          } catch {
            /* nothing to clean */
          }
          setCertClosed(true)
        }}
      />
    )
  }

  /* ── the gate ───────────────────────────────────────────────────────────── */

  const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)
  const needsAuth = cloudAvailable && !signedIn && cloud.status !== 'guest'
  const checking = cloudAvailable && cloud.status === 'checking'
  const needsPlacement =
    (signedIn || cloud.status === 'guest' || !cloudAvailable) &&
    s.stage === null &&
    !cloud.placement &&
    !retake

  if (checking && !signedIn) {
    return (
      <div className="appframe items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <KiipLogo size={44} />
          <p className="t-secondary text-ink2">Hisob tekshirilmoqda…</p>
        </div>
      </div>
    )
  }

  if (needsAuth) {
    if (!authOpen) {
      return (
        <Landing
          onStart={(mode) => {
            setAuthSignup(mode === 'signup')
            setAuthOpen(true)
          }}
        />
      )
    }
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas" data-testid="auth-host">
        <AuthGate initialSignup={authSignup} onBack={() => setAuthOpen(false)} />
      </div>
    )
  }

  /* ── onboarding / placement: its own full-screen view, never a sibling of the shell ──────
     The placement test (and its result screen with the daily-goal picker) owns the whole viewport.
     Rendering it inside the app's flex row made the result view share the row with Bugun — a 2-column
     split on a 390 px phone after account deletion + fresh sign-up. It now replaces the shell. */
  if (needsPlacement || retake) {
    return (
      <div className="fixed inset-0 z-[70] flex justify-center bg-canvas" data-testid="onboarding-host">
        <div className="relative flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden bg-canvas md:border-x md:border-hairline">
          <Onboarding
            key={retake ? 'retake' : 'signup'}
            mode={retake ? 'retake' : 'signup'}
            onCancel={retake ? () => setRetake(false) : undefined}
            onDone={() => {
              setRetake(false)
              setSettingsOpen(false)
            }}
          />
        </div>
        <HintToast />
      </div>
    )
  }

  const video = videoFor('c2-9')
  const chromeHidden = false
  const audioOpen = audioState.visible || overlay === 'audio'
  const playerHidden = Boolean(overlay) || agentOpen || settingsOpen || chromeHidden || tab === 'sinov' || audioState.visible
  const credits = cloud.credits

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-canvas">
      <Sidebar
        tab={tab}
        onChange={goTab}
        onOpenAgent={() => setAgentOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        streak={streakDays(s)}
        xp={s.xp}
        credits={credits}
        name={cloud.name}
        handle={cloud.handle}
        stage={s.stage}
      />

      <div className="relative flex w-full min-w-0 max-w-full flex-1 flex-col overflow-hidden">
        {/* fixed top bar — the phone's frame; the desktop rail carries the same controls */}
        <header
          className="relative z-20 flex min-h-12 shrink-0 items-center gap-2 border-b border-hairline/70 bg-canvas px-4 md:hidden"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <span className="shrink-0">
            <KiipLogo size={20} />
          </span>
          <span className="shrink-0 text-[15px] font-extrabold leading-none tracking-[-0.02em]">Iqra</span>
          <span className="t-caption hidden min-w-0 flex-1 truncate font-semibold tracking-[0.01em] text-ink3 min-[500px]:inline">Koreys tili · KIIP &amp; TOPIK</span>
          <span className="min-w-0 flex-1 min-[500px]:hidden" aria-hidden />
          <span className="flex shrink-0 items-center gap-1.5">
            {credits && (
              <span
                className="chip-grey num hidden shrink-0 min-[330px]:inline-flex"
                title={credits.unlimited ? 'Shaxsiy API kalit — cheksiz' : 'Bugungi AI kredit'}
                data-testid="credits-badge"
              >
                <Zap size={10} className="text-accent" />
                {credits.unlimited ? '∞' : credits.remaining}
              </span>
            )}
            <span className="shrink-0">
              <StreakXp streak={streakDays(s)} xp={s.xp} />
            </span>
            {/* v12.1 (#8767) — 1-tap Day / Night toggle beside the gear (mobile header) */}
            <button
              type="button"
              onClick={(e) => setTheme(theme === 'dark' ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
              data-wipe
              aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
              data-testid="app-theme-toggle"
              className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
            >
              <IconSwap
                show={theme === 'dark'}
                size={18}
                on={<Sun size={18} />}
                off={<Moon size={18} />}
              />
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              aria-label="Sozlamalar"
              data-testid="open-settings"
              className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
            >
              <SettingsIcon size={18} />
            </button>
          </span>
        </header>

        {/* v12.1 (#8767) — pinned Day / Night toggle at the top-right of the main area (desktop) */}
        <button
          type="button"
          onClick={(e) => setTheme(theme === 'dark' ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
          data-wipe
          aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
          data-testid="app-theme-toggle-desktop"
          className="tap absolute right-3 top-2 z-30 hidden h-11 w-11 place-items-center rounded-full border border-hairline bg-card/90 text-ink2 shadow-lift backdrop-blur md:grid"
        >
          <IconSwap show={theme === 'dark'} size={17} on={<Sun size={17} />} off={<Moon size={17} />} />
        </button>

        <main id="main" className="appscroll w-full min-w-0 max-w-full overflow-x-clip">
          <div className="mx-auto w-full min-w-0 max-w-5xl md:pr-12 lg:max-w-6xl">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION}
                className="min-h-full"
              >
                {tab === 'bugun' && <Bugun open={open} goNatija={() => goTab('natija')} onOpenSettings={() => setSettingsOpen(true)} onOpenJamoa={() => goTab('jamoa')} />}
                {tab === 'mashq' && <Mashq open={open} />}
                {tab === 'sinov' && <Sinov onDone={() => goTab('natija')} onReview={open} />}
                {tab === 'jamoa' && <Jamoa />}
                {tab === 'natija' && <Natija open={open} onOpenSettings={() => setSettingsOpen(true)} />}
              </motion.div>
            </AnimatePresence>

            <p className="no-print px-6 pb-[calc(env(safe-area-inset-bottom)+104px)] pt-2 text-center text-[10px] leading-[15px] text-ink3 md:pb-10">
              {pick('Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi · Rasmiy imtihon: socinet.go.kr · topik.go.kr', 'Iqra — Korean, KIIP and TOPIK learning platform · Official exam: socinet.go.kr · topik.go.kr')}
            </p>
          </div>
        </main>
      </div>

      {!chromeHidden && <TabBar tab={tab} onChange={goTab} />}
      <MiniPlayer hidden={playerHidden || audioOpen} />
      {/* the Video Studio dock bar outlives every tab; the single iframe stays mounted inside VideoStudio */}
      <StudioPlayer />
      {(dock.screen || dock.video) && (
        <VideoStudio
          initialTrack={dock.screen ?? undefined}
          onBack={() => {
            studioDock.minimize()
            studioDock.closeScreen()
          }}
        />
      )}

      <AgentButton
        hidden={Boolean(overlay) || agentOpen || settingsOpen || chromeHidden || tab === 'sinov' || (playerState.visible && !playerHidden)}
        onOpen={() => setAgentOpen(true)}
      />
      <AgentSheet
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        screen={SCREEN[tab]}
        active={{ unit: 'c2-9', videoTitle: video?.title }}
      />

      {overlay === 'sozlar' && <Sozlar onBack={close} />}
      {overlay === 'grammatika' && <Grammatika onBack={close} onDone={close} />}
      {overlay === 'oqish' && <Oqish onBack={close} onDone={close} />}
      {overlay === 'kutubxona' && (
        <Library
          onBack={close}
          onOpenBook={(ref, sec) => {
            setReaderFromLibrary(true)
            open('kitob', sec !== undefined && sec > 0 ? `${ref}:${sec}` : ref)
          }}
        />
      )}
      {overlay === 'kitob' && (
        <BookReader
          bookRef={overlayRef ?? ''}
          onBack={() => {
            if (readerFromLibrary) {
              setReaderFromLibrary(false)
              setOverlayRef(null)
              setOverlay('kutubxona')
            } else {
              close()
            }
          }}
          onOpenSozlar={() => {
            setReaderFromLibrary(false)
            open('sozlar')
          }}
        />
      )}
      {overlay === 'gapirish' && <Gapirish onBack={close} onDone={close} />}
      {overlay === 'xatolar' && <Xatolar onBack={close} />}
      {overlay === 'materiallar' && <Materiallar onBack={close} />}
      {overlay === 'boshlash' && <Boshlash onBack={close} />}
      {overlay === 'suhbat' && <Suhbat initialId={overlayRef} onBack={close} />}
      {overlay === 'print' && <DailySheet onClose={close} />}
      {audioOpen && <AudioStudio onBack={close} />}
      {overlay === 'micro' && <MicroTracks onBack={close} />}
      {overlay === 'writing' && <WritingCoach onBack={close} />}
      {overlay === 'typing' && <TypingSprint onBack={close} />}
      <VideoSheet video={overlay === 'video' ? (video ?? null) : null} onClose={close} />

      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex justify-center bg-canvas"
          >
            <div className="flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden bg-canvas md:max-w-3xl md:border-x md:border-hairline">
              <Settings
                onClose={() => setSettingsOpen(false)}
                onRetake={() => {
                  setSettingsOpen(false)
                  setRetake(true)
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AudioNotice />
      <HintToast />
    </div>
  )
}

/** One honest line about how the Korean is being spoken. */
function AudioNotice() {
  const a = useAudio()
  if (!a.message || a.status === 'idle') return null
  const bad = a.status === 'blocked' || a.status === 'device'
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)+132px)] z-40 flex justify-center px-6">
      <p
        role="status"
        className={cx(
          'chip shadow-pill',
          bad ? 'bg-ink text-canvas' : 'bg-card text-ink',
        )}
      >
        {a.status === 'device' ? <VolumeX size={12} /> : <Volume2 size={12} />}
        <span className="max-w-[260px] truncate">{a.message}</span>
      </p>
    </div>
  )
}
