import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AtSign,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  Globe,
  HardDrive,
  KeyRound,
  Languages,
  Loader2,
  Link2,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Palette,
  Pencil,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Star,
  Sun,
  SunMoon,
  Trash2,
  TriangleAlert,
  Upload,
  Zap,
  type LucideIcon,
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
  linkEmailProvider,
  linkEmailStart,
  linkEmailVerify,
  linkStart,
  listFiles,
  listIdentities,
  listKeys,
  saveKey,
  signOut,
  refreshTelegram,
  saveDailyGoal,
  telegramLink,
  telegramPrefs,
  telegramTest,
  unlinkProvider,
  updateName,
  uploadFile,
  useCloud,
  type CloudIdentity,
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
import { pick, t } from '../lib/i18n'
import { HANGUL, HANGUL_TOTAL } from '../data/hangul'
import { levelOf, trackPct } from '../data/tracks'

/**
 * Settings — iOS-style grouped cards (max-w-3xl): Profil · Sozlamalar · Hisob & Xavfsizlik.
 *
 * Every row is one crisp line (icon tile · label · current value · chevron) and opens its controls in
 * place; the theme pill (Avto | Kun | Tun → system / light / dark), the red «Hisobdan chiqish» and
 * «Hisobni o‘chirish» rows are always visible at the bottom of the account card.
 *
 *   Profil        profile hero, .handle + AI credits, 1 GB files vault
 *   Sozlamalar    language / track / goal / speed, Telegram + install, AI & key, study progress, theme
 *   Hisob & Xavfsizlik  linked accounts, security & legal, sign out, delete account
 */

type AccId = 'til' | 'handle' | 'fayllar' | 'telegram' | 'ai' | 'progress' | 'ulanish' | 'xavfsizlik'

export function Settings({ onClose, onRetake }: { onClose: () => void; onRetake: () => void }) {
  const s = useApp()
  const cloud = useCloud()
  const { choice: themeChoice, setTheme } = useTheme()
  const lang = s.uiLang
  const L = (uz: string, en: string) => pick(uz, en)
  void lang

  const [openId, setOpenId] = useState<AccId | null>(null)
  const toggle = (id: AccId) => setOpenId((cur) => (cur === id ? null : id))

  const [tgBusy, setTgBusy] = useState(false)
  const [tgNote, setTgNote] = useState('')
  const tg = cloud.telegram

  /* v16 · Linked accounts — Google / KakaoTalk / Telegram / Email on this ONE user_id (#10173 · #10714) */
  const [identities, setIdentities] = useState<CloudIdentity[]>(cloud.identities ?? [])
  const [identitiesAvailable, setIdentitiesAvailable] = useState({ google: true, kakao: true, telegram: true, email: true })
  const [primaryEmail, setPrimaryEmail] = useState('')
  const [emailOpen, setEmailOpen] = useState(false)
  const [emailDraft, setEmailDraft] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [emailBusy, setEmailBusy] = useState(false)
  const [linkBusy, setLinkBusy] = useState('')
  const [linkNote, setLinkNote] = useState<{ ok: boolean; text: string } | null>(null)
  const providerName = (p: string) => (p === 'google' ? 'Google' : p === 'kakao' ? 'KakaoTalk' : p === 'telegram' ? 'Telegram' : p === 'email' ? 'Email' : p)

  const connectTelegram = async () => {
    setTgBusy(true)
    setTgNote('')
    const res = await telegramLink()
    setTgBusy(false)
    if (res?.url) {
      window.open(res.url, '_blank', 'noopener,noreferrer')
      setTgNote(
        L(
          'Telegram ochiladi — «Start» tugmasini bosing, keyin «Holatni yangilash» ni bosing.',
          'Telegram opens — press «Start», then tap «Refresh status».',
        ),
      )
    } else {
      setTgNote(
        L(
          'Telegram havolasi olinmadi — internetni tekshirib qayta urinib ko‘ring.',
          'Could not get the Telegram link — check the connection and try again.',
        ),
      )
    }
  }
  const toggleTgNotify = async () => {
    const res = await telegramPrefs(!(tg?.notify ?? false))
    setTgNote(
      res
        ? res.notify
          ? L('Telegram bildirishnomalari yoqildi.', 'Telegram notifications turned on.')
          : L('Telegram bildirishnomalari o‘chirildi.', 'Telegram notifications turned off.')
        : L('O‘zgartirib bo‘lmadi.', 'Could not change it.'),
    )
  }
  const sendTgTest = async () => {
    setTgBusy(true)
    const sent = await telegramTest()
    setTgBusy(false)
    setTgNote(
      sent
        ? L('Test xabari Telegramga yuborildi ✓', 'Test message sent to Telegram ✓')
        : L('Yuborilmadi — bot hali ulanmagan bo‘lishi mumkin.', 'Not sent — the bot may not be connected yet.'),
    )
  }
  const refreshTg = async () => {
    setTgBusy(true)
    const st = await refreshTelegram()
    setTgBusy(false)
    setTgNote(
      st?.linked
        ? L('Telegram ulandi ✓', 'Telegram connected ✓')
        : L('Hali ulanmagan — Telegramda «Start» ni bosing.', 'Not connected yet — press «Start» in Telegram.'),
    )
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
    void listIdentities().then((res) => {
      if (!res) return
      setIdentities(res.identities)
      setIdentitiesAvailable(res.available)
      setPrimaryEmail(res.primaryEmail || '')
    })
  }, [signedIn])

  // Coming back from Google / Kakao link mode (?linked=google): open «Ulangan hisoblar» and say what happened.
  useEffect(() => {
    try {
      const url = new URL(window.location.href)
      const linked = url.searchParams.get('linked')
      if (!linked) return
      const err = url.searchParams.get('linked_error')
      setOpenId('ulanish')
      if (err === 'conflict') {
        setLinkNote({
          ok: false,
          text: t(`${providerName(linked)} allaqachon boshqa Iqra hisobiga ulangan. O‘sha hisobdan uzib, keyin bu yerda qayta ulang.`),
        })
      } else {
        setLinkNote({ ok: true, text: t(`${providerName(linked)} ulandi ✓ — endi u shu hisobga kiradi.`) })
      }
      url.searchParams.delete('linked')
      url.searchParams.delete('linked_error')
      window.history.replaceState(null, '', url.toString())
    } catch {
      /* no url to read */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const refreshIdentities = async () => {
    const res = await listIdentities()
    if (res) {
      setIdentities(res.identities)
      setIdentitiesAvailable(res.available)
      setPrimaryEmail(res.primaryEmail || '')
    }
    return res
  }

  /* v16.4 · email link for a Telegram/Kakao-only account: 6-digit code proves the address and, if
   * an older Iqra account already owns it, folds this provider-only account into that one (#10714). */
  const sendEmailLinkCode = async () => {
    const email = emailDraft.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLinkNote({ ok: false, text: L('Email manzilni to‘g‘ri yozing.', 'Enter a valid email address.') })
      return
    }
    setEmailBusy(true)
    setLinkNote(null)
    const res = await linkEmailStart(email)
    setEmailBusy(false)
    if (!res.ok) {
      setLinkNote({ ok: false, text: res.message || L('Kod yuborilmadi — qayta urinib ko‘ring.', 'Could not send the code — try again.') })
      return
    }
    if (res.alreadyLinked) {
      if (res.identities) setIdentities(res.identities)
      setEmailOpen(false)
      setLinkNote({ ok: true, text: L('Bu email allaqachon shu hisobga ulangan ✓', 'This email is already linked to this account ✓') })
      return
    }
    setEmailSent(true)
    setLinkNote({
      ok: true,
      text: res.mergingAccount
        ? L(
            'Kod yuborildi. Bu email eski Iqra hisobingizga tegishli — tasdiqlasangiz, hozirgi hisobingiz o‘sha hisobga qo‘shiladi (progress saqlanadi).',
            'Code sent. This email belongs to an existing Iqra account — verify to fold this account into it (progress is kept).',
          )
        : L('6 xonali kod emailingizga yuborildi — 10 daqiqa amal qiladi.', 'A 6-digit code was sent to your email — valid for 10 minutes.'),
    })
  }

  const verifyEmailLinkCode = async () => {
    setEmailBusy(true)
    setLinkNote(null)
    const res = await linkEmailVerify(emailDraft.trim(), emailCode)
    setEmailBusy(false)
    if (!res.ok) {
      setLinkNote({ ok: false, text: res.message || L('Kod xato yoki eskirgan — qayta urinib ko‘ring.', 'That code is wrong or expired — try again.') })
      return
    }
    if (res.identities) setIdentities(res.identities)
    setEmailOpen(false)
    setEmailSent(false)
    setEmailCode('')
    setLinkNote({
      ok: true,
      text: res.switched
        ? L('Email tasdiqlandi ✓ — hisoblaringiz birlashtirildi va siz shu hisobga o‘tdingiz.', 'Email verified ✓ — your accounts were merged and you are now on that account.')
        : L('Email ulandi ✓ — endi bu manzilga kod kelganda ham shu hisob ochiladi.', 'Email linked ✓ — a code sent to this address now opens this same account.'),
    })
    const fresh = await refreshIdentities()
    if (fresh?.primaryEmail) setPrimaryEmail(fresh.primaryEmail)
  }

  const connectIdentity = async (provider: 'google' | 'kakao' | 'telegram' | 'email') => {
    setLinkBusy(provider)
    setLinkNote(null)
    if (provider === 'email') {
      if (primaryEmail) {
        const res = await linkEmailProvider()
        setLinkBusy('')
        if (res.ok) {
          if (res.identities) setIdentities(res.identities)
          setLinkNote({ ok: true, text: L('Email ulandi ✓ — endi shu manzilga kod kelganda ham shu hisob ochiladi.', 'Email linked ✓ — a code sent to this address now opens this same account.') })
        } else {
          setLinkNote({ ok: false, text: res.message || L('Email ulanmadi — qayta urinib ko‘ring.', 'Could not link email — try again.') })
        }
        return
      }
      setLinkBusy('')
      setEmailOpen((v) => !v)
      setEmailSent(false)
      setEmailCode('')
      return
    }
    if (provider === 'telegram') {
      const res = await telegramLink()
      setLinkBusy('')
      if (res?.url) {
        window.open(res.url, '_blank', 'noopener,noreferrer')
        setLinkNote({
          ok: true,
          text: L(
            'Telegramda «Start» ni bosing, so‘ng bu yerdagi «Holatni yangilash» ni bosing — Telegram shu hisobga ulanadi.',
            'Press Start in Telegram, then tap «Refresh status» here — Telegram is linked to this account.',
          ),
        })
      } else {
        setLinkNote({ ok: false, text: L('Telegram havolasi olinmadi — qayta urinib ko‘ring.', 'Could not get the Telegram link — try again.') })
      }
      return
    }
    const res = await linkStart(provider)
    setLinkBusy('')
    if (res.url) {
      window.location.href = res.url
      return
    }
    setLinkNote({ ok: false, text: res.message || L('Ulash boshlanmadi — qayta urinib ko‘ring.', 'Could not start linking — try again.') })
  }

  const disconnectIdentity = async (provider: 'google' | 'kakao' | 'telegram' | 'email') => {
    setLinkBusy(provider)
    setLinkNote(null)
    const res = await unlinkProvider(provider)
    setLinkBusy('')
    if (res.ok) {
      if (res.identities) setIdentities(res.identities)
      if (provider === 'telegram') void refreshTelegram()
      setLinkNote({ ok: true, text: L(`${providerName(provider)} uzildi.`, `${providerName(provider)} unlinked.`) })
    } else {
      setLinkNote({
        ok: false,
        text: L(
          'Bu hisobga kirishning yagona usuli — avval boshqa usulni ulang yoki parolingizni saqlang.',
          'That is your only way to sign in — connect another method first.',
        ),
      })
    }
  }

  const identityOf = (p: CloudIdentity['provider']) => identities.find((i) => i.provider === p) ?? null
  const emailIdentities = identities.filter((i) => i.provider === 'email' && i.email)
  const emailLinked = emailIdentities.length > 0
  const LINK_PROVIDERS = ['google', 'kakao', 'telegram', 'email'] as const
  const linkedCount = LINK_PROVIDERS.filter((p) => (p === 'email' ? emailIdentities.length > 0 : Boolean(identityOf(p)))).length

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
      setKeyMsg({
        ok: true,
        text: L(
          `Saqlandi — …${res.last4}. ${res.models.length} model ko‘rindi.`,
          `Saved — …${res.last4}. ${res.models.length} models found.`,
        ),
      })
    } catch (e) {
      setKeyMsg({ ok: false, text: e instanceof Error ? e.message : L('Kalit saqlanmadi.', 'The key was not saved.') })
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
      setKeyMsg({ ok: true, text: L('Kalit o‘chirildi.', 'Key deleted.') })
    } catch {
      setKeyMsg({ ok: false, text: L('O‘chirilmadi — qaytadan urinib ko‘ring.', 'Not deleted — please try again.') })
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
      setFileMsg({ ok: true, text: L('Fayl 1 GB xotirangizga saqlandi.', 'File saved to your 1 GB storage.') })
    } catch (e) {
      setFileMsg({ ok: false, text: e instanceof Error ? e.message : L('Yuklanmadi.', 'Upload failed.') })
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
    } catch {
      setFileMsg({ ok: false, text: L('O‘chirilmadi.', 'Not deleted.') })
    } finally {
      setFileBusy(false)
    }
  }

  const saveName = async () => {
    const next = nameDraft.trim()
    if (next.length < 2) {
      setNameMsg(L('Kamida 2 harf.', 'At least 2 characters.'))
      return
    }
    setNameBusy(true)
    setNameMsg('')
    try {
      await updateName(next)
      setEditingName(false)
      setNameMsg(L('Saqlandi.', 'Saved.'))
    } catch (e) {
      setNameMsg(e instanceof Error ? e.message : L('Saqlanmadi.', 'Not saved.'))
    } finally {
      setNameBusy(false)
    }
  }

  const saveMyHandle = async () => {
    const value = handleDraft.trim().replace(/^\./, '').toLowerCase()
    if (!/^[a-z0-9_]{3,20}$/.test(value)) {
      setHandleMsg({ ok: false, text: L('3–20 belgi: a–z, 0–9 va _', '3–20 characters: a–z, 0–9 and _') })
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
      setHandleMsg({ ok: true, text: L(`${res.handle} saqlandi.`, `${res.handle} saved.`) })
      setHandleDraft('')
    } catch (e) {
      setHandleMsg({ ok: false, text: e instanceof Error ? e.message : L('Saqlanmadi.', 'Not saved.') })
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

  /* ── one-line summaries for each folded card ─────────────────────────────── */
  const hangulDone = HANGUL.filter((l) => s.hangul[l.id]).length
  const trackProgress = trackPct(s.track, s.stage, hangulDone, HANGUL_TOTAL, Boolean(s.headStart))
  const trackLevel = levelOf(s.track, trackProgress)
  const uiShort = s.uiLang === 'en' ? 'English' : 'O‘zbekcha'
  const goalMinutes = GOAL_LABEL[s.tier].minutes
  const creditsShort = cloud.credits?.unlimited
    ? '∞'
    : `${cloud.credits?.remaining ?? 0} ${L('kredit', 'credits')}`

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
      setDeleteError(
        e instanceof Error ? e.message : L('Hisobni o‘chirib bo‘lmadi — qayta urinib ko‘ring.', 'Could not delete the account — please try again.'),
      )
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

  const goalTitle = (tier: Tier) =>
    pick(GOAL_LABEL[tier].title, tier === 'core' ? 'Core' : tier === 'standard' ? 'Standard' : 'Full')
  const [tierNote, setTierNote] = useState<{ ok: boolean; text: string } | null>(null)
  const chooseTier = async (tier: Tier) => {
    actions.setTier(tier)
    setTierNote({
      ok: true,
      text: L(
        `Kunlik maqsad: ${GOAL_LABEL[tier].minutes} daqiqa (${goalTitle(tier)}) — Bugun rejasi yangilandi.`,
        `Daily goal: ${GOAL_LABEL[tier].minutes} min (${goalTitle(tier)}) — Bugun plan updated.`,
      ),
    })
    // Persist right away (placements.tier) so the goal never snaps back to an older placement tier (#10927).
    await saveDailyGoal(tier)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings">
      <header
        className="shrink-0 border-b border-hairline bg-canvas px-5 pb-2.5"
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
      >
        <div className="relative flex items-center justify-center">
          <button
            onClick={onClose}
            aria-label={L('Yopish', 'Close')}
            data-testid="settings-close"
            className="tap absolute left-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-ink active:bg-inset"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="t-title truncate px-11 text-center" data-testid="settings-title">
            {L('Sozlamalar', 'Settings')}
          </h1>
        </div>
      </header>

      <div
        className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(40px+env(safe-area-inset-bottom))] sm:px-6"
        style={{ overscrollBehavior: 'none' }}
      >
        <div className="mx-auto w-full max-w-3xl">
          {/* ── Profil ──────────────────────────────────────────────────────── */}
          <section
            className="mt-4 overflow-hidden rounded-card border border-hairline bg-card"
            data-testid="settings-group-profil"
          >
            <h2 className="px-4 pb-1.5 pt-3.5 text-[13px] font-bold tracking-[0.01em] text-ink">{L('Profil', 'Profile')}</h2>
            <div className="px-4 pb-4 pt-1" data-testid="settings-hero">
              <div className="flex items-center gap-3.5">
                <span
                  className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-[22px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(30,111,115,.6)]"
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
                        aria-label={L('Ism', 'Name')}
                        data-testid="settings-name-input"
                        className="t-headline h-[40px] min-w-0 flex-1 rounded-[11px] border border-accent bg-card px-2.5 text-ink"
                      />
                      <button
                        onClick={() => void saveName()}
                        disabled={nameBusy}
                        className="tap grid h-[40px] w-[40px] shrink-0 place-items-center rounded-[11px] bg-accent text-white disabled:bg-inset"
                        aria-label={L('Ismni saqlash', 'Save the name')}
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
                      <span className="t-headline truncate">{cloud.name || L('Ismingizni kiriting', 'Enter your name')}</span>
                      <Pencil size={12} className="shrink-0 text-ink3" />
                    </button>
                  )}
                  <p className="t-caption mt-0.5 flex items-center gap-1 truncate text-ink2">
                    <span className="min-w-0 break-all" lang="ko">
                      {cloud.email || L('Mehmon — hisob yo‘q', 'Guest — no account')}
                    </span>
                    {cloud.email && (
                      <span
                        className={cx('chip shrink-0 px-1.5 py-0', cloud.emailVerified ? 'bg-goodSoft text-good' : 'bg-badSoft text-bad')}
                        title={cloud.emailVerified ? L('Email tasdiqlangan', 'Email verified') : L('Email tasdiqlanmagan', 'Email not verified')}
                      >
                        <Check size={9} strokeWidth={4} />
                        {cloud.emailVerified ? L('tasdiqlangan', 'verified') : L('tasdiqlanmagan', 'unverified')}
                      </span>
                    )}
                  </p>
                  {nameMsg ? <p className="t-caption mt-1 text-ink3">{nameMsg}</p> : null}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-[14px] bg-inset px-2 py-2.5 text-center">
                  <p className="num flex items-center justify-center gap-1 text-[20px] font-extrabold leading-none text-warn">
                    <Flame size={15} fill="currentColor" strokeWidth={1.5} />
                    {streak}
                  </p>
                  <p className="t-caption mt-1 text-ink3">{L('kun ketma-ket', 'day streak')}</p>
                </div>
                <div className="rounded-[14px] bg-inset px-2 py-2.5 text-center">
                  <p className="num flex items-center justify-center gap-1 text-[20px] font-extrabold leading-none text-accent">
                    <Star size={14} />
                    {s.xp}
                  </p>
                  <p className="t-caption mt-1 text-ink3">{L('jami XP', 'total XP')}</p>
                </div>
                <div className="rounded-[14px] bg-inset px-2 py-2.5 text-center">
                  <p className="num text-[20px] font-extrabold leading-none">{trackProgress}%</p>
                  <p className="t-caption mt-1 truncate text-ink3">{pick(trackLevel.uz, trackLevel.en)}</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-[12px] bg-inset px-3 py-2">
                <span className="t-caption text-ink2">
                  {L('Bugun', 'Today')}: {questsDone}/3 {L('vazifa', 'quests')} · +{xpToday(s)} XP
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
            </div>
            <div className="border-t border-hairline">
              <SettingsRow
                id="handle"
                icon={AtSign}
                title={L('.handle va AI krediti', '.handle & AI credits')}
                summary={`${cloud.handle ? '.' + cloud.handle.replace(/^\./, '') : '—'} · ${creditsShort}`}
                open={openId === 'handle'}
                onToggle={() => toggle('handle')}
              >
              <p className="t-caption mb-3 text-ink3">
                {L(
                  'Jamoada ko‘rinadigan taxallusingiz va AI Ustoz uchun bugungi kredit.',
                  'The nickname shown in Jamoa and today’s credit for AI Ustoz.',
                )}
              </p>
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
                  placeholder={L('yangi_handle', 'new_handle')}
                  aria-label={L('Yangi .handle', 'New .handle')}
                  data-testid="settings-handle-input"
                  className="t-secondary h-10 min-w-0 flex-1 rounded-[11px] border border-hairline bg-inset px-3 text-ink placeholder:text-ink3 focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => void saveMyHandle()}
                  disabled={handleBusy || handleDraft.trim().length < 3}
                  className="tap h-10 shrink-0 rounded-[11px] bg-accent px-3 text-[12.5px] font-semibold text-white disabled:bg-inset disabled:text-ink3"
                  data-testid="settings-handle-save"
                >
                  {handleBusy ? <Loader2 size={14} className="animate-spin" /> : L('Saqlash', 'Save')}
                </button>
              </div>
              {handleMsg && (
                <p className={cx('t-caption mt-1.5', handleMsg.ok ? 'text-good' : 'text-bad')} role="status">
                  {handleMsg.text}
                </p>
              )}

              <div className="mt-4 rounded-[12px] bg-inset px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="t-caption text-ink2">{L('Bugungi AI kredit', 'Today’s AI credits')}</span>
                  <span className="chip-blue num" data-testid="settings-credits">
                    <Zap size={10} />{' '}
                    {cloud.credits?.unlimited ? `∞ ${L('cheksiz', 'unlimited')}` : `${cloud.credits?.remaining ?? 0} ${L('qoldi', 'left')}`}
                  </span>
                </div>
                <p className="t-caption mt-1 text-ink3">
                  {cloud.credits?.unlimited
                    ? L(
                        'Shaxsiy API kalitingiz saqlangan — har bir so‘rov bepul va cheksiz.',
                        'Your own API key is saved — every request is free and unlimited.',
                      )
                    : L(
                        `Kuniga ${cloud.credits?.freeLimit ?? 15} bepul so‘rov + bonus ${cloud.credits?.bonus ?? 0}. Har kuni 00:00 (KST) da yangilanadi.`,
                        `${cloud.credits?.freeLimit ?? 15} free requests a day + ${cloud.credits?.bonus ?? 0} bonus. Resets daily at 00:00 (KST).`,
                      )}
                </p>
              </div>

              <Label className="mt-4">{L('Do‘stni taklif qilish', 'Invite a friend')}</Label>
              <div className="flex items-center gap-1.5 rounded-[11px] bg-inset px-2.5 py-2">
                <span className="t-caption min-w-0 flex-1 truncate" lang="ko">
                  {referral?.referralLink || cloud.referralLink || '—'}
                </span>
                <button
                  type="button"
                  onClick={() => void copyReferral()}
                  aria-label={L('Taklif havolasini nusxalash', 'Copy the invite link')}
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
                        .share?.({
                          title: 'Iqra',
                          text: L('Koreys tilini birga o‘rganamiz!', 'Let’s learn Korean together!'),
                          url: referral?.referralLink || cloud.referralLink,
                        })
                        .catch(() => undefined)
                    }
                    aria-label={L('Taklif havolasini ulashish', 'Share the invite link')}
                    className="tap grid h-7 w-7 place-items-center rounded-full bg-card text-accent"
                  >
                    <Share2 size={12} />
                  </button>
                )}
              </div>
              <p className="t-caption mt-1.5 text-ink2">
                {L('Do‘stingiz tasdiqlagach ikkalangizga +25 kredit. Taklif qilinganlar:', 'When your friend confirms, you both get +25 credits. Invited:')}{' '}
                <span className="font-semibold text-ink">{referral?.referralCount ?? cloud.credits?.referralCount ?? 0}</span>
              </p>
              </SettingsRow>
              <div className="border-t border-hairline" />
              <SettingsRow
                id="fayllar"
                icon={HardDrive}
                title={L('Fayllar va xotira', 'Files & storage')}
                summary={signedIn ? `${fmtBytes(usedBytes)} / ${fmtBytes(quotaBytes)}` : L('hisob kerak', 'sign in')}
                open={openId === 'fayllar'}
                onToggle={() => toggle('fayllar')}
              >
              <p className="t-caption mb-3 text-ink3">
                {signedIn
                  ? L(
                      'Har bir hisob uchun 1 GB shaxsiy saqlash joyi. Fayllar Cloudflare R2 da, ro‘yxat D1 da.',
                      '1 GB personal storage for every account. Files in Cloudflare R2, the list in D1.',
                    )
                  : L('Fayl saqlash uchun hisobingizga kiring.', 'Sign in to your account to store files.')}
              </p>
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
                aria-label={L('Fayl yuklash', 'Upload a file')}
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
                {L('Fayl yuklash (PDF, rasm, matn)', 'Upload a file (PDF, image, text)')}
              </button>

              {fileMsg && (
                <p className={cx('t-caption mt-2', fileMsg.ok ? 'text-good' : 'text-bad')} role="status">
                  {fileMsg.text}
                </p>
              )}

              {files.length === 0 ? (
                <p className="t-caption mt-3 text-ink3">
                  {L(
                    'Hozircha bo‘sh. AI Ustozga biriktirgan o‘quv PDF va rasmlaringiz ham shu yerga saqlanadi.',
                    'Empty for now. Study PDFs and images you attach to AI Ustoz are saved here too.',
                  )}
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5" data-testid="settings-files">
                  {files.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="t-secondary block truncate font-semibold text-ink">{f.name}</span>
                        <span className="t-caption block text-ink3">
                          {fmtBytes(f.size)}
                          {f.purpose === 'ai' ? L(' · AI Ustozdan', ' · from AI Ustoz') : ''}
                        </span>
                      </span>
                      <button
                        type="button"
                        aria-label={L(`${f.name} yuklab olish`, `Download ${f.name}`)}
                        onClick={() => void downloadFile(f).catch(() => setFileMsg({ ok: false, text: L('Yuklab olinmadi.', 'Download failed.') }))}
                        className="tap grid h-8 w-8 place-items-center rounded-full text-accent"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={L(`${f.name} o‘chirish`, `Delete ${f.name}`)}
                        onClick={() => void removeFile(f)}
                        className="tap grid h-8 w-8 place-items-center rounded-full text-ink3"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              </SettingsRow>
            </div>
          </section>

          {/* ── Sozlamalar ──────────────────────────────────────────────────── */}
          <section
            className="mt-4 overflow-hidden rounded-card border border-hairline bg-card"
            data-testid="settings-group-sozlamalar"
          >
            <h2 className="px-4 pb-1.5 pt-3.5 text-[13px] font-bold tracking-[0.01em] text-ink">
              {L('Sozlamalar', 'Settings')}
            </h2>
            <SettingsRow
              id="til"
              icon={Languages}
              title={L('Til va o‘qish', 'Language & study')}
              summary={`${uiShort} · ${goalMinutes} ${L('daq.', 'min')}`}
              open={openId === 'til'}
              onToggle={() => toggle('til')}
            >
              <Label>{L('Interfeys tili', 'Interface language')}</Label>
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
                {L(
                  'Butun ilova, mashqlar izohi va AI Ustoz javobi shu tilda ko‘rinadi.',
                  'The whole app, drill explanations and AI Ustoz answers appear in this language.',
                )}
              </p>

              <Label className="mt-4">{L('Yo‘nalish', 'Track')}</Label>
              <Segmented2
                testId="settings-track"
                items={[
                  { key: 'general', label: L('Umumiy', 'General') },
                  { key: 'topik', label: 'TOPIK' },
                  { key: 'kiip', label: 'KIIP' },
                ]}
                value={s.track}
                onChange={(v) => actions.setTrack(v as StudyTrack)}
              />
              <p className="t-caption mt-1.5 text-ink3">
                {L(
                  'Bugun, Mashq, Sinov, videolar va Natija tanlangan yo‘nalishga moslashadi.',
                  'Today, Practice, Exam, videos and Results follow the chosen track.',
                )}
              </p>

              <Label className="mt-4">{L('Tarjima rejimi', 'Translation mode')}</Label>
              <Segmented2
                testId="settings-lang"
                items={[
                  { key: 'uz', label: 'Oʻzbekcha' },
                  { key: 'both', label: '한국어 + Oʻzbekcha' },
                ]}
                value={s.lang}
                onChange={(v) => actions.setLang(v as 'uz' | 'both')}
              />

              <Label className="mt-4">{L('Kunlik maqsad', 'Daily goal')}</Label>
              <div className="grid grid-cols-3 gap-2" data-testid="settings-tier">
                {(Object.keys(GOAL_LABEL) as Tier[]).map((tier) => {
                  const on = s.tier === tier
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => void chooseTier(tier)}
                      aria-pressed={on}
                      data-testid={`settings-tier-${tier}`}
                      data-minutes={GOAL_LABEL[tier].minutes}
                      className={cx(
                        'tap rounded-[14px] border px-2 py-2.5 text-center',
                        on ? 'border-accent bg-accentSoft' : 'border-hairline bg-card',
                      )}
                    >
                      <span className={cx('num block text-[15px] font-bold', on ? 'text-accent' : 'text-ink')}>
                        {GOAL_LABEL[tier].minutes}
                      </span>
                      <span className={cx('t-caption block', on ? 'text-accent' : 'text-ink3')}>
                        {goalTitle(tier)} {L('daq.', 'min')}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p
                role="status"
                data-testid="daily-goal-note"
                className={cx('t-caption mt-2', tierNote ? (tierNote.ok ? 'text-good' : 'text-bad') : 'text-ink3')}
              >
                {tierNote
                  ? tierNote.text
                  : L(
                      `Hozir: ${GOAL_LABEL[s.tier].minutes} daqiqa (${goalTitle(s.tier)}) — Bugun rejasi shu vaqtga bo‘linadi.`,
                      `Now: ${GOAL_LABEL[s.tier].minutes} min (${goalTitle(s.tier)}) — Bugun splits its plan to that time.`,
                    )}
              </p>

              <Label className="mt-4">{L('Ovoz tezligi', 'Voice speed')}</Label>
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
            </SettingsRow>
            <div className="border-t border-hairline" />
            <SettingsRow
              id="telegram"
              icon={Send}
              title={L('Telegram va ilova', 'Telegram & app')}
              summary={tg?.linked ? L('Ulangan', 'Linked') : L('Ulanmagan', 'Not linked')}
              open={openId === 'telegram'}
              onToggle={() => toggle('telegram')}
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white" style={{ background: '#229ED9' }}>
                  <Send size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-secondary font-semibold text-ink" data-testid="tg-status">
                    {tg?.linked ? L('@iqra_uz_bot ulangan ✓', '@iqra_uz_bot linked ✓') : L('@iqra_uz_bot ulanmagan', '@iqra_uz_bot not linked')}
                  </p>
                  <p className="t-caption text-ink3">
                    {tg?.linked
                      ? L('Telegramda /stats, /review va /progress yuboring.', 'Send /stats, /review and /progress in Telegram.')
                      : L('Bir bosishda ulang — kod kiritish shart emas.', 'Link in one tap — no code to type.')}
                  </p>
                </div>
                <span className={cx('shrink-0', tg?.linked ? 'chip-good' : 'chip-grey')}>
                  {tg?.linked ? L('Ulangan', 'Linked') : L('Ulanmagan', 'Not linked')}
                </span>
              </div>

              {!tg?.linked ? (
                <button
                  type="button"
                  onClick={() => void connectTelegram()}
                  disabled={tgBusy}
                  data-testid="tg-connect"
                  className="btn-primary tap mt-3 min-h-[48px] text-[14.5px]"
                >
                  <Send size={16} /> {L('@iqra_uz_bot ni ulash', 'Connect @iqra_uz_bot')}
                </button>
              ) : (
                <>
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] bg-inset px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="t-secondary font-semibold text-ink">{L('Telegram bildirishnomalari', 'Telegram notifications')}</p>
                      <p className="t-caption text-ink3">{L('Imtihon, sertifikat va turtki xabarlari', 'Exam, certificate and nudges')}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(tg?.notify)}
                      aria-label={L('Telegram bildirishnomalari', 'Telegram notifications')}
                      onClick={() => void toggleTgNotify()}
                      data-testid="tg-notify-toggle"
                      className={cx('tap relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors', tg?.notify ? 'bg-accent' : 'bg-track')}
                    >
                      <span
                        data-testid="tg-notify-knob"
                        className={cx(
                          'block h-5 w-5 rounded-full bg-white shadow transition-transform',
                          tg?.notify ? 'translate-x-5' : 'translate-x-0',
                        )}
                      />
                    </button>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => void sendTgTest()} disabled={tgBusy} data-testid="tg-test" className="btn-quiet tap h-10 min-h-0 flex-1 text-[12.5px]">
                      {L('Test xabar', 'Test message')}
                    </button>
                    <button type="button" onClick={() => void refreshTg()} disabled={tgBusy} data-testid="tg-refresh" className="btn-quiet tap h-10 min-h-0 flex-1 text-[12.5px]">
                      {L('Holatni yangilash', 'Refresh status')}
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
                {L('Buyruqlar: /start · /stats · /progress · /review · Ilova: iqra.useclasspilot.com', 'Commands: /start · /stats · /progress · /review · App: iqra.useclasspilot.com')}
              </p>

              <div className="mt-5 border-t border-hairline pt-4">
                <p className="t-secondary flex items-center gap-1.5 font-semibold text-ink">
                  <Download size={15} className="text-accent" />
                  {L('Ilovani o‘rnatish', 'Install the app')}
                </p>
                <p className="t-caption mt-1 text-ink3">
                  {L(
                    'Iqra ni iPhone, Android, Mac yoki Windows qurilmangizga o‘rnating — App Store yoki Play Store kerak emas.',
                    'Install Iqra on your iPhone, Android, Mac or Windows device — no App Store or Play Store needed.',
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setInstallOpen(true)}
                  data-testid="settings-install"
                  className="btn-primary tap mt-3 min-h-[48px] w-full text-[15px]"
                >
                  <Download size={17} />
                  {L('Ilovani o‘rnatish', 'Install the app')}
                </button>
                <p className="t-caption mt-2 text-ink3" data-testid="settings-install-status">
                  {install.standalone || install.installed
                    ? L('Iqra allaqachon ushbu qurilmaga o‘rnatilgan.', 'Iqra is already installed on this device.')
                    : install.canPrompt
                      ? L('1 bosishda o‘rnatish tayyor — tugmani bosing.', 'One-tap install is ready — press the button.')
                      : L(
                          'Qurilmangizga mos qadamlar ko‘rsatiladi (iPhone, Android, Mac, Windows).',
                          'Steps for your device will be shown (iPhone, Android, Mac, Windows).',
                        )}
                </p>
              </div>
            </SettingsRow>
            <div className="border-t border-hairline" />
            <SettingsRow
              id="ai"
              icon={KeyRound}
              title={L('AI va kalit', 'AI & key')}
              summary={s.engine === 'auto' ? 'Auto' : engineName(s.engine)}
              open={openId === 'ai'}
              onToggle={() => toggle('ai')}
            >
              <p className="t-caption mb-3 text-ink3">
                {engines.length > 0
                  ? L(
                      `Server hozir javob bera oladi: ${engines.map(engineName).join(' · ')}.`,
                      `The server can answer with: ${engines.map(engineName).join(' · ')}.`,
                    )
                  : L('Serverning AI holati noma’lum — internetni tekshiring.', 'The server’s AI status is unknown — check your connection.')}
              </p>
              <Label>{L('AI dvigateli', 'AI engine')}</Label>
              <div className="space-y-1.5" data-testid="settings-engine">
                {(
                  [
                    ['auto', 'Auto (Gemini → Upstage → OpenRouter → Workers AI)', L('Eng yaxshi mavjud dvigatel tanlanadi', 'The best available engine is chosen')],
                    ['gemini', 'Google Gemini', L('Rasm va PDF ni o‘zi o‘qiydi', 'Reads images and PDFs itself')],
                    ['upstage', 'Upstage Solar Pro', L('Document Parse bilan skanerlangan varaqani o‘qiydi', 'Reads scanned pages with Document Parse')],
                    ['openrouter', 'OpenRouter (free)', L('Matn uchun zaxira', 'Fallback for text')],
                    ['workers_ai', 'Cloudflare Workers AI', L('Serverning o‘z modeli', 'The server’s own model')],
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
                  <KeyRound size={14} className="text-accent" /> {L('Shaxsiy API kalit', 'Your own API key')}
                </p>
                <p className="t-caption mt-1 text-ink2">
                  {L(
                    'O‘z kalitingiz AES-256-GCM bilan shifrlanib D1 da saqlanadi; kalitning oxirgi 4 belgisidan boshqasi hech qachon qaytarilmaydi.',
                    'Your key is encrypted with AES-256-GCM and stored in D1; only the last 4 characters are ever returned.',
                  )}
                </p>

                {keys.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {keys.map((k) => (
                      <div key={k.provider} className="flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-2">
                        <span className="t-secondary flex-1 font-semibold text-ink">{engineName(k.provider)}</span>
                        <span className="num t-caption text-ink2">…{k.last4}</span>
                        <button
                          type="button"
                          aria-label={L(`${k.provider} kalitini o‘chirish`, `Delete the ${k.provider} key`)}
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
                    aria-label={L('API kalit', 'API key')}
                    data-testid="settings-key-input"
                    className="t-body h-[44px] min-w-0 flex-1 rounded-[12px] border border-hairline bg-inset px-3 text-ink placeholder:text-ink3 focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => void savePersonalKey()}
                    disabled={keyBusy || keyDraft.trim().length < 12}
                    className="tap h-[44px] shrink-0 rounded-[12px] bg-accent px-4 text-[13px] font-semibold text-white disabled:bg-inset disabled:text-ink3"
                    data-testid="settings-key-save"
                  >
                    {keyBusy ? <Loader2 size={15} className="animate-spin" /> : L('Saqlash', 'Save')}
                  </button>
                </div>
                {keyMsg && (
                  <p className={cx('t-caption mt-2', keyMsg.ok ? 'text-good' : 'text-bad')} role="status" data-testid="settings-key-status">
                    {keyMsg.text}
                  </p>
                )}
              </div>
            </SettingsRow>
            <div className="border-t border-hairline" />
            <SettingsRow
              id="progress"
              icon={RotateCcw}
              title={L('O‘qish progressi', 'Study progress')}
              summary={s.stage !== null ? L(`${s.stage}-bosqich`, `Stage ${s.stage}`) : '—'}
              open={openId === 'progress'}
              onToggle={() => toggle('progress')}
            >
              <p className="t-caption mb-3 text-ink3">
                {cloud.email ? L(`Kirgan: ${cloud.email}`, `Signed in: ${cloud.email}`) : L('Mehmon sifatida ishlayapsiz.', 'You are working as a guest.')}
              </p>
              <button type="button" onClick={onRetake} className="btn-quiet tap w-full justify-start" data-testid="settings-retake">
                <RotateCcw size={16} className="text-accent" />
                {L('Joylashtirish testini qaytadan topshirish', 'Retake the placement test')}
              </button>

              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="btn-quiet tap mt-2 w-full justify-start text-bad"
                data-testid="settings-reset"
              >
                <TriangleAlert size={16} />
                {L('Progressni tozalash (shu qurilmada)', 'Clear progress (on this device)')}
              </button>

              {confirmReset && (
                <div className="mt-2 rounded-[14px] border border-bad/40 bg-badSoft p-3">
                  <p className="t-secondary text-bad">
                    {L(
                      'Kartalar, xatolar, imtihon natijalari va kunlik belgilar o‘chadi. Hisobingiz qoladi.',
                      'Cards, mistakes, exam results and daily marks are deleted. Your account stays.',
                    )}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setConfirmReset(false)} className="btn-quiet tap h-10 flex-1 text-[13px]">
                      {L('Bekor', 'Cancel')}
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
                      {L('Tozalash', 'Clear')}
                    </button>
                  </div>
                </div>
              )}
            </SettingsRow>
            <div className="border-t border-hairline" />
            {/* app theme — 3-way pill: Avto | Kun | Tun (system / light / dark) */}
            <div className="px-4 py-3.5" data-testid="settings-theme-block">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accentSoft text-accent">
                  <Palette size={17} strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-body font-medium text-ink">{L('Ilova mavzusi', 'App theme')}</p>
                  <p className="t-caption text-ink3">
                    {themeChoice === 'dark'
                      ? L('Tungi rejim', 'Dark mode')
                      : themeChoice === 'light'
                        ? L('Kunduzgi rejim', 'Light mode')
                        : L('Qurilma rejimiga moslashadi', 'Follows your device')}
                  </p>
                </div>
              </div>
              <div
                className="mt-2.5 grid grid-cols-3 gap-1 rounded-full bg-inset p-1"
                role="group"
                aria-label={L('Ilova mavzusi', 'App theme')}
                data-testid="settings-theme"
              >
                {(
                  [
                    ['system', L('Avto', 'Auto'), SunMoon],
                    ['light', L('Kun', 'Day'), Sun],
                    ['dark', L('Tun', 'Night'), Moon],
                  ] as const
                ).map(([value, label, Icon]) => {
                  const on = themeChoice === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={(e) => setTheme(value as ThemeChoice, { x: e.clientX, y: e.clientY })}
                      aria-pressed={on}
                      data-testid={`settings-theme-${value}`}
                      className={cx(
                        'tap inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-2 text-[12.5px] font-semibold transition-colors',
                        on ? 'bg-accent text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] dark:text-[#0B1B1C]' : 'text-ink2',
                      )}
                    >
                      <Icon size={14} aria-hidden />
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          {/* ── Hisob & Xavfsizlik ──────────────────────────────────────────── */}
          <section
            className="mt-4 overflow-hidden rounded-card border border-hairline bg-card"
            data-testid="settings-group-hisob"
          >
            <h2 className="px-4 pb-1.5 pt-3.5 text-[13px] font-bold tracking-[0.01em] text-ink">
              {L('Hisob & Xavfsizlik', 'Account & Security')}
            </h2>
            <SettingsRow
              id="ulanish"
              icon={Link2}
              title={L('Ulangan hisoblar', 'Linked accounts')}
              summary={`${linkedCount}/4 ${L('ulangan', 'linked')}`}
              open={openId === 'ulanish'}
              onToggle={() => toggle('ulanish')}
            >
              <p className="t-caption text-ink2" data-testid="linked-accounts-intro">
                {L(
                  'Bir hisob — barcha kirish usullari. Google, KakaoTalk, Telegram yoki email bilan kirsangiz ham shu bitta hisobga (progress, streak, sertifikatlar) tushasiz.',
                  'One account — every sign-in method. Whether you enter with Google, KakaoTalk, Telegram or email, you land on this same account (progress, streak, certificates).',
                )}
              </p>
              {!primaryEmail && !emailLinked ? (
                <p className="t-caption mt-1.5 rounded-[11px] bg-accentSoft px-3 py-2 text-ink2" data-testid="email-link-hint">
                  {L(
                    'Bu hisob hali faqat ijtimoiy tarmoq orqali ochilgan. Email ulang — eski Iqra hisobingiz bo‘lsa, u avtomatik birlashadi.',
                    'This account was opened with a social sign-in only. Connect an email — if an older Iqra account uses it, the accounts merge automatically.',
                  )}
                </p>
              ) : null}
              <div className="mt-3 space-y-2" data-testid="identities-list">
                {LINK_PROVIDERS.map((p) => {
                  const row = identityOf(p)
                  const linked = p === 'email' ? emailLinked : Boolean(row)
                  const available = p === 'telegram' ? identitiesAvailable.telegram || Boolean(tg?.linked) : identitiesAvailable[p]
                  const busy = linkBusy === p
                  const statusText = linked
                    ? p === 'email'
                      ? `${emailIdentities.map((i) => i.email).join(', ')} · ✓`
                      : `${row?.email || row?.displayName || L('ulangan', 'linked')} · ✓`
                    : available
                      ? L('ulanmagan', 'not linked')
                      : L('bu serverda mavjud emas', 'not configured')
                  return (
                    <div
                      key={p}
                      data-testid={`identity-row-${p}`}
                      data-linked={linked ? 'true' : 'false'}
                      className="flex items-center gap-3 rounded-[13px] bg-inset px-3 py-3"
                    >
                      {p === 'google' ? (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-[15px] font-extrabold text-[#1A73E8] ring-1 ring-hairline">G</span>
                      ) : p === 'kakao' ? (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FEE500] text-[#3A1D1D]">
                          <MessageCircle size={16} fill="currentColor" />
                        </span>
                      ) : p === 'telegram' ? (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white" style={{ background: '#229ED9' }}>
                          <Send size={15} />
                        </span>
                      ) : (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
                          <Mail size={15} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="t-secondary font-semibold text-ink">{providerName(p)}</p>
                        <p className="t-caption truncate text-ink3" data-testid={`identity-status-${p}`}>
                          {statusText}
                        </p>
                      </div>
                      {linked ? (
                        <button
                          type="button"
                          onClick={() => void disconnectIdentity(p)}
                          disabled={busy}
                          data-testid={`identity-unlink-${p}`}
                          className="tap h-11 min-w-11 shrink-0 rounded-full bg-card px-3 text-[12px] font-semibold text-ink2 disabled:opacity-50"
                        >
                          {busy ? <Loader2 size={13} className="animate-spin" /> : L('Uzish', 'Unlink')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void connectIdentity(p)}
                          disabled={busy || !available}
                          data-testid={`identity-link-${p}`}
                          className="tap h-11 min-w-11 shrink-0 rounded-full bg-accent px-3.5 text-[12px] font-semibold text-white disabled:bg-inset disabled:text-ink3"
                        >
                          {busy ? <Loader2 size={13} className="animate-spin" /> : L('Ulash', 'Connect')}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
              {emailOpen && !emailLinked ? (
                <div className="mt-2.5 rounded-[13px] border border-hairline bg-card p-3" data-testid="email-link-panel">
                  <p className="t-caption text-ink2">
                    {L(
                      'Emailingizni tasdiqlang: 6 xonali kod yuboramiz. Agar bu email bilan eski Iqra hisobi bo‘lsa, hisoblar avtomatik birlashadi.',
                      'Verify your email: we send a 6-digit code. If an older Iqra account uses this address, the accounts merge automatically.',
                    )}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={emailDraft}
                      onChange={(e) => setEmailDraft(e.target.value)}
                      placeholder="name@example.com"
                      data-testid="email-link-input"
                      className="field h-11 min-w-0 flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => void sendEmailLinkCode()}
                      disabled={emailBusy}
                      data-testid="email-link-start"
                      className="tap h-11 shrink-0 rounded-full bg-accent px-4 text-[12px] font-semibold text-white disabled:opacity-50"
                    >
                      {emailBusy && !emailSent ? <Loader2 size={13} className="animate-spin" /> : L('Kod yuborish', 'Send code')}
                    </button>
                  </div>
                  {emailSent ? (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={emailCode}
                        onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        data-testid="email-link-code"
                        className="field h-11 min-w-0 flex-1 tracking-[0.3em]"
                      />
                      <button
                        type="button"
                        onClick={() => void verifyEmailLinkCode()}
                        disabled={emailBusy || emailCode.length !== 6}
                        data-testid="email-link-verify"
                        className="tap h-11 shrink-0 rounded-full bg-accent px-4 text-[12px] font-semibold text-white disabled:opacity-50"
                      >
                        {emailBusy ? <Loader2 size={13} className="animate-spin" /> : L('Tasdiqlash', 'Verify')}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshIdentities()}
                  data-testid="identity-refresh"
                  className="btn-ghost tap gap-1 px-0 text-[12px]"
                >
                  <RotateCcw size={12} /> {L('Holatni yangilash', 'Refresh status')}
                </button>
                {linkNote ? (
                  <p
                    role="status"
                    data-testid="identity-note"
                    className={cx('t-caption min-w-0 flex-1', linkNote.ok ? 'text-good' : 'text-bad')}
                  >
                    {linkNote.text}
                  </p>
                ) : null}
              </div>
              <p className="t-caption mt-2 text-ink3">
                {L(
                  'Bir Google, Kakao yoki Telegram hisobi faqat bitta Iqra hisobiga ulanadi. Agar u birovning bo‘sh (parolsiz) hisobiga ulangan bo‘lsa, ulanganda o‘sha hisob shunga qo‘shiladi — progress yo‘qolmaydi.',
                  'One Google, Kakao or Telegram account maps to one Iqra account. If it was attached to an empty (passwordless) account, connecting folds that account into this one — no progress is lost.',
                )}
              </p>
            </SettingsRow>
            <div className="border-t border-hairline" />
            <SettingsRow
              id="xavfsizlik"
              icon={ShieldCheck}
              title={L('Xavfsizlik va huquqiy', 'Security & legal')}
              summary={blocked.length ? `${blocked.length} ${L('bloklangan', 'blocked')}` : ''}
              open={openId === 'xavfsizlik'}
              onToggle={() => toggle('xavfsizlik')}
            >
              {blocked.length > 0 && (
                <div className="mt-5 border-t border-hairline pt-4" data-testid="settings-blocked-section">
                  <p className="t-secondary font-semibold text-ink">{L('Bloklanganlar', 'Blocked')}</p>
                  <p className="t-caption mt-0.5 text-ink3">
                    {L('Bloklagan odamlaringizning postlari va hikoyalari sizga ko‘rinmaydi.', 'Posts and stories from people you blocked are hidden from you.')}
                  </p>
                  <ul className="mt-2 space-y-1.5" data-testid="settings-blocked">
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
                          {L('Blokdan chiqarish', 'Unblock')}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5 border-t border-hairline pt-4">
                <p className="t-secondary flex items-center gap-1.5 font-semibold text-ink">
                  <Globe size={15} className="text-accent" />
                  {L('Xavfsizlik va huquqiy', 'Security and legal')}
                </p>
                <p className="t-caption mt-0.5 text-ink3">{L('O‘qib chiqing — savol bo‘lsa, Aloqa orqali yozing.', 'Read through — if you have a question, write via Contact.')}</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2" data-testid="settings-legal">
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
                        <span className="min-w-0 truncate">{t(INFO_DOCS[key].nav)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </SettingsRow>

            {cloud.status !== 'guest' && cloud.status !== 'local' && (
              <>
                <div className="border-t border-hairline" />
                <button
                  type="button"
                  onClick={() => void signOut()}
                  data-testid="settings-signout"
                  className="tap flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-badSoft/50"
                >
                  <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-badSoft text-bad">
                    <LogOut size={17} strokeWidth={2} />
                  </span>
                  <span className="t-body min-w-0 flex-1 font-semibold text-bad">{L('Hisobdan chiqish', 'Sign out')}</span>
                  <ChevronRight size={18} className="shrink-0 text-bad/70" />
                </button>
              </>
            )}

            {/* App Store 5.1.1(v): deleting the account happens in the app, not by writing to support. */}
            {signedIn && (
              <>
                <div className="border-t border-hairline" />
                <button
                  type="button"
                  onClick={() => {
                    setDeleteOpen(true)
                    setDeleteError('')
                    setDeleteWord('')
                  }}
                  data-testid="settings-delete"
                  className="tap flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-badSoft/50"
                >
                  <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-badSoft text-bad">
                    <Trash2 size={17} strokeWidth={2} />
                  </span>
                  <span className="t-body min-w-0 flex-1 font-semibold text-bad">{L('Hisobni o‘chirish', 'Delete account')}</span>
                  <ChevronRight size={18} className="shrink-0 text-bad/70" />
                </button>
              </>
            )}

            {deleteOpen && (
              <div className="border-t border-hairline px-4 py-3.5">
                <div className="rounded-[16px] border border-bad/40 bg-badSoft p-3.5" data-testid="settings-delete-panel">
                  <div className="flex items-start gap-2">
                    <TriangleAlert size={17} className="mt-[1px] shrink-0 text-bad" />
                    <div className="min-w-0">
                      <p className="t-secondary font-bold text-bad">{L('Bu amal qaytarilmaydi', 'This cannot be undone')}</p>
                      <p className="t-caption mt-1 text-ink2">
                        {L('O‘chadi:', 'Will be deleted:')}{' '}
                        <span className="font-semibold text-ink">{cloud.email || L('hisobingiz', 'your account')}</span>
                        {L(
                          ', 1 GB xotiradagi barcha fayllar, AI Ustoz suhbatlari, o‘quv progressi, .handle, Jamoa postlari va sertifikatlar. Hech qanday nusxa qolmaydi.',
                          ', every file in the 1 GB storage, AI Ustoz chats, learning progress, .handle, Jamoa posts and certificates. No copy is kept.',
                        )}
                      </p>
                    </div>
                  </div>

                  <label className="mt-2.5 block">
                    <span className="t-caption font-semibold text-ink2">{L('Tasdiqlash uchun emailingizni yozing', 'Type your email to confirm')}</span>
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
                    <button type="button" onClick={() => setDeleteOpen(false)} disabled={deleteBusy} className="btn-quiet tap h-10 flex-1 text-[13px]">
                      {L('Bekor', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy || deleteWord.trim().toLowerCase() !== (cloud.email || '').trim().toLowerCase()}
                      onClick={() => void removeAccount(deleteWord)}
                      data-testid="settings-delete-confirm"
                      className="tap h-10 flex-1 rounded-btn bg-bad text-[13px] font-semibold text-white disabled:opacity-50"
                    >
                      {deleteBusy ? L('O‘chirilmoqda…', 'Deleting…') : L('Butunlay o‘chirish', 'Delete completely')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <div className="mt-6 flex items-center justify-center gap-2">
            <img src="/iqra-logo.png" alt="" aria-hidden width={24} height={24} loading="lazy" decoding="async" className="h-6 w-6 shrink-0 object-contain" />
            <p className="t-caption text-ink3">
              {L('Iqra · Koreys tili, KIIP & TOPIK taʼlim platformasi · © 2026 Iqra · South Korea', 'Iqra · Korean, KIIP & TOPIK learning platform · © 2026 Iqra · South Korea')}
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
            ? 'cache'
            : id

/* ── iOS-style grouped row (icon · label · value · chevron, opens in place) ───── */

function SettingsRow({
  id,
  icon: Icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  id: AccId
  icon: LucideIcon
  title: string
  summary: string
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div data-testid={`settings-section-${id}`} data-open={open ? 'true' : 'false'}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`acc-${id}`}
        data-testid={`settings-accordion-${id}`}
        className="tap flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-inset/60"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accentSoft text-accent">
          <Icon size={17} strokeWidth={2} />
        </span>
        <span className="t-body min-w-0 flex-1 truncate font-medium text-ink">{title}</span>
        {summary ? (
          <span className="t-caption max-w-[46%] shrink-0 truncate text-right text-ink3" data-testid={`settings-summary-${id}`}>
            {summary}
          </span>
        ) : null}
        <ChevronRight
          size={18}
          className={cx('shrink-0 text-ink3 transition-transform duration-200', open && 'rotate-90')}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            id={`acc-${id}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-hairline px-4 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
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
              'flex min-h-[44px] flex-1 items-center justify-center rounded-full px-2 py-2 text-[12.5px] font-semibold transition-colors',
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
