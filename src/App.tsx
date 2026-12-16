import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Settings as SettingsIcon, Volume2, VolumeX } from 'lucide-react'
import { TabBar, type Tab } from './components/TabBar'
import { Bugun } from './screens/Bugun'
import { Mashq } from './screens/Mashq'
import { Sinov } from './screens/Sinov'
import { Natija } from './screens/Natija'
import { Sozlar } from './screens/Sozlar'
import { Grammatika } from './screens/Grammatika'
import { Oqish } from './screens/Oqish'
import { Gapirish } from './screens/Gapirish'
import { Xatolar } from './screens/Xatolar'
import { Materiallar } from './screens/Materiallar'
import { DailySheet } from './screens/DailySheet'
import { Suhbat } from './screens/Suhbat'
import { VideoSheet } from './components/VideoSheet'
import { AgentButton, AgentSheet } from './components/AgentSheet'
import { MiniPlayer } from './components/MiniPlayer'
import { AuthGate } from './screens/Auth'
import { Onboarding } from './screens/Onboarding'
import { Settings } from './screens/Settings'
import { KiipLogo } from './components/KiipLogo'
import { StreakXp } from './components/Lesson'
import { cx } from './components/ui'
import { RESUME_LABEL, type StepRoute } from './lib/plans'
import { videoFor } from './data/videos'
import { warmVoices } from './lib/speech'
import { bootCloud, cloudAvailable, useCloud } from './lib/api'
import { actions, useApp, streakDays, type Tier } from './lib/store'
import { usePlayer } from './lib/player'
import { initTheme } from './lib/theme'
import { useAudio } from './lib/audio'

type Overlay = StepRoute | 'print' | null

const TRANSITION = { duration: 0.24, ease: [0, 0, 1, 0] as const }

const SCREEN: Record<Tab, string> = {
  bugun: 'Bugun',
  mashq: 'Mashq',
  sinov: 'Sinov',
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
  const playerState = usePlayer()

  useEffect(() => {
    initTheme()
    warmVoices()
    void bootCloud()
  }, [])

  // The account's placement result fills in the stage and the daily goal on this device.
  useEffect(() => {
    const p = cloud.placement
    if (!p) return
    if (s.stage === p.stage && s.tier === p.tier) return
    actions.adoptPlacement(p.stage, (p.tier as Tier) ?? 'core')
  }, [cloud.placement, s.stage, s.tier])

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

  /* ── the gate ───────────────────────────────────────────────────────────── */

  const signedIn = ['signedIn', 'syncing', 'synced'].includes(cloud.status)
  const needsAuth = cloudAvailable && !signedIn && cloud.status !== 'guest'
  const checking = cloudAvailable && cloud.status === 'checking'
  const needsPlacement =
    (signedIn || cloud.status === 'guest' || !cloudAvailable) &&
    s.stage === null &&
    !cloud.placement &&
    !retake

  if (needsAuth) {
    return (
      <div className="appframe">
        <AuthGate />
      </div>
    )
  }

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

  const video = videoFor('c2-9')
  // While onboarding or its retake is in front, the app's own chrome steps out of the way: the tab bar
  // and the AI pill would otherwise sit on top of the test's primary button.
  const chromeHidden = needsPlacement || retake
  const playerHidden = Boolean(overlay) || agentOpen || settingsOpen || chromeHidden || tab === 'sinov'

  return (
    <div className="appframe">
      {/* fixed top bar: the app's own frame, not part of the scrolling content */}
      <header
        className="relative z-20 flex min-h-12 shrink-0 items-center gap-2 border-b border-hairline/70 bg-canvas px-4"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <KiipLogo size={20} />
        <span className="t-caption font-semibold tracking-[0.01em] text-ink2">KIIP</span>
        <span className="ml-auto flex min-w-0 items-center gap-1.5">
          {s.stage !== null && (
            <span className="chip-grey num hidden min-[350px]:inline-flex" title="Joylashtirish bosqichi">
              {s.stage}-bosqich
            </span>
          )}
          <StreakXp streak={streakDays(s)} xp={s.xp} />
          <button
            onClick={() => setSettingsOpen(true)}
            aria-label="Sozlamalar"
            data-testid="open-settings"
            className="tap grid h-9 w-9 place-items-center rounded-full text-ink2 active:bg-inset"
          >
            <SettingsIcon size={18} />
          </button>
        </span>
      </header>

      <main id="main" className="appscroll">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TRANSITION}
            className="min-h-full"
          >
            {tab === 'bugun' && <Bugun open={open} goNatija={() => goTab('natija')} />}
            {tab === 'mashq' && <Mashq open={open} />}
            {tab === 'sinov' && <Sinov onDone={() => goTab('natija')} onReview={open} />}
            {tab === 'natija' && <Natija open={open} onOpenSettings={() => setSettingsOpen(true)} />}
          </motion.div>
        </AnimatePresence>

        <p className="no-print px-6 pb-[calc(env(safe-area-inset-bottom)+104px)] pt-2 text-center text-[10px] leading-[15px] text-ink3">
          Norasmiy mashq ilovasi — rasmiy imtihon emas · KIIP Uzbek Prep v5
        </p>
      </main>

      {!chromeHidden && <TabBar tab={tab} onChange={goTab} />}
      <MiniPlayer hidden={playerHidden} />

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
      {overlay === 'gapirish' && <Gapirish onBack={close} onDone={close} />}
      {overlay === 'xatolar' && <Xatolar onBack={close} />}
      {overlay === 'materiallar' && <Materiallar onBack={close} />}
      {overlay === 'suhbat' && <Suhbat initialId={overlayRef} onBack={close} />}
      {overlay === 'print' && <DailySheet onClose={close} />}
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
            <div className="flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden bg-canvas">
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

      {retake && (
        <Onboarding
          mode="retake"
          onCancel={() => setRetake(false)}
          onDone={() => {
            setRetake(false)
            setSettingsOpen(false)
          }}
        />
      )}

      {needsPlacement && (
        <Onboarding
          onDone={() => {
            /* the stage is now set in the store; the app opens */
          }}
        />
      )}

      <AudioNotice />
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
