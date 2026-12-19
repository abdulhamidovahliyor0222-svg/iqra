import { useState } from 'react'
import { ChevronDown, ChevronRight, FileText, Play } from 'lucide-react'
import { Segmented, cx } from '../components/ui'
import { VideoSheet } from '../components/VideoSheet'
import { studioFor, studioLang, type StudioVideo } from '../data/videoStudio'
import { useApp } from '../lib/store'
import { studioPlayer } from '../lib/studioPlayer'
import { pick, useUiLang } from '../lib/i18n'
import { VIDEOS } from '../data/videos'
import { MATERIALS } from '../data/materials'
import type { UnitId, Video } from '../data/types'

const BOOKS: { key: 'c1' | 'c2'; title_ko: string; title_uz: string; desc_uz: string }[] = [
  { key: 'c1', title_ko: '초급 1', title_uz: 'Boshlang‘ich 1', desc_uz: '1~18과 · 일상 회화의 기초' },
  { key: 'c2', title_ko: '초급 2', title_uz: 'Boshlang‘ich 2', desc_uz: '1~12과 · 생활 속 대화' },
]

const isBook = (unit: UnitId, book: 'c1' | 'c2') => unit.startsWith(`${book}-`)

/**
 * Materiallar — strictly the active track's materials.
 *   KIIP     the official @kiip7543 unit videos (초급1 / 초급2) and the life-in-Korea reference sheets
 *   TOPIK    the verified TOPIK lessons in the Video Studio
 *   Umumiy   the 0% Hangul (Ibrat) + TTMIK / GO! Billy lessons and the life-in-Korea sheets
 */
export function Materiallar({ onBack }: { onBack: () => void }) {
  useUiLang()
  const s = useApp()
  const track = s.track
  const [tab, setTab] = useState<'video' | 'varaq'>('video')
  const [book, setBook] = useState<'c1' | 'c2' | null>('c2')
  const [video, setVideo] = useState<Video | null>(null)
  const [openSheet, setOpenSheet] = useState<string | null>(null)

  const L = (uz: string, en: string) => pick(uz, en)
  const lang = s.uiLang
  const studioList: StudioVideo[] =
    track === 'topik'
      ? studioFor('topik', { lang, filter: 'auto' })
      : track === 'general'
        ? [...studioFor('starter', { lang, filter: 'auto' }), ...studioFor('general', { lang, filter: 'auto' })].sort((a, b) => a.level - b.level)
        : []
  const kiipStudioCount = studioFor('kiip', { lang, filter: 'auto' }).length
  const showSheets = track !== 'topik'

  const kicker =
    track === 'kiip'
      ? 'KIIP RESURSLAR'
      : track === 'topik'
        ? 'TOPIK RESURSLAR'
        : L('UMUMIY KOREYS · RESURSLAR', 'GENERAL KOREAN · RESOURCES')
  const intro =
    track === 'kiip'
      ? L('Rasmiy KIIP dars videolari va imtihonda so‘raladigan hayotiy varaqalar.', 'Official KIIP lessons and the real-life reference sheets the exam asks about.')
      : track === 'topik'
        ? L('TOPIK I & II uchun tekshirilgan video darslar: tinglash, o‘qish va mock tahlilari.', 'Verified TOPIK I & II video lessons in English: introduction, listening, reading and writing.')
        : L('Ibrat Farzandlari darslari — Hangul asoslaridan kundalik koreys tiligacha.', 'Talk To Me In Korean and GO! Billy Korean lessons — from Hangul foundations to everyday Korean.')
  const totalCount = track === 'kiip' ? VIDEOS.length + MATERIALS.length : studioList.length + (showSheets ? MATERIALS.length : 0)

  const openStudio = () =>
    studioPlayer.openScreen(track === 'kiip' ? 'kiip' : track === 'topik' ? 'topik' : 'general')

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-canvas">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-24 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label={L('Orqaga', 'Back')}
            className="tap -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink active:bg-inset"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex-1">
            <p className="t-micro text-ink3">{kicker}</p>
          </div>
          <span className="chip-grey num">{totalCount}</span>
        </div>

        <h2 className="t-display mt-3">Materiallar</h2>
        <p className="t-secondary mt-1 text-ink2">{intro}</p>

        <button
          onClick={openStudio}
          data-testid="open-studio"
          className="card tap mt-4 flex w-full items-center gap-3 p-3.5 text-left"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-accentSoft">
            <Play size={17} className="text-accent" strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-headline block">{pick('Video Studio', 'Video Studio')}</span>
            <span className="t-secondary mt-0.5 block truncate text-ink2">
              {track === 'kiip'
                ? L(`KIIP tekshirilgan darslar · ${kiipStudioCount} ta · konspekt, kartochka va test`, `Verified KIIP lessons · ${kiipStudioCount} · notes, cards and a quiz`)
                : track === 'topik'
                  ? L(`${studioList.length} TOPIK dars · konspekt, kartochka va test`, `${studioList.length} TOPIK lessons in English · notes, cards and a quiz`)
                  : L(`${studioList.length} dars · Ibrat Farzandlari`, `${studioList.length} lessons · TTMIK · GO! Billy`)}
            </span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-ink3" />
        </button>

        {showSheets && (
          <div className="mt-5">
            <Segmented
              items={
                track === 'kiip'
                  ? [
                      { key: 'video', label: `${L('Videolar', 'Videos')} ${VIDEOS.length}` },
                      { key: 'varaq', label: `${L('Varaqalar', 'Sheets')} ${MATERIALS.length}` },
                    ]
                  : [
                      { key: 'video', label: `${L('Video darslar', 'Video lessons')} ${studioList.length}` },
                      { key: 'varaq', label: `${L('Varaqalar', 'Sheets')} ${MATERIALS.length}` },
                    ]
              }
              value={tab}
              onChange={(t) => setTab(t as 'video' | 'varaq')}
              id="material-tab"
            />
          </div>
        )}

        {tab === 'video' ? (
          track === 'kiip' ? (
            <>
              <p className="t-caption mt-4 text-ink3">
                Koreya Adliya vazirligi kanali @kiip7543 · youtube-nocookie orqali joylashtirilgan, qayta yuklanmagan.
              </p>
              <div className="mt-3 space-y-3">
                {BOOKS.map((b) => {
                  const list = VIDEOS.filter((v) => isBook(v.unit, b.key))
                  const open = book === b.key
                  return (
                    <div key={b.key} className="card overflow-hidden">
                      <button
                        onClick={() => setBook(open ? null : b.key)}
                        aria-expanded={open}
                        aria-label={`${b.title_ko} · ${list.length} video`}
                        className="row tap w-full px-4"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft">
                          <Play size={16} className="text-accent" strokeWidth={2} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="t-headline block">
                            <span lang="ko">{b.title_ko}</span> · {b.title_uz}
                          </span>
                          <span className="t-secondary mt-0.5 block text-ink2">{b.desc_uz}</span>
                        </span>
                        <span className="num t-caption text-ink3">{list.length}</span>
                        <ChevronDown size={17} className={cx('shrink-0 text-ink3 transition-transform', open && 'rotate-180')} />
                      </button>
                      {open && (
                        <div className="border-t border-hairline">
                          {list.map((v) => (
                            <button
                              key={v.unit}
                              onClick={() => setVideo(v)}
                              aria-label={`${v.label} · ${v.title} videosi`}
                              className="row tap w-full border-t border-hairline px-4 first:border-t-0"
                            >
                              <span className="num t-caption w-[58px] shrink-0 text-ink3" lang="ko">
                                {v.label.replace(/^초급\s*\d+\s*/, '')}
                              </span>
                              <span className="t-body min-w-0 flex-1 truncate" lang="ko">
                                {v.title.replace(/^\d+과\s*/, '')}
                              </span>
                              <ChevronRight size={16} className="shrink-0 text-ink3" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <p className="t-caption mt-4 text-ink3">
                {track === 'topik'
                  ? L('TOPIK I & II tinglash, o‘qish va mock tahlillari — har biri konspekt, kartochka va test bilan.', 'TOPIK I & II listening, reading and mock walkthroughs in English — each with notes, cards and a quiz.')
                  : L('Ibrat Farzandlari darslari — har biri konspekt, kartochka va test bilan.', 'Talk To Me In Korean and GO! Billy Korean — each with notes, cards and a quiz.')}
              </p>
              <div className="mt-3 space-y-2.5" data-testid="material-studio-list">
                {studioList.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => studioPlayer.open(v)}
                    data-testid={`material-lesson-${v.id}`}
                    className="card tap w-full p-3.5 text-left"
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-accentSoft text-[11px] font-extrabold text-accent">
                        {v.level}%
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-headline block truncate">{pick(v.title_uz, v.title_en)}</span>
                        <span className="t-caption mt-0.5 block truncate text-ink3">
                          {v.author} · {v.minutes} {L('daqiqa', 'min')} · {studioLang(v) === 'en' ? 'English' : L('O‘zbekcha', 'Uzbek')}
                        </span>
                        <span className="t-secondary mt-1 block text-ink2">{pick(v.desc_uz, v.desc_en)}</span>
                      </span>
                      <ChevronRight size={16} className="mt-1 shrink-0 text-ink3" />
                    </div>
                  </button>
                ))}
              </div>
            </>
          )
        ) : (
          <>
            <p className="t-caption mt-4 text-ink3">
              Imtihonda va haqiqiy hayotda so‘raladigan hujjatlar va qoidalar — o‘zbekcha izoh bilan.
            </p>
            <div className="mt-3 space-y-3">
              {MATERIALS.map((m) => {
                const open = openSheet === m.id
                return (
                  <div key={m.id} className="card overflow-hidden">
                    <button
                      onClick={() => setOpenSheet(open ? null : m.id)}
                      aria-expanded={open}
                      aria-label={`${m.title_ko} varaqasi`}
                      className="row tap w-full px-4"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-inset">
                        <FileText size={16} className="text-ink" strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-caption block text-ink3" lang="ko">
                          {m.tag_ko}
                        </span>
                        <span className="t-headline block" lang="ko">
                          {m.title_ko}
                        </span>
                        <span className="t-secondary mt-0.5 block text-ink2">{m.title_uz}</span>
                      </span>
                      <ChevronDown size={17} className={cx('shrink-0 text-ink3 transition-transform', open && 'rotate-180')} />
                    </button>
                    {open && (
                      <div className="border-t border-hairline px-4 pb-4 pt-3">
                        <p className="t-secondary text-ink2">{m.intro_uz}</p>
                        <div className="mt-3 overflow-hidden rounded-[12px] border border-hairline">
                          {m.rows.map((r, i) => (
                            <div key={r.ko} className={cx('px-3 py-2.5', i > 0 && 'border-t border-hairline')}>
                              <p className="t-secondary font-semibold text-ink" lang="ko">
                                {r.ko}
                              </p>
                              <p className="t-caption mt-0.5 text-ink2">{r.uz}</p>
                            </div>
                          ))}
                        </div>
                        <p className="t-caption mt-3 text-ink3">{m.note_uz}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}

        <p className="t-caption mt-6 text-ink3">
          {track === 'kiip'
            ? 'Videolar mualliflik huquqi Adliya vazirliginiki — ilova ularni faqat rasmiy kanaldan ko‘rsatadi.'
            : L('Darslar mualliflarning rasmiy YouTube kanallaridan joylashtiriladi — qayta yuklanmaydi.', 'Lessons are embedded from their authors’ official YouTube channels — never re-hosted.')}
        </p>
      </div>

      <VideoSheet video={video} onClose={() => setVideo(null)} level={video?.unit.startsWith('c1') ? '초급1' : '초급2 → 중급1'} />
    </div>
  )
}
