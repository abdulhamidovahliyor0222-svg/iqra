import { createPortal } from 'react-dom'
import { Printer, X } from 'lucide-react'
import { dayNumber, useApp } from '../lib/store'
import { planOf } from '../lib/plans'
import { todayLine } from '../lib/format'
import { WORDS } from '../data/vocab'
import { GRAMMAR } from '../data/grammar'
import { PASSAGES } from '../data/passages'
import { videoFor } from '../data/videos'

export function DailySheet({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const plan = planOf(s.tier)
  const day = dayNumber(s)
  const offset = ((day - 1) * 8) % WORDS.length
  const words = Array.from({ length: 8 }).map((_, i) => WORDS[(offset + i) % WORDS.length])
  const drills = Array.from({ length: 3 }).map((_, i) => GRAMMAR[(offset + i) % GRAMMAR.length])
  const passage = PASSAGES[(day - 1) % PASSAGES.length]
  const video = videoFor('c2-9')

  return createPortal(
    <div className="print-wrap fixed inset-0 z-50 overflow-y-auto bg-[#E9E9EE]">
      <div className="no-print sticky top-0 z-10 flex items-center justify-between bg-[#E9E9EE]/90 px-4 py-3 backdrop-blur">
        <button onClick={onClose} className="btn-quiet tap h-10 min-h-0 px-4 text-[13px]">
          <X size={15} /> Yopish
        </button>
        <button onClick={() => window.print()} className="btn-primary tap h-10 min-h-0 w-auto px-4 text-[13px]">
          <Printer size={15} /> Chop etish / PDF
        </button>
      </div>

      <div className="print-root mx-auto max-w-[760px] px-4 pb-10">
        <article className="print-sheet mx-auto bg-white p-5 shadow-sm sm:p-8">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink3">KIIP UZBEK PREP</p>
              <h1 className="mt-1 text-[23px] font-extrabold leading-[28px] tracking-[-0.03em] sm:text-[26px]">Kunlik o‘quv varaqasi</h1>
              <p className="mt-1 text-[12px] text-ink2">
                {todayLine()} · {day}-kun · {plan.label} {plan.minutes} daqiqa
              </p>
            </div>
            <div className="whitespace-nowrap text-right text-[10.5px] text-ink2">
              <p className="font-semibold text-ink">Maqsad: 사전평가 61+</p>
              <p>Busan PBT · sana kutilmoqda</p>
            </div>
          </header>

          <section className="print-avoid-break mt-5">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink2">Bugungi reja</h2>
            <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {plan.steps.map((st) => (
                <li key={st.id} className="flex items-baseline gap-2 text-[12.5px]">
                  <span className="inline-block h-3.5 w-3.5 shrink-0 translate-y-[2px] rounded-[3px] border border-[#B9B9C0]" />
                  <span className="font-medium">{st.title}</span>
                  <span className="whitespace-nowrap text-ink3">
                    {st.meta} · {st.minutes} daq.
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="print-avoid-break mt-6">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink2">Bugungi 8 so‘z</h2>
            <table className="mt-2 w-full border-collapse text-[12.5px]">
              <tbody>
                {words.map((w, i) => (
                  <tr key={w.id} className={i % 2 ? 'bg-[#FAFAFC]' : ''}>
                    <td className="w-[24%] px-2 py-1.5 align-top font-semibold" lang="ko">
                      {w.ko}
                    </td>
                    <td className="w-[30%] px-2 py-1.5 align-top text-ink2">{w.uz}</td>
                    <td className="px-2 py-1.5 align-top text-[11.5px] text-ink3" lang="ko">
                      {w.ko_ex}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="print-avoid-break mt-6">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink2">Grammatika · bo‘sh joyni to‘ldiring</h2>
            <ol className="mt-2 space-y-2 text-[13px]">
              {drills.map((d, i) => (
                <li key={d.id}>
                  <span className="text-ink3">{i + 1}.</span>{' '}
                  <span lang="ko">
                    {d.pre} ( ______ ) {d.post}
                  </span>
                  <span className="ml-2 text-[11px] text-ink3">— {d.gloss_uz}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="print-avoid-break mt-6">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink2">
              O‘qish · {passage.title_uz}
            </h2>
            <div className="mt-2 space-y-1 text-[13.5px] leading-[26px]" lang="ko">
              {passage.sentences.slice(0, 5).map((sen, i) => (
                <p key={i}>{sen.ko}</p>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-ink3">
              Savol: {passage.questions[0]?.q_uz}
            </p>
          </section>

          <section className="print-avoid-break mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink2">Rasmiy video · {video?.label}</h2>
              <p className="mt-1 text-[12px] text-ink2" lang="ko">
                {video?.title}
              </p>
              <p className="text-[10.5px] text-ink3">youtube.com/watch?v={video?.yt} · @kiip7543</p>
            </div>
            <div>
              <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink2">Bugungi ibora</h2>
              <p className="mt-1 text-[13px] font-semibold" lang="ko">
                {GRAMMAR[offset % GRAMMAR.length].pre} {GRAMMAR[offset % GRAMMAR.length].answer}
              </p>
              <p className="text-[11px] text-ink2">Ovoz chiqarib 5 marta takrorlang.</p>
            </div>
          </section>

          <footer className="mt-8 border-t border-hairline pt-3 text-[9.5px] leading-[15px] text-ink3">
            <p>
              Norasmiy mashq varag‘i — rasmiy imtihon emas. Manbalar: Koreya Adliya vazirligi KIIP rasmiy
              videolari (@kiip7543, faqat embed) · 국립국어원 한국어와 한국문화 교재 mavzulari (공공누리
              제1유형, manba ko‘rsatilgan). Matn va mashqlar shu ilova uchun yozilgan, darslikdan
              ko‘chirilmagan.
            </p>
            <p className="mt-1">
              KIIP Uzbek Prep · {todayLine()} · barcha natijalar qurilmada (localStorage) saqlanadi
            </p>
          </footer>
        </article>
      </div>
    </div>,
    document.body,
  )
}
