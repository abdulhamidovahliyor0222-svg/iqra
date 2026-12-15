import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
import { RESUME_LABEL, type StepRoute } from './lib/plans'
import { videoFor } from './data/videos'
import { warmVoices } from './lib/speech'
import { bootCloud } from './lib/api'
import { actions } from './lib/store'
import { usePlayer } from './lib/player'

type Overlay = StepRoute | 'print' | null

const TRANSITION = { duration: 0.24, ease: [0, 0, 0, 1] as const }

const SCREEN: Record<Tab, string> = {
  bugun: 'Bugun',
  mashq: 'Mashq',
  sinov: 'Sinov',
  natija: 'Natija',
}

export default function App() {
  const [tab, setTab] = useState<Tab>('bugun')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [overlayRef, setOverlayRef] = useState<string | null>(null)
  const [agentOpen, setAgentOpen] = useState(false)
  const playerState = usePlayer()

  useEffect(() => {
    warmVoices()
    void bootCloud()
  }, [])

  const open = (r: StepRoute | 'print', ref?: string) => {
    setOverlayRef(ref ?? null)
    if (r === 'sinov') {
      setTab('sinov')
      window.scrollTo({ top: 0 })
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
    window.scrollTo({ top: 0 })
  }

  const close = () => {
    setOverlay(null)
    setOverlayRef(null)
  }
  const video = videoFor('c2-9')
  const playerHidden = Boolean(overlay) || agentOpen || tab === 'sinov'

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-[560px] bg-canvas lg:border-x lg:border-hairline/80 lg:shadow-[0_0_120px_-60px_rgba(10,20,40,.45)]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={TRANSITION}
        >
          {tab === 'bugun' && <Bugun open={open} goNatija={() => goTab('natija')} />}
          {tab === 'mashq' && <Mashq open={open} />}
          {tab === 'sinov' && <Sinov onDone={() => goTab('natija')} onReview={open} />}
          {tab === 'natija' && <Natija open={open} />}
        </motion.main>
      </AnimatePresence>

      <p className="no-print px-6 pb-40 text-center text-[10px] leading-[15px] text-ink3">
        Norasmiy mashq ilovasi — rasmiy imtihon emas · KIIP Uzbek Prep
      </p>

      <TabBar tab={tab} onChange={goTab} />

      <MiniPlayer hidden={playerHidden} />

      <AgentButton
        hidden={Boolean(overlay) || agentOpen || tab === 'sinov' || (playerState.visible && !playerHidden)}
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
    </div>
  )
}
