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
import { VideoEmbed } from './components/VideoEmbed'
import { Sheet } from './components/ui'
import type { StepRoute } from './lib/plans'
import { videoFor } from './data/videos'
import { warmVoices } from './lib/speech'

type Overlay = StepRoute | 'print' | null

const TRANSITION = { duration: 0.24, ease: [0.2, 0, 0, 1] as const }

export default function App() {
  const [tab, setTab] = useState<Tab>('bugun')
  const [overlay, setOverlay] = useState<Overlay>(null)

  useEffect(() => {
    warmVoices()
  }, [])

  const open = (r: StepRoute | 'print') => {
    if (r === 'sinov') {
      setTab('sinov')
      window.scrollTo({ top: 0 })
      return
    }
    setOverlay(r)
  }

  const goTab = (t: Tab) => {
    setTab(t)
    setOverlay(null)
    window.scrollTo({ top: 0 })
  }

  const close = () => setOverlay(null)
  const video = videoFor('c2-9')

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
          {tab === 'sinov' && <Sinov onDone={() => goTab('natija')} />}
          {tab === 'natija' && <Natija open={open} />}
        </motion.main>
      </AnimatePresence>

      <p className="no-print px-6 pb-28 text-center text-[10px] leading-[15px] text-ink3">
        Norasmiy mashq ilovasi — rasmiy imtihon emas · KIIP Uzbek Prep
      </p>

      <TabBar tab={tab} onChange={goTab} />

      {overlay === 'sozlar' && <Sozlar onBack={close} />}
      {overlay === 'grammatika' && <Grammatika onBack={close} onDone={close} />}
      {overlay === 'oqish' && <Oqish onBack={close} onDone={close} />}
      {overlay === 'gapirish' && <Gapirish onBack={close} onDone={close} />}
      {overlay === 'xatolar' && <Xatolar onBack={close} />}
      {overlay === 'materiallar' && <Materiallar onBack={close} />}
      {overlay === 'print' && <DailySheet onClose={close} />}

      <Sheet open={overlay === 'video'} onClose={close}>
        <p className="t-micro text-ink3">{video?.label} · @kiip7543</p>
        <h3 className="t-title mt-1" lang="ko">
          {video?.title}
        </h3>
        <div className="mt-4 overflow-hidden rounded-[16px] bg-black">
          {video ? <VideoEmbed yt={video.yt} title={video.title} /> : null}
        </div>
        <button onClick={close} className="btn-primary tap mt-5">
          Yopish
        </button>
      </Sheet>
    </div>
  )
}
