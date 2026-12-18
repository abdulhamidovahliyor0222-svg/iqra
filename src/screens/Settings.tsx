import { useEffect, useRef, useState } from 'react'
import {
  Ban,
  Check,
  ChevronLeft,
  Copy,
  AtSign,
  Share2,
  CircleUser,
  Download,
  Flame,
  HardDrive,
  KeyRound,
  Loader2,
  Moon,
  Pencil,
  RotateCcw,
  Send,
  Sparkles,
  Sun,
  SunMoon,
  Trash2,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { cx } from '../components/ui'
import { actions, questsOf, streakDays, useApp, xpToday, type EngineChoice, type Tier, type StudyTrack } from '../lib/store'
import { useTheme, type ThemeChoice } from '../lib/theme'
import { GOAL_LABEL } from '../data/placement'
import {
  deleteAccount,
  deleteFile,
  deleteKey,
  downloadFile,
  listFiles,
  listKeys,
  saveKey,
  signOut,
  refreshTelegram,
  telegramLink,
  telegramPrefs,
  telegramTest,
  updateName,
  uploadFile,
  useCloud,
  type SavedKey,
  type VaultFile,
} from '../lib/api'
import { player } from '../lib/player'
import { speak } from '../lib/speech'
import { blockedHandles, checkHandle, referralInfo, setHandle as saveHandle, unblockHandle, type ReferralInfo } from '../lib/v7'
import { INFO_ICONS, InfoSheet } from '../components/InfoSheet'
import { INFO_DOCS, QUICK_LINKS, type InfoKey } from '../data/legal'
import { useInstall } from '../lib/install'
import { InstallModal } from '../components/InstallModal'

/**
 * The Personal Control Panel: everything that belongs to one learner, in one place.
 *
 *   who they are (display name, verified email, streak, XP, stage and daily goal)
 *   what they have stored (the 1 GB R2 vault: meter, upload, download, delete)
 *   how the app looks and sounds (theme, language, daily target, audio speed)
 *   which AI answers, and their own encrypted key
 *   the account itself: retake the placement test, clear progress, sign out
 *
 * The panel is a strict column: a fixed header that never scrolls, and one scrolling body, so no
 * section ever slides under the title the way v5 did on an iPhone.
 */
export function Settings({ onClose, onRetake }: { onClose: () => void; onRetake: () => void }) {
  const s = useApp()
  const cloud = useCloud()
  const { choice: themeChoice, setTheme } = useTheme()
  const [tgBusy, setTgBusy] = useState(false)
  const [tgNote, setTgNote] = useState('')
  const tg = cloud.telegram

  const connectTelegram = async () => {
    setTgBusy(true)
    setTgNote('')
    const res = await telegramLink()
    setTgBusy(false)
    if (res?.url) {
      window.open(res.url, '_blank', 'noopener,noreferrer')
      setTgNote('Telegram ochiladi — «Start» tugmasini bosing, keyin «Holatni yangilash» ni bosing.')
    } else {
      setTgNote('Telegram havolasi olinmadi — internetni tekshirib qayta urinib ko‘ring.')
    }
  }
  const toggleTgNotify = async () => {
    const res = await telegramPrefs(!(tg?.notify ?? false))
    setTgNote(res ? (res.notify ? 'Telegram bildirishnomalari yoqildi.' : 'Telegram bildirishnomalari o‘chirildi.') : 'O‘zgartirib bo‘lmadi.')
  }
  const sendTgTest = async () => {
    setTgBusy(true)
    const sent = await telegramTest()
    setTgBusy(false)
    setTgNote(sent ? 'Test xabari Telegramga yuborildi ✓' : 'Yuborilmadi — bot hali ulanmagan bo‘lishi mumkin.')
  }
  const refreshTg = async () => {
    setTgBusy(true)
    const st = await refreshTelegram()
    setTgBusy(false)
    setTgNote(st?.linked ? 'Telegram ulandi ✓' : 'Hali ulanmagan — Telegramda «Start» ni bosing.')
  }

  const [keys, setKeys] = useState<SavedKey[]>([])
  const [provider, setProvider] = useState<'gemini' | 'upstage' | 'openrouter'>('gemini')
  const [keyDraft, setKeyDraft] = useState('')
  const [keyBusy, setKeyBusy] = useState(false)
  const [keyMsg, setKeyMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [infoOpen, setInfoOpen] = useState<InfoKey | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteWord, setDeleteWord] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [blocked, setBlocked] = useState<{ handle: string }[]>([])

  const [files, setFiles] = useState<VaultFile[]>([])
  const [usedBytes, setUsedBytes] = useState(0)
  const [quotaBytes, setQuotaBytes] = useState(1_073_741_824)
  const [fileBusy, setFileBusy] = useState(false)
  const [fileMsg, setFileMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const picker = useRef<HTMLInputElement | null>(null)

  const [nameDraft, setNameDraft] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [nameBusy, setNameBusy] = useState(false)
  const [nameMsg, setNameMsg] = useState('')

  const [handleDraft, setHandleDraft] = useState('')
  const [handleBusy, setHandleBusy] = useState(false)
  const [handleMsg, setHandleMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [referral, setReferral] = useState<ReferralInfo | null>(null)
  const [copied, setCopied] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)
  const install = useInstall()

  const signedIn = cloud.status === 'signedIn' || cloud.status === 'synced' || cloud.status === 'syncing'

  useEffect(() => {
    if (!signedIn) return
    void referralInfo().then(setReferral).catch(() => undefined)
    void blockedHandles()
      .then((res) => setBlocked(res.blocked))
      .catch(() => undefined)
    void listKeys().then(setKeys)
    void listFiles().then((listing) => {
      setFiles(listing.files)
      setUsedBytes(listing.usedBytes)
      setQuotaBytes(listing.quotaBytes)
    })
  }, [signedIn])

  const savePersonalKey = async () => {
    setKeyBusy(true)
    setKeyMsg(null)
    try {
      const res = await saveKey(provider, keyDraft.trim())
      setKeys((k) => [...k.filter((x) => x.provider !== provider), { provider, last4: res.last4, updatedAt: Date.now() }])
      setKeyDraft('')
      setKeyMsg({ ok: true, text: `Saqlandi — …${res.last4}. ${res.models.length} model ko‘rindi.` })
    } catch (e) {
      setKeyMsg({ ok: false, text: e instanceof Error ? e.message : 'Kalit saqlanmadi.' })
    } finally {
      setKeyBusy(false)
    }
  }

  const removePersonalKey = async (p: 'gemini' | 'upstage' | 'openrouter') => {
    setKeyBusy(true)
    setKeyMsg(null)
    try {
      await deleteKey(p)
      setKeys((k) => k.filter((x) => x.provider !== p))
      setKeyMsg({ ok: true, text: 'Kalit o‘chirildi.' })
    } catch {
      setKeyMsg({ ok: false, text: 'O‘chirilmadi — qaytadan urinib ko‘ring.' })
    } finally {
      setKeyBusy(false)
    }
  }

  const upload = async (list: FileList | null) => {
    if (!list || list.length === 0) return
    setFileBusy(true)
    setFileMsg(null)
    try {
      for (const file of Array.from(list).slice(0, 5)) {
        await uploadFile(file, file.name, 'upload')
      }
      const listing = await listFiles()
      setFiles(listing.files)
      setUsedBytes(listing.usedBytes)
      setQuotaBytes(listing.quotaBytes)
      setFileMsg({ ok: true, text: 'Fayl 1 GB xotirangizga saqlandi.' })
    } catch (e) {
      setFileMsg({ ok: false, text: e instanceof Error ? e.message : 'Yuklanmadi.' })
    } finally {
      setFileBusy(false)
      if (picker.current) picker.current.value = ''
    }
  }

  const removeFile = async (file: VaultFile) => {
    setFileBusy(true)
    setFileMsg(null)
    try {
      const res = await deleteFile(file.id)
      setFiles((f) => f.filter((x) => x.id !== file.id))
      setUsedBytes(res.usedBytes)
      setQuotaBytes(res.quotaBytes)
    } catch (e) {
      setFileMsg({ ok: false, text: e instanceof Error ? e.message : 'O‘chirilmadi.' })
    } finally {
      setFileBusy(false)
    }
  }

  const saveName = async () => {
    const next = nameDraft.trim()
    if (next.length < 2) {
      setNameMsg('Kamida 2 harf.')
      return
    }
    setNameBusy(true)
    setNameMsg('')
    try {
      await updateName(next)
      setEditingName(false)
      setNameMsg('Saqlandi.')
    } catch (e) {
      setNameMsg(e instanceof Error ? e.message : 'Saqlanmadi.')
    } finally {
      setNameBusy(false)
    }
  }

  const saveMyHandle = async () => {
    const value = handleDraft.trim().replace(/^\./, '').toLowerCase()
    if (!/^[a-z0-9_]{3,20}$/.test(value)) {
      setHandleMsg({ ok: false, text: '3–20 belgi: a–z, 0–9 va _' })
      return
    }
    setHandleBusy(true)
    setHandleMsg(null)
    try {
      const check = await checkHandle(value)
      if (!check.available && check.handle !== cloud.handle) {
        setHandleMsg({ ok: false, text: check.message })
        return
      }
      const res = await saveHandle(value)
      setHandleMsg({ ok: true, text: `${res.handle} saqlandi.` })
      setHandleDraft('')
    } catch (e) {
      setHandleMsg({ ok: false, text: e instanceof Error ? e.message : 'Saqlanmadi.' })
    } finally {
      setHandleBusy(false)
    }
  }

  const copyReferral = async () => {
    const link = referral?.referralLink ?? cloud.referralLink
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* the link stays visible */
    }
  }

  const engines = cloud.engines.length > 0 ? cloud.engines : []
  const givenKeys = keys.map((k) => k.provider)
  const streak = streakDays(s)
  const quests = questsOf(s)
  const questsDone = quests.filter((q) => q.done).length
  const pctUsed = Math.min(100, Math.round((usedBytes / quotaBytes) * 100))
  const initial = (cloud.name || cloud.email || 'K').trim().charAt(0).toUpperCase()

  /** The irreversible action: the Worker deletes every row and R2 object, then this device forgets it. */
  const removeAccount = async (word: string) => {
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteAccount(word.trim())
      setDeleteOpen(false)
      // The account is gone on the server: sign out first (this clears the cloud placement snapshot —
      // App otherwise re-adopts the old placement into the reset store), then wipe this device so a
      // fresh sign-up starts from a clean slate with no leftover stage/placement.
      await signOut()
      actions.reset()
      onClose()
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Hisobni o‘chirib bo‘lmadi — qayta urinib ko‘ring.')
    } finally {
      setDeleteBusy(false)
    }
  }

  const liftBlock = async (handle: string) => {
    const before = blocked
    setBlocked((list) => list.filter((b) => b.handle !== handle))
    try {
      await unblockHandle(handle)
    } catch {
      setBlocked(before)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings">
      <header
        className="shrink-0 border-b border-hairline bg-canvas px-5 pb-2.5"
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="t-title flex-1 truncate">Profil va sozlamalar</h1>
          {/* v12.1 (#8799) — Day / Night toggle right in the Settings header */}
          <button
            type="button"
            onClick={(e) => setTheme(themeChoice === 'dark' ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
            data-wipe
            aria-label={themeChoice === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
            data-testid="settings-theme-toggle"
            className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink2 active:bg-inset"
          >
            {themeChoice === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(40px+env(safe-area-inset-bottom))] sm:px-6" style={{ overscrollBehavior: 'none' }}>
        <div className="mx-auto w-full max-w-2xl lg:max-w-5xl">
        {/* ── who you are ─────────────────────────────────────────────────── */}
        <section className="hero mt-4 p-4">
          <div className="flex items-center gap-3">
            <span
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-[22px] font-extrabold text-white"
              style={{ background: 'linear-gradient(150deg,#1E6F73 0%,#4F9D99 55%,#2F9E97 100%)' }}
            >
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    maxLength={40}
                    autoFocus
                    aria-label="Ism"
                    data-testid="settings-name-input"
                    className="t-headline h-[40px] min-w-0 flex-1 rounded-[11px] border border-accent bg-card px-2.5 text-ink outline-none"
                  />
                  <button
                    onClick={() => void saveName()}
                    disabled={nameBusy}
                    className="tap grid h-[40px] w-[40px] shrink-0 place-items-center rounded-[11px] bg-accent text-white disabled:bg-inset"
                    aria-label="Ismni saqlash"
                    data-testid="settings-name-save"
                  >
                    {nameBusy ? <Loader2 size={15} className="animate-spin" /> : <Check size={17} strokeWidth={3} />}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setNameDraft(cloud.name || '')
                    setEditingName(true)
                    setNameMsg('')
                  }}
                  className="tap flex w-full items-center gap-1.5 text-left"
                  data-testid="settings-name-edit"
                >
                  <span className="t-headline truncate">{cloud.name || 'Ismingizni kiriting'}</span>
                  <Pencil size={12} className="shrink-0 text-ink3" />
                </button>
              )}
              <p className="t-caption mt-0.5 flex items-center gap-1 truncate text-ink2">
                <span className="min-w-0 break-all" lang="ko">
                  {cloud.email || 'Mehmon — hisob yo‘q'}
                </span>
                {cloud.email && (
                  <span
                    className={cx('chip shrink-0 px-1.5 py-0', cloud.emailVerified ? 'bg-goodSoft text-good' : 'bg-badSoft text-bad')}
                    title={cloud.emailVerified ? 'Email tasdiqlangan' : 'Email tasdiqlanmagan'}
                  >
                    <Check size={9} strokeWidth={4} />
                    {cloud.emailVerified ? 'tasdiqlangan' : 'tasdiqlanmagan'}
                  </span>
                )}
              </p>
              {nameMsg ? <p className="t-caption mt-1 text-ink3">{nameMsg}</p> : null}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-[14px] bg-card/80 px-2 py-2.5 text-center">
              <p className="num flex items-center justify-center gap-1 text-[20px] font-extrabold leading-none text-warn">
                <Flame size={15} fill="currentColor" strokeWidth={1.5} />
                {streak}
              </p>
              <p className="t-caption mt-1 text-ink3">kun ketma-ket</p>
            </div>
            <div className="rounded-[14px] bg-card/80 px-2 py-2.5 text-center">
              <p className="num flex items-center justify-center gap-1 text-[20px] font-extrabold leading-none text-accent">
                <Sparkles size={14} />
                {s.xp}
              </p>
              <p className="t-caption mt-1 text-ink3">jami XP</p>
            </div>
            <div className="rounded-[14px] bg-card/80 px-2 py-2.5 text-center">
              <p className="num text-[20px] font-extrabold leading-none">{s.stage ?? '—'}</p>
              <p className="t-caption mt-1 text-ink3">bosqich · {GOAL_LABEL[s.tier].minutes} daq.</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-[12px] bg-card/70 px-3 py-2">
            <span className="t-caption text-ink2">
              Bugun: {questsDone}/3 vazifa · +{xpToday(s)} XP
            </span>
            <span className="flex gap-1">
              {quests.map((q) => (
                <span
                  key={q.id}
                  title={q.title}
                  className={cx('h-1.5 w-6 rounded-full', q.done ? 'bg-good' : 'bg-dot')}
                />
              ))}
            </span>
          </div>
        </section>

        {/* v12.1 (#8799) — desktop 2-column layout: full-width hero above, then two balanced columns */}
        <div className="grid grid-cols-1 gap-x-5 lg:grid-cols-2 lg:items-start" data-testid="settings-grid">
          {/* ── LEFT · identity & storage ──────────────────────────────── */}
          <div className="min-w-0">
        {/* ── identity, AI credits and the referral ───────────────────────── */}
        <Section
          title=".handle va AI krediti"
          note="Jamoada ko‘rinadigan taxallusingiz va AI Ustoz uchun bugungi kredit."
        >
          <Label>.handle</Label>
          <div className="flex items-center gap-2">
            <span className="t-body font-semibold text-ink2">.</span>
            <span className="t-body min-w-0 flex-1 truncate font-semibold text-ink" lang="ko">
              {cloud.handle ? cloud.handle.replace(/^\./, '') : '—'}
            </span>
            <AtSign size={14} className="text-ink3" />
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={handleDraft}
              onChange={(e) => setHandleDraft(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().slice(0, 20))}
              placeholder="yangi_handle"
              aria-label="Yangi .handle"
              data-testid="settings-handle-input"
              className="t-secondary h-10 min-w-0 flex-1 rounded-[11px] border border-hairline bg-inset px-3 text-ink outline-none placeholder:text-ink3 focus:border-accent"
            />
            <button
              type="button"
              onClick={() => void saveMyHandle()}
              disabled={handleBusy || handleDraft.trim().length < 3}
              className="tap h-10 shrink-0 rounded-[11px] bg-accent px-3 text-[12.5px] font-semibold text-white disabled:bg-inset disabled:text-ink3"
              data-testid="settings-handle-save"
            >
              {handleBusy ? <Loader2 size={14} className="animate-spin" /> : 'Saqlash'}
            </button>
          </div>
          {handleMsg && (
            <p className={cx('t-caption mt-1.5', handleMsg.ok ? 'text-good' : 'text-bad')} role="status">
              {handleMsg.text}
            </p>
          )}

          <div className="mt-4 rounded-[12px] bg-inset px-3 py-2.5">
            <div className="flex items-center justify-between">
              <span className="t-caption text-ink2">Bugungi AI kredit</span>
              <span className="chip-blue num" data-testid="settings-credits">
                <Sparkles size={10} />{' '}
                {cloud.credits?.unlimited ? '∞ cheksiz' : `${cloud.credits?.remaining ?? 0} qoldi`}
              </span>
            </div>
            <p className="t-caption mt-1 text-ink3">
              {cloud.credits?.unlimited
                ? 'Shaxsiy API kalitingiz saqlangan — har bir so‘rov bepul va cheksiz.'
                : `Kuniga ${cloud.credits?.freeLimit ?? 15} bepul so‘rov + bonus ${cloud.credits?.bonus ?? 0}. Har kuni 00:00 (KST) da yangilanadi.`}
            </p>
          </div>

          <Label className="mt-4">Do‘stni taklif qilish</Label>
          <div className="flex items-center gap-1.5 rounded-[11px] bg-inset px-2.5 py-2">
            <span className="t-caption min-w-0 flex-1 truncate" lang="ko">
              {referral?.referralLink || cloud.referralLink || '—'}
            </span>
            <button
              type="button"
              onClick={() => void copyReferral()}
              aria-label="Taklif havolasini nusxalash"
              data-testid="settings-referral-copy"
              className={cx('tap grid h-7 w-7 place-items-center rounded-full', copied ? 'bg-good text-white' : 'bg-card text-accent')}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
            {'share' in navigator && (
              <button
                type="button"
                onClick={() =>
                  void navigator
                    .share?.({ title: 'Iqra', text: 'Koreys tilini birga o‘rganamiz!', url: referral?.referralLink || cloud.referralLink })
                    .catch(() => undefined)
                }
                aria-label="Taklif havolasini ulashish"
                className="tap grid h-7 w-7 place-items-center rounded-full bg-card text-accent"
              >
                <Share2 size={12} />
              </button>
            )}
          </div>
          <p className="t-caption mt-1.5 text-ink2">
            Do‘stingiz tasdiqlagach ikkalangizga +25 kredit. Taklif qilinganlar:{' '}
            <span className="font-semibold text-ink">{referral?.referralCount ?? cloud.credits?.referralCount ?? 0}</span>
          </p>
        </Section>

        {/* ── the 1 GB vault ─────────────────────────────────────────────── */}
        <Section
          title="Fayllar va xotira (1 GB)"
          note={
            signedIn
              ? 'Har bir hisob uchun 1 GB shaxsiy saqlash joyi. Fayllar Cloudflare R2 da, ro‘yxat D1 da.'
              : 'Fayl saqlash uchun hisobingizga kiring.'
          }
        >
          <div className="flex items-center gap-2">
            <HardDrive size={16} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between">
                <span className="num t-secondary font-semibold text-ink">
                  {fmtBytes(usedBytes)} / {fmtBytes(quotaBytes)}
                </span>
                <span className="num t-caption text-ink3">{pctUsed}%</span>
              </div>
              <div className="bar mt-1.5">
                <i style={{ width: `${Math.max(pctUsed, 1)}%`, background: pctUsed > 90 ? '#D93A3A' : undefined }} />
              </div>
            </div>
          </div>

          <input
            ref={picker}
            type="file"
            multiple
            className="hidden"
            aria-label="Fayl yuklash"
            onChange={(e) => void upload(e.target.files)}
          />
          <button
            type="button"
            onClick={() => picker.current?.click()}
            disabled={!signedIn || fileBusy}
            data-testid="settings-upload"
            className="btn-quiet tap mt-3 w-full justify-center text-[13.5px] disabled:opacity-50"
          >
            {fileBusy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} className="text-accent" />}
            Fayl yuklash (PDF, rasm, matn)
          </button>

          {fileMsg && (
            <p className={cx('t-caption mt-2', fileMsg.ok ? 'text-good' : 'text-bad')} role="status">
              {fileMsg.text}
            </p>
          )}

          {files.length === 0 ? (
            <p className="t-caption mt-3 text-ink3">
              Hozircha bo‘sh. AI Ustozga biriktirgan o‘quv PDF va rasmlaringiz ham shu yerga saqlanadi.
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5" data-testid="settings-files">
              {files.map((f) => (
                <li key={f.id} className="flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="t-secondary block truncate font-semibold text-ink">{f.name}</span>
                    <span className="t-caption block text-ink3">
                      {fmtBytes(f.size)}
                      {f.purpose === 'ai' ? ' · AI Ustozdan' : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`${f.name} yuklab olish`}
                    onClick={() => void downloadFile(f).catch(() => setFileMsg({ ok: false, text: 'Yuklab olinmadi.' }))}
                    className="tap grid h-8 w-8 place-items-center rounded-full text-accent"
                  >
                    <Download size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`${f.name} o‘chirish`}
                    onClick={() => void removeFile(f)}
                    className="tap grid h-8 w-8 place-items-center rounded-full text-ink3"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* ── @iqra_uz_bot — per-user Telegram bot ──────────────────────── */}
        <Section
          title="@iqra_uz_bot — Telegram bot"
          note="Hisobingizni Telegram botga ulang: /stats, /review buyruqlari va imtihon, sertifikat hamda turtki bildirishnomalari."
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white" style={{ background: '#229ED9' }}>
              <Send size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-secondary font-semibold text-ink" data-testid="tg-status">
                {tg?.linked ? '@iqra_uz_bot ulangan ✓' : '@iqra_uz_bot ulanmagan'}
              </p>
              <p className="t-caption text-ink3">
                {tg?.linked ? 'Telegramda /stats, /review va /progress yuboring.' : 'Bir bosishda ulang — kod kiritish shart emas.'}
              </p>
            </div>
            <span className={cx('shrink-0', tg?.linked ? 'chip-good' : 'chip-grey')}>{tg?.linked ? 'Ulangan' : 'Ulanmagan'}</span>
          </div>

          {!tg?.linked ? (
            <button
              type="button"
              onClick={() => void connectTelegram()}
              disabled={tgBusy}
              data-testid="tg-connect"
              className="btn-primary tap mt-3 min-h-[48px] text-[14.5px]"
            >
              <Send size={16} /> Connect @iqra_uz_bot
            </button>
          ) : (
            <>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] bg-inset px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="t-secondary font-semibold text-ink">Telegram bildirishnomalari</p>
                  <p className="t-caption text-ink3">Imtihon, sertifikat va turtki xabarlari</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(tg?.notify)}
                  aria-label="Telegram bildirishnomalari"
                  onClick={() => void toggleTgNotify()}
                  data-testid="tg-notify-toggle"
                  className={cx(
                    'tap relative h-7 w-12 shrink-0 rounded-full transition-colors',
                    tg?.notify ? 'bg-accent' : 'bg-track',
                  )}
                >
                  <span
                    className={cx(
                      'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform',
                      tg?.notify ? 'translate-x-[22px]' : 'translate-x-0.5',
                    )}
                  />
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => void sendTgTest()} disabled={tgBusy} data-testid="tg-test" className="btn-quiet tap h-10 min-h-0 flex-1 text-[12.5px]">
                  Test xabar
                </button>
                <button type="button" onClick={() => void refreshTg()} disabled={tgBusy} data-testid="tg-refresh" className="btn-quiet tap h-10 min-h-0 flex-1 text-[12.5px]">
                  Holatni yangilash
                </button>
              </div>
            </>
          )}
          {tgNote && (
            <p className="t-caption mt-2 text-ink2" role="status" data-testid="tg-note">
              {tgNote}
            </p>
          )}
          <p className="t-caption mt-2 text-ink3">
            Buyruqlar: /start · /stats · /progress · /review · Ilova: iqra.useclasspilot.com
          </p>
        </Section>

        {/* ── install the PWA ─────────────────────────────────────────────── */}
        <Section
          title="Ilovani o‘rnatish"
          note="Iqra ni iPhone, Android, Mac yoki Windows qurilmangizga o‘rnating — App Store yoki Play Store kerak emas."
        >
          <button
            type="button"
            onClick={() => setInstallOpen(true)}
            data-testid="settings-install"
            className="btn-primary tap min-h-[48px] w-full text-[15px]"
          >
            <Download size={17} />
            Ilovani o‘rnatish
          </button>
          <p className="t-caption mt-2 text-ink3" data-testid="settings-install-status">
            {install.standalone || install.installed
              ? 'Iqra allaqachon ushbu qurilmaga o‘rnatilgan.'
              : install.canPrompt
                ? '1 bosishda o‘rnatish tayyor — tugmani bosing.'
                : 'Qurilmangizga mos qadamlar ko‘rsatiladi (iPhone, Android, Mac, Windows).'}
          </p>
        </Section>
          </div>

          {/* ── RIGHT · study, AI & account ─────────────────────────────── */}
          <div className="min-w-0">
        {/* ── display & study ──────────────────────────────────────────────── */}
        <Section title="Til va o‘qish" note="Kunlik maqsad va ovoz tezligi darhol qo‘llanadi.">
          <Label>Interfeys tili</Label>
          <Segmented2
            testId="settings-uilang"
            items={[
              { key: 'uz', label: 'O‘zbekcha' },
              { key: 'en', label: 'English' },
            ]}
            value={s.uiLang}
            onChange={(v) => actions.setUiLang(v as 'uz' | 'en')}
          />
          <p className="t-caption mt-1.5 text-ink3">
            Butun ilova, mashqlar izohi va AI Ustoz javobi shu tilda ko‘rinadi.
          </p>

          <Label className="mt-4">Yo‘nalish</Label>
          <Segmented2
            testId="settings-track"
            items={[
              { key: 'general', label: 'Umumiy' },
              { key: 'topik', label: 'TOPIK' },
              { key: 'kiip', label: 'KIIP' },
            ]}
            value={s.track}
            onChange={(v) => actions.setTrack(v as StudyTrack)}
          />
          <p className="t-caption mt-1.5 text-ink3">
            Bugun, Mashq, Sinov, videolar va Natija tanlangan yo‘nalishga moslashadi.
          </p>

          <Label className="mt-4">Til</Label>
          <Segmented2
            testId="settings-lang"
            items={[
              { key: 'uz', label: 'Oʻzbekcha' },
              { key: 'both', label: '한국어 + Oʻzbekcha' },
            ]}
            value={s.lang}
            onChange={(v) => actions.setLang(v as 'uz' | 'both')}
          />

          <Label className="mt-4">Kunlik maqsad</Label>
          <div className="grid grid-cols-3 gap-2" data-testid="settings-tier">
            {(Object.keys(GOAL_LABEL) as Tier[]).map((tier) => {
              const on = s.tier === tier
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => actions.setTier(tier)}
                  aria-pressed={on}
                  className={cx(
                    'tap rounded-[14px] border px-2 py-2.5 text-center',
                    on ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
                  )}
                >
                  <span className={cx('num block text-[15px] font-bold', on ? 'text-accent' : 'text-ink')}>{GOAL_LABEL[tier].minutes}</span>
                  <span className={cx('t-caption block', on ? 'text-accent' : 'text-ink3')}>{GOAL_LABEL[tier].title.split(' ')[0]} daq.</span>
                </button>
              )
            })}
          </div>

          <Label className="mt-4">Ovoz tezligi</Label>
          <Segmented2
            testId="settings-rate"
            items={[
              { key: '0.8', label: '0.8×' },
              { key: '1', label: '1.0×' },
              { key: '1.2', label: '1.2×' },
            ]}
            value={String(s.audioRate)}
            onChange={(v) => {
              const rate = Number(v) as 0.8 | 1 | 1.2
              actions.setAudioRate(rate)
              player.setRate(rate)
              void speak('안녕하세요', { rate })
            }}
          />
        </Section>

        {/* ── appearance ───────────────────────────────────────────────────── */}
        <Section title="Ko‘rinish" note="Kunduzgi va tungi rejim — barcha kartalar, tugmalar va varaqlar birga o‘zgaradi.">
          <div className="grid grid-cols-3 gap-2" data-testid="settings-theme">
            {(
              [
                ['light', 'Kunduzgi', Sun],
                ['dark', 'Tungi', Moon],
                ['system', 'Tizim', SunMoon],
              ] as const
            ).map(([value, label, Icon]) => {
              const on = themeChoice === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={(e) => setTheme(value as ThemeChoice, { x: e.clientX, y: e.clientY })}
                  aria-pressed={on}
                  className={cx(
                    'tap flex flex-col items-center gap-1.5 rounded-[14px] border py-3',
                    on ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
                  )}
                >
                  <Icon size={18} />
                  <span className="text-[12px] font-semibold">{label}</span>
                </button>
              )
            })}
          </div>
        </Section>

        {/* ── AI ──────────────────────────────────────────────────────────── */}
        <Section
          title="AI va kalit"
          note={
            engines.length > 0
              ? `Server hozir javob bera oladi: ${engines.map(engineName).join(' · ')}.`
              : 'Serverning AI holati noma’lum — internetni tekshiring.'
          }
        >
          <Label>AI dvigateli</Label>
          <div className="space-y-1.5" data-testid="settings-engine">
            {(
              [
                ['auto', 'Auto (Gemini → Upstage → OpenRouter → Workers AI)', 'Eng yaxshi mavjud dvigatel tanlanadi'],
                ['gemini', 'Google Gemini', 'Rasm va PDF ni o‘zi o‘qiydi'],
                ['upstage', 'Upstage Solar Pro', 'Document Parse bilan skanerlangan varaqani o‘qiydi'],
                ['openrouter', 'OpenRouter (free)', 'Matn uchun zaxira'],
                ['workers_ai', 'Cloudflare Workers AI', 'Serverning o‘z modeli'],
              ] as const
            ).map(([value, title, note]) => {
              const on = s.engine === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => actions.setEngine(value as EngineChoice)}
                  aria-pressed={on}
                  className={cx(
                    'tap flex w-full items-center gap-2.5 rounded-[13px] border px-3 py-2.5 text-left',
                    on ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
                  )}
                >
                  <span className={cx('grid h-4 w-4 shrink-0 place-items-center rounded-full border', on ? 'border-accent bg-accent' : 'border-ink3')}>
                    {on && <span className="h-1.5 w-1.5 rounded-full bg-card" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="t-secondary block font-semibold text-ink">{title}</span>
                    <span className="t-caption block text-ink3">{note}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-4 rounded-[14px] border border-hairline bg-card p-3.5">
            <p className="t-secondary flex items-center gap-1.5 font-semibold text-ink">
              <KeyRound size={14} className="text-accent" /> Shaxsiy API kalit
            </p>
            <p className="t-caption mt-1 text-ink2">
              O‘z kalitingiz AES-256-GCM bilan shifrlanib D1 da saqlanadi; kalitning oxirgi 4 belgisidan boshqasi
              hech qachon qaytarilmaydi.
            </p>

            {keys.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {keys.map((k) => (
                  <div key={k.provider} className="flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-2">
                    <span className="t-secondary flex-1 font-semibold text-ink">{engineName(k.provider)}</span>
                    <span className="num t-caption text-ink2">…{k.last4}</span>
                    <button
                      type="button"
                      aria-label={`${k.provider} kalitini o‘chirish`}
                      onClick={() => void removePersonalKey(k.provider as 'gemini' | 'upstage' | 'openrouter')}
                      className="tap grid h-7 w-7 place-items-center rounded-full text-ink3"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 flex gap-1.5">
              {(['gemini', 'upstage', 'openrouter'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProvider(p)}
                  aria-pressed={provider === p}
                  className={cx(
                    'tap flex-1 rounded-[10px] border py-1.5 text-[12px] font-semibold',
                    provider === p ? 'border-accent bg-accentSoft text-accent' : 'border-hairline text-ink2',
                  )}
                >
                  {givenKeys.includes(p) ? `${engineName(p)} ✓` : engineName(p)}
                </button>
              ))}
            </div>

            <div className="mt-2 flex gap-2">
              <input
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder={provider === 'gemini' ? 'AIza…' : provider === 'upstage' ? 'up_…' : 'sk-or-…'}
                aria-label="API kalit"
                data-testid="settings-key-input"
                className="t-body h-[44px] min-w-0 flex-1 rounded-[12px] border border-hairline bg-inset px-3 text-ink outline-none placeholder:text-ink3 focus:border-accent"
              />
              <button
                type="button"
                onClick={() => void savePersonalKey()}
                disabled={keyBusy || keyDraft.trim().length < 12}
                className="tap h-[44px] shrink-0 rounded-[12px] bg-accent px-4 text-[13px] font-semibold text-white disabled:bg-inset disabled:text-ink3"
                data-testid="settings-key-save"
              >
                {keyBusy ? <Loader2 size={15} className="animate-spin" /> : 'Saqlash'}
              </button>
            </div>
            {keyMsg && (
              <p className={cx('t-caption mt-2', keyMsg.ok ? 'text-good' : 'text-bad')} role="status" data-testid="settings-key-status">
                {keyMsg.text}
              </p>
            )}
          </div>
        </Section>

        {/* ── account ──────────────────────────────────────────────────────── */}
        <Section title="Hisob" note={cloud.email ? `Kirgan: ${cloud.email}` : 'Mehmon sifatida ishlayapsiz.'}>
          <button type="button" onClick={onRetake} className="btn-quiet tap w-full justify-start" data-testid="settings-retake">
            <RotateCcw size={16} className="text-accent" />
            Joylashtirish testini qaytadan topshirish
          </button>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="btn-quiet tap mt-2 w-full justify-start text-bad"
            data-testid="settings-reset"
          >
            <TriangleAlert size={16} />
            Progressni tozalash (shu qurilmada)
          </button>

          {confirmReset && (
            <div className="mt-2 rounded-[14px] border border-bad/40 bg-badSoft p-3">
              <p className="t-secondary text-bad">
                Kartalar, xatolar, imtihon natijalari va kunlik belgilar o‘chadi. Hisobingiz qoladi.
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => setConfirmReset(false)} className="btn-quiet tap h-10 flex-1 text-[13px]">
                  Bekor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    actions.resetProgress()
                    setConfirmReset(false)
                  }}
                  className="tap h-10 flex-1 rounded-btn bg-bad text-[13px] font-semibold text-white"
                  data-testid="settings-reset-confirm"
                >
                  Tozalash
                </button>
              </div>
            </div>
          )}

          {cloud.status !== 'guest' && cloud.status !== 'local' && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="btn-quiet tap mt-2 w-full justify-start"
              data-testid="settings-signout"
            >
              <CircleUser size={16} />
              Chiqish
            </button>
          )}

          {/* App Store 5.1.1(v): deleting the account happens in the app, not by writing to support. */}
          {signedIn && (
            <button
              type="button"
              onClick={() => {
                setDeleteOpen(true)
                setDeleteError('')
                setDeleteWord('')
              }}
              className="tap mt-2 inline-flex min-h-[48px] w-full items-center justify-start gap-2 rounded-btn border border-bad/40 bg-badSoft px-5 text-[15px] font-semibold text-bad"
              data-testid="settings-delete"
            >
              <Trash2 size={16} />
              Hisobni butunlay o‘chirish
            </button>
          )}

          {deleteOpen && (
            <div className="mt-2 rounded-[16px] border border-bad/40 bg-badSoft p-3.5" data-testid="settings-delete-panel">
              <div className="flex items-start gap-2">
                <TriangleAlert size={17} className="mt-[1px] shrink-0 text-bad" />
                <div className="min-w-0">
                  <p className="t-secondary font-bold text-bad">Bu amal qaytarilmaydi</p>
                  <p className="t-caption mt-1 text-ink2">
                    O‘chadi: <span className="font-semibold text-ink">{cloud.email || 'hisobingiz'}</span>, 1 GB
                    xotiradagi barcha fayllar, AI Ustoz suhbatlari, o‘quv progressi, .handle, Jamoa postlari va
                    sertifikatlar. Hech qanday nusxa qolmaydi.
                  </p>
                </div>
              </div>

              <label className="mt-2.5 block">
                <span className="t-caption font-semibold text-ink2">
                  Tasdiqlash uchun emailingizni yozing
                </span>
                <input
                  value={deleteWord}
                  onChange={(e) => setDeleteWord(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder={cloud.email || 'email'}
                  data-testid="settings-delete-word"
                  className="field mt-1"
                />
              </label>

              {deleteError && (
                <p className="t-caption mt-2 rounded-[10px] bg-card px-2.5 py-1.5 text-bad" data-testid="settings-delete-error">
                  {deleteError}
                </p>
              )}

              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deleteBusy}
                  className="btn-quiet tap h-10 flex-1 text-[13px]"
                >
                  Bekor
                </button>
                <button
                  type="button"
                  disabled={deleteBusy || deleteWord.trim().toLowerCase() !== (cloud.email || '').trim().toLowerCase()}
                  onClick={() => void removeAccount(deleteWord)}
                  data-testid="settings-delete-confirm"
                  className="tap h-10 flex-1 rounded-btn bg-bad text-[13px] font-semibold text-white disabled:opacity-50"
                >
                  {deleteBusy ? 'O‘chirilmoqda…' : 'Butunlay o‘chirish'}
                </button>
              </div>
            </div>
          )}
        </Section>

        {blocked.length > 0 && (
          <Section title="Bloklanganlar" note="Bloklagan odamlaringizning postlari va hikoyalari sizga ko‘rinmaydi.">
            <ul className="space-y-1.5" data-testid="settings-blocked">
              {blocked.map((b) => (
                <li key={b.handle} className="flex items-center gap-2 rounded-[12px] bg-inset px-3 py-2">
                  <Ban size={13} className="shrink-0 text-bad" />
                  <span className="t-secondary min-w-0 flex-1 truncate font-semibold text-ink">{b.handle}</span>
                  <button
                    type="button"
                    onClick={() => void liftBlock(b.handle)}
                    data-testid="settings-unblock"
                    className="tap shrink-0 rounded-full bg-card px-2.5 py-1 text-[11.5px] font-semibold text-accent"
                  >
                    Blokdan chiqarish
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Xavfsizlik va huquqiy" note="O‘qib chiqing — savol bo‘lsa, Aloqa orqali yozing.">
          <div className="grid grid-cols-2 gap-2" data-testid="settings-legal">
            {QUICK_LINKS.map((key) => {
              const Icon = INFO_ICONS[key]
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInfoOpen(key)}
                  data-testid={`settings-legal-${key}`}
                  className="tap flex min-h-[46px] items-center gap-2 rounded-[12px] bg-inset px-3 text-left text-[12.5px] font-semibold text-ink2"
                >
                  <Icon size={14} className="shrink-0 text-accent" />
                  <span className="min-w-0 truncate">{INFO_DOCS[key].nav}</span>
                </button>
              )
            })}
          </div>
        </Section>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2">
          <img src="/iqra-logo.png" alt="" aria-hidden className="h-6 w-6 shrink-0 object-contain" />
          <p className="t-caption text-ink3">
            Iqra · Koreys tili, KIIP &amp; TOPIK taʼlim platformasi · © 2026 Iqra · South Korea
          </p>
        </div>
        </div>
      </div>
      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
      <InfoSheet open={infoOpen !== null} doc={infoOpen} onClose={() => setInfoOpen(null)} onNavigate={setInfoOpen} />
    </div>
  )
}

const fmtBytes = (bytes: number) => {
  if (!bytes || bytes < 1) return '0 MB'
  const mb = bytes / 1024 / 1024
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`
  if (mb >= 1) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const engineName = (id: string) =>
  id === 'gemini'
    ? 'Google Gemini'
    : id === 'upstage'
      ? 'Upstage'
      : id === 'openrouter'
        ? 'OpenRouter'
        : id === 'workers_ai'
          ? 'Workers AI'
          : id === 'cache'
            ? 'kesh'
            : id

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-4">
      <p className="t-micro text-ink3">{title.toUpperCase()}</p>
      {note ? <p className="t-caption mt-0.5 text-ink2">{note}</p> : null}
      <div className="card mt-2.5 p-3.5" data-testid={`settings-section-${title.replace(/\s+/g, '-').toLowerCase()}`}>
        {children}
      </div>
    </section>
  )
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx('t-caption mb-1.5 font-semibold text-ink2', className)}>{children}</p>
}

function Segmented2({
  items,
  value,
  onChange,
  testId,
}: {
  items: { key: string; label: string }[]
  value: string
  onChange: (v: string) => void
  testId?: string
}) {
  return (
    <div className="flex rounded-full bg-inset p-1" data-testid={testId}>
      {items.map((it) => {
        const on = it.key === value
        return (
          <button
            key={it.key}
            type="button"
            onClick={() => onChange(it.key)}
            data-testid={testId ? `${testId}-${it.key}` : undefined}
            aria-pressed={on}
            className={cx(
              'flex-1 rounded-full py-1.5 text-[12.5px] font-semibold transition-colors',
              on ? 'bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,.10)]' : 'text-ink2',
            )}
          >
            {it.label}
          </button>
        )
      })}
    </div>
  )
}
