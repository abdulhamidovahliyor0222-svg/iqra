import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Ban,
  Bookmark,
  Check,
  Copy,
  Flag,
  Flame,
  Heart,
  Loader2,
  MessageCircle,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { Header, cx } from '../components/ui'
import { AvatarStack } from '../components/Motion'
import { API_BASE, useCloud } from '../lib/api'
import {
  blockHandle,
  commentPost,
  createPost,
  followHandle,
  likePost,
  nudgeFriend,
  postComments,
  postStory,
  referralInfo,
  reportContent,
  REPORT_REASONS,
  socialFeed,
  socialProfile,
  unblockHandle,
  type ReportReason,
  type Credits,
  type SocialComment,
  type SocialPost,
  type SocialStory,
} from '../lib/v7'
import { useApp, streakDays, speakingMinutes } from '../lib/store'
import { pick, useUiLang } from '../lib/i18n'

/**
 * Jamoa — the community tab: 24-hour stories at the top, then a feed of KIIP/TOPIK results, study
 * notes and questions. Like, comment and follow by `.handle`. The circle belongs to real learners
 * only — there are no seeded demo profiles: when nobody else has posted yet, the feed shows a
 * welcoming real-user empty state with the story/post composers and a `.handle` search.
 */

const STORY_BG: Record<string, string> = {
  blue: 'linear-gradient(160deg,#1E6F73 0%,#4F9D99 60%,#2F9E97 100%)',
  mint: 'linear-gradient(160deg,#0E9F6E 0%,#34D399 65%,#A7F3D0 100%)',
  violet: 'linear-gradient(160deg,#6D28D9 0%,#8B5CF6 60%,#C4B5FD 100%)',
  amber: 'linear-gradient(160deg,#B45309 0%,#F59E0B 65%,#FDE68A 100%)',
}

const KIND_META: Record<string, { label: string; cls: string }> = {
  result: { label: 'Natija', cls: 'chip-blue' },
  note: { label: 'Konspekt', cls: 'chip-grey' },
  question: { label: 'Savol', cls: 'chip-warn' },
  tip: { label: 'Maslahat', cls: 'chip-good' },
}

const timeAgo = (at: number): string => {
  const m = Math.max(1, Math.round((Date.now() - at) / 60000))
  if (m < 60) return `${m} daq`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} soat`
  const d = Math.round(h / 24)
  return `${d} kun`
}

const initials = (name: string) => (name || '?').trim().charAt(0).toUpperCase()

function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: 'linear-gradient(150deg,#1E6F73 0%,#4F9D99 55%,#2F9E97 100%)' }}
    >
      {initials(name)}
    </span>
  )
}

export function Jamoa() {
  const cloud = useCloud()
  const s = useApp()
  useUiLang()
  const [feed, setFeed] = useState<{ stories: SocialStory[]; posts: SocialPost[]; following: string[] } | null>(null)
  const [credits, setCredits] = useState<Credits | null>(cloud.credits)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [viewer, setViewer] = useState<SocialStory | null>(null)
  const [storyOpen, setStoryOpen] = useState(false)
  const [composer, setComposer] = useState(false)
  const [openComments, setOpenComments] = useState<string | null>(null)
  const [profile, setProfile] = useState<string | null>(null)
  const [reportTarget, setReportTarget] = useState<{ postId?: string; handle: string; name: string } | null>(null)
  const [toast, setToast] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [searchBusy, setSearchBusy] = useState(false)
  const [searchErr, setSearchErr] = useState('')
  const [copiedHandle, setCopiedHandle] = useState(false)
  const [nudged, setNudged] = useState<Record<string, boolean>>({})
  const [dismissedNudges, setDismissedNudges] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await socialFeed()
      setFeed({
        stories: res.stories,
        posts: res.posts,
        following: res.me.following,
        leaderboard: res.leaderboard ?? [],
        friendStreaks: res.friendStreaks ?? [],
        nudges: res.nudges ?? [],
        mySpeaking: res.me.speakingMinutes ?? 0,
        myStreak: res.me.streak ?? 0,
      } as any)
      setCredits(res.credits)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Jamoani yuklab bo‘lmadi.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (cloud.credits) setCredits(cloud.credits)
  }, [cloud.credits])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 4200)
    return () => window.clearTimeout(t)
  }, [toast])

  const myHandle = cloud.handle
  const streak = streakDays(s)

  /** «Nudge / Wake up friend»: one real nudge per friend per day (stored in D1). */
  const nudge = async (handle: string, name: string) => {
    if (!handle || nudged[handle]) return
    try {
      const res = await nudgeFriend(handle)
      setNudged((n) => ({ ...n, [handle]: true }))
      setToast(res.already ? `Bugun ${name || handle} ga allaqachon turtki yubordingiz.` : res.message || `${name || handle} turtki oldi 🔥`)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Turtki yuborilmadi — keyinroq urinib ko‘ring.')
    }
  }

  const patchPost = (id: string, patch: Partial<SocialPost>) =>
    setFeed((f) => (f ? { ...f, posts: f.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : f))

  const toggleLike = async (post: SocialPost) => {
    patchPost(post.id, { liked: !post.liked, likes: Math.max(0, post.likes + (post.liked ? -1 : 1)) })
    try {
      const res = await likePost(post.id)
      patchPost(post.id, { liked: res.liked, likes: res.likes })
    } catch {
      patchPost(post.id, { liked: post.liked, likes: post.likes })
    }
  }

  const toggleFollow = async (handle: string) => {
    if (!handle) return
    const was = feed?.following.includes(handle) ?? false
    setFeed((f) => (f ? { ...f, following: was ? f.following.filter((h) => h !== handle) : [...f.following, handle] } : f))
    setFeed((f) =>
      f ? { ...f, posts: f.posts.map((p) => (p.author.handle === handle ? { ...p, following: !was } : p)) } : f,
    )
    try {
      const res = await followHandle(handle)
      const now = res.following
      setFeed((f) =>
        f ? { ...f, following: now ? [...new Set([...f.following, handle])] : f.following.filter((h) => h !== handle) } : f,
      )
      setFeed((f) => (f ? { ...f, posts: f.posts.map((p) => (p.author.handle === handle ? { ...p, following: now } : p)) } : f))
    } catch {
      void load()
    }
  }

  /** A block is local and instant: the feed stops carrying that person before the request finishes. */
  const block = async (handle: string, name: string) => {
    if (!handle) return
    setFeed((f) =>
      f
        ? {
            ...f,
            posts: f.posts.filter((p) => p.author.handle !== handle),
            stories: f.stories.filter((st) => st.author.handle !== handle),
            following: f.following.filter((h) => h !== handle),
          }
        : f,
    )
    try {
      await blockHandle(handle)
      setToast(`${name || handle} bloklandi — postlari va hikoyalari endi ko‘rinmaydi.`)
    } catch {
      setToast('Bloklab bo‘lmadi — internetni tekshirib, qayta urinib ko‘ring.')
      void load()
    }
  }

  const unblock = async (handle: string) => {
    try {
      await unblockHandle(handle)
      setToast(`${handle} blokdan chiqarildi.`)
      void load()
    } catch {
      setToast('Blokdan chiqarib bo‘lmadi.')
    }
  }

  const myStory = feed?.stories.find((st) => st.mine) ?? null
  const posts = feed?.posts ?? []
  const isMine = (p: { mine: boolean; author: { handle: string } }) =>
    p.mine || Boolean(myHandle && p.author.handle && p.author.handle === myHandle)
  const otherPosts = posts.filter((p) => !isMine(p))
  const otherStories = (feed?.stories ?? []).filter((st) => !st.mine && !(myHandle && st.author.handle === myHandle))
  /** Nobody else has written anything yet — the clean, real-user empty state. */
  const onlyMine = !loading && !error && Boolean(feed) && otherPosts.length === 0 && otherStories.length === 0

  /** Real search: ask the Worker for a `.handle` that actually exists, then open its profile sheet. */
  const searchHandle = async () => {
    const raw = searchQ.trim().replace(/^\./, '').replace(/^@/, '').toLowerCase()
    if (!raw || searchBusy) return
    if (myHandle && `.${raw}` === myHandle.toLowerCase()) {
      setSearchErr('Bu sizning .handlingiz — do‘stingizning .handle ini kiriting.')
      return
    }
    setSearchBusy(true)
    setSearchErr('')
    try {
      const res = await socialProfile(raw)
      if (res.profile.isMe) {
        setSearchErr('Bu sizning .handlingiz — do‘stingizning .handle ini kiriting.')
      } else {
        setSearchQ('')
        setProfile(res.profile.handle.replace(/^\./, ''))
      }
    } catch (e) {
      setSearchErr(e instanceof Error ? e.message : 'Bu .handle topilmadi.')
    } finally {
      setSearchBusy(false)
    }
  }

  const copyMyHandle = async () => {
    if (!myHandle) return
    try {
      await navigator.clipboard.writeText(myHandle)
      setCopiedHandle(true)
      setToast(`.handle nusxalandi: ${myHandle}`)
      window.setTimeout(() => setCopiedHandle(false), 1800)
    } catch {
      setToast(`Sizning .handlingiz: ${myHandle}`)
    }
  }

  return (
    <div className="px-6 pb-[calc(148px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-16">
      <Header
        title="Jamoa"
        sub="O‘rganuvchilar doirasi: natijalar, konspektlar, savollar — 24 soatlik hikoyalar"
        right={
          <div className="flex items-center gap-1.5">
            <span className="chip-grey num hidden sm:inline-flex" title="AI kredit">
              <Sparkles size={11} /> {credits?.unlimited ? '∞' : (credits?.remaining ?? 0)}
            </span>
            <button
              onClick={() => void load()}
              aria-label="Yangilash"
              className="tap grid h-8 w-8 place-items-center rounded-full bg-inset text-ink2"
            >
              <RefreshCw size={14} className={cx(loading && 'animate-spin')} />
            </button>
          </div>
        }
      />

      {/* incoming nudges banner */}
      {!dismissedNudges && ((feed as any)?.nudges?.length ?? 0) > 0 && (
        <div className="mt-4 flex items-start gap-2.5 rounded-[16px] border border-warn/40 bg-warn/10 px-3.5 py-3" data-testid="jamoa-nudges">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warn/20 text-warn">
            <Flame size={15} fill="currentColor" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-secondary font-bold text-ink">
              {pick('Sizni turtki berishdi!', 'You got a nudge!')}
            </p>
            <p className="t-caption mt-0.5 text-ink2">
              {((feed as any)?.nudges ?? [])
                .slice(0, 3)
                .map((n: any) => `${n.name} (${n.handle})`)
                .join(', ')}{' '}
              — {pick('bugungi mashqni boshlang 🔥', 'start today’s practice 🔥')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissedNudges(true)}
            aria-label={pick('Yopish', 'Dismiss')}
            className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full bg-card text-ink3 ring-1 ring-hairline"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="mt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6">
        <div className="min-w-0">
          {/* ── stories ─────────────────────────────────────────────────── */}
          <section aria-label="Hikoyalar">
            <div className="scrollbar-none -mx-1 flex gap-3.5 overflow-x-auto px-1 pb-1">
              <button
                onClick={() => setStoryOpen(true)}
                className="tap flex w-[64px] shrink-0 flex-col items-center gap-1"
                data-testid="story-add"
              >
                <span className="relative grid h-[58px] w-[58px] place-items-center rounded-full border-2 border-dashed border-accent/60 bg-accentSoft text-accent">
                  <Plus size={20} />
                  {myStory && (
                    <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-good text-[9px] text-white">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="t-caption w-full truncate text-center text-ink2">{myStory ? 'Yana' : 'Hikoya'}</span>
              </button>

              {(feed?.stories ?? []).filter((st) => !st.mine).map((st) => (
                <button
                  key={st.id}
                  onClick={() => setViewer(st)}
                  className="tap flex w-[64px] shrink-0 flex-col items-center gap-1"
                  data-testid="story-ring"
                >
                  <span
                    className="grid h-[58px] w-[58px] place-items-center rounded-full p-[2.5px]"
                    style={{ background: 'conic-gradient(from 210deg,#1E6F73,#8B5CF6,#F59E0B,#1E6F73)' }}
                  >
                    <span className="grid h-full w-full place-items-center rounded-full bg-canvas p-[2px]">
                      <Avatar name={st.author.name} size={46} />
                    </span>
                  </span>
                  <span className="t-caption w-full truncate text-center text-ink2">{st.author.name}</span>
                </button>
              ))}
            </div>
          </section>

          {/* ── composer trigger ─────────────────────────────────────────── */}
          <button
            onClick={() => setComposer(true)}
            className="tap mt-4 flex w-full items-center gap-2.5 rounded-[14px] border border-hairline bg-card px-3.5 py-3 text-left"
            data-testid="post-compose"
          >
            <Avatar name={cloud.name || 'S'} size={30} />
            <span className="t-secondary min-w-0 flex-1 text-ink3">
              Natijangiz, konspekt yoki savolingizni ulashing…
            </span>
            <span className="chip-blue shrink-0">
              <Plus size={12} /> Post
            </span>
          </button>

          {error && (
            <div className="card mt-4 p-4">
              <p className="t-secondary text-bad">{error}</p>
              <button onClick={() => void load()} className="btn-quiet tap mt-2 h-9 w-full text-[12.5px]">
                Qayta urinish
              </button>
            </div>
          )}

          {loading && !feed && (
            <div className="mt-6 flex items-center justify-center gap-2 text-ink3">
              <Loader2 size={16} className="animate-spin" />
              <span className="t-secondary">Jamoa yuklanmoqda…</span>
            </div>
          )}

          {/* ── real-user empty state: only your own stories and posts so far ── */}
          {onlyMine && (
            <motion.div
              data-testid="jamoa-empty-real"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 90, damping: 18 }}
              className="card relative mt-4 overflow-hidden p-4"
            >
              <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-accentSoft blur-2xl" />
              <div aria-hidden className="pointer-events-none absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-goodSoft blur-2xl" />

              <div className="relative flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accentSoft text-accent">
                  <Users size={20} />
                </span>
                <div className="min-w-0">
                  <p className="t-headline text-[17px] leading-[22px]">Jamoa — haqiqiy o‘rganuvchilar uchun</p>
                  <p className="t-secondary mt-1 text-ink2">
                    Hozircha faqat sizning hikoya va postlaringiz. Do‘stlaringizni{' '}
                    <span className="font-bold text-accent">.handle</span> orqali taklif qiling — ular
                    qo‘shilgach, hikoya va postlari shu yerda ko‘rinadi.
                  </p>
                </div>
              </div>

              <div className="relative mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setStoryOpen(true)}
                  data-testid="empty-story-btn"
                  className="tap inline-flex h-10 items-center gap-1.5 rounded-full border border-accent/40 bg-accentSoft px-3.5 text-[12.5px] font-bold text-accent"
                >
                  <Plus size={14} /> Hikoya
                </button>
                <button
                  type="button"
                  onClick={() => setComposer(true)}
                  data-testid="empty-post-btn"
                  className="tap inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-3.5 text-[12.5px] font-bold text-white"
                >
                  <Plus size={14} /> Post
                </button>
                {myHandle && (
                  <button
                    type="button"
                    onClick={() => void copyMyHandle()}
                    data-testid="empty-copy-handle"
                    className="tap inline-flex h-10 items-center gap-1.5 rounded-full bg-inset px-3.5 text-[12.5px] font-semibold text-ink2"
                  >
                    {copiedHandle ? <Check size={14} className="text-good" /> : <Copy size={14} />} {myHandle}
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void searchHandle()
                }}
                className="relative mt-3"
              >
                <label htmlFor="jamoa-handle-search" className="t-caption font-semibold text-ink2">
                  Do‘st qidirish — .handle bo‘yicha
                </label>
                <div className="mt-1.5 flex gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
                    <input
                      id="jamoa-handle-search"
                      value={searchQ}
                      onChange={(e) => {
                        setSearchQ(e.target.value)
                        if (searchErr) setSearchErr('')
                      }}
                      placeholder="masalan: uzbek"
                      aria-label="Do‘stning .handle ini qidirish"
                      data-testid="jamoa-search-input"
                      className="t-secondary h-10 w-full rounded-full border border-hairline bg-inset pl-8 pr-3 text-ink outline-none placeholder:text-ink3 focus:border-accent"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchBusy || !searchQ.trim()}
                    data-testid="jamoa-search-submit"
                    className="tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 text-[12.5px] font-bold text-accent ring-1 ring-hairline disabled:opacity-50"
                  >
                    {searchBusy ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} Qidirish
                  </button>
                </div>
                {searchErr && (
                  <p className="t-caption mt-1.5 text-bad" data-testid="jamoa-search-msg">
                    {searchErr}
                  </p>
                )}
              </form>
            </motion.div>
          )}

          {/* ── v12 retention: friend streaks + Speaking Minutes leaderboard ── */}
          <SocialRings
            feed={feed as any}
            myName={cloud.name || 'Learner'}
            myHandle={myHandle}
            myStreak={streak}
            mySpeaking={speakingMinutes(s)}
            nudged={nudged}
            onNudge={(handle, name) => void nudge(handle, name)}
          />

          {/* ── posts ───────────────────────────────────────────────────── */}
          <div className="mt-4 space-y-3" data-testid="jamoa-feed">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                following={post.following || Boolean(feed?.following.includes(post.author.handle))}
                commentsOpen={openComments === post.id}
                onLike={() => void toggleLike(post)}
                onFollow={() => void toggleFollow(post.author.handle)}
                onOpenComments={() => setOpenComments((id) => (id === post.id ? null : post.id))}
                onCommentCount={(n) => patchPost(post.id, { comments: n })}
                onOpenProfile={() => setProfile(post.author.handle.replace(/^\./, ''))}
                isMine={post.mine || Boolean(post.author.handle && post.author.handle === myHandle)}
                onReport={() => setReportTarget({ postId: post.id, handle: post.author.handle, name: post.author.name })}
                onBlock={() => void block(post.author.handle, post.author.name)}
              />
            ))}
            {!loading && posts.length === 0 && !error && !onlyMine && (
              <div className="card p-6 text-center">
                <Users size={22} className="mx-auto text-ink3" />
                <p className="t-secondary mt-2 text-ink2">Hozircha post yo‘q — birinchi bo‘lib yozing.</p>
              </div>
            )}
          </div>
        </div>

        {/* ── desktop rail ─────────────────────────────────────────────── */}
        <aside className="mt-6 hidden lg:mt-1 lg:block">
          <ReferralCard credits={credits} />
          <div className="card mt-3 p-3.5">
            <p className="t-micro text-ink3">JAMOA QOIDALARI</p>
            <ul className="t-caption mt-2 space-y-1.5 text-ink2">
              <li>· Hurmat bilan yozing — savol so‘rashdan uyalmang.</li>
              <li>· Shaxsiy ma’lumot (telefon, manzil, ARC raqami) yozmang.</li>
              <li>· Reklama va boshqalarning ishini ko‘chirish taqiqlanadi.</li>
              <li>· Faqat haqiqiy o‘rganuvchilar — har bir hisob o‘z .handle’i bilan yozadi.</li>
            </ul>
          </div>
          <div className="card mt-3 p-3.5">
            <p className="t-micro text-ink3">SIZNING PROFILINGIZ</p>
            <div className="mt-2 flex items-center gap-2.5">
              <Avatar name={cloud.name || 'S'} size={34} />
              <div className="min-w-0">
                <p className="t-secondary truncate font-semibold">{cloud.name || 'Mehmon'}</p>
                <p className="t-caption truncate text-ink3">{myHandle || 'hisob yo‘q'}</p>
              </div>
            </div>
            <p className="t-caption mt-2 text-ink2">
              {feed?.following.length ?? 0} ta kuzatuv · {streak} kun ketma-ket
            </p>
          </div>
        </aside>
      </div>

      {/* mobile referral strip */}
      <div className="lg:hidden">
        <ReferralCard credits={credits} compact />
      </div>

      <p className="t-caption mt-6 text-center text-ink3">
        {pick('Jamoa — o‘rganuvchilar uchun. Har bir post muallifining o‘z fikri; rasmiy KIIP/TOPIK ma’lumoti emas.', 'Jamoa — for learners. Every post is its author’s own view, not official KIIP/TOPIK information.')}
      </p>

      <AnimatePresence>
        {viewer && <StoryViewer story={viewer} onClose={() => setViewer(null)} />}
        {storyOpen && (
          <StoryComposer
            onClose={() => setStoryOpen(false)}
            onDone={(story) => {
              setFeed((f) => (f ? { ...f, stories: [story, ...f.stories] } : f))
              setStoryOpen(false)
            }}
            streak={streak}
          />
        )}
        {composer && (
          <PostComposer
            onClose={() => setComposer(false)}
            onDone={(post) => {
              setFeed((f) => (f ? { ...f, posts: [post, ...f.posts] } : f))
              setComposer(false)
            }}
          />
        )}
        {profile && (
          <ProfileSheet
            handle={profile}
            onClose={() => setProfile(null)}
            onFollow={(h) => void toggleFollow(h)}
            following={Boolean(feed?.following.includes(`.${profile}`) || feed?.following.includes(profile))}
            onReport={() => setReportTarget({ handle: profile, name: profile })}
            onBlock={() => {
              void block(profile, profile)
              setProfile(null)
            }}
            onUnblock={() => void unblock(profile)}
          />
        )}
        {reportTarget && (
          <ReportSheet
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onDone={(text) => {
              setReportTarget(null)
              setToast(text)
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-[430px] rounded-[14px] bg-[#101828] px-3.5 py-2.5 text-[12.5px] font-medium text-white shadow-lift"
            role="status"
            data-testid="jamoa-toast"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ── one post ────────────────────────────────────────────────────────────── */

function SocialRings({
  feed,
  myName,
  myHandle,
  myStreak,
  mySpeaking,
  nudged,
  onNudge,
}: {
  feed:
    | {
        leaderboard?: { name: string; handle: string; speakingMinutes: number; streak: number; xp: number }[]
        friendStreaks?: { name: string; handle: string; streak: number; speakingMinutes: number }[]
        mySpeaking?: number
        myStreak?: number
      }
    | null
  myName: string
  myHandle: string
  myStreak: number
  mySpeaking: number
  nudged?: Record<string, boolean>
  onNudge?: (handle: string, name: string) => void
}) {
  const t = (uz: string, en: string) => pick(uz, en)
  const friends = feed?.friendStreaks ?? []
  const board = feed?.leaderboard ?? []
  const myMinutes = feed?.mySpeaking ?? mySpeaking
  const maxMinutes = Math.max(10, ...board.map((b) => b.speakingMinutes), myMinutes)
  const friendStack = friends.length
    ? friends.map((f) => ({ name: f.name, initial: initials(f.name) }))
    : board.map((b) => ({ name: b.name, initial: initials(b.name) }))

  return (
    <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="jamoa-retention">
      {/* friend streaks */}
      <div className="card p-3.5" data-testid="friend-streaks">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-warn/15 text-warn">
            <Flame size={15} fill="currentColor" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-secondary font-bold leading-tight text-ink">{t('Do‘stlar seriyasi', 'Friend streaks')}</p>
            <p className="t-caption text-ink3">{t('Sinfdoshlar bilan birga davom eting', 'Keep the streak together with friends')}</p>
          </div>
          {friendStack.length > 0 && <AvatarStack people={friendStack} size={28} max={4} />}
        </div>
        {friends.length === 0 ? (
          <p className="t-caption mt-3 rounded-[12px] bg-inset px-3 py-2.5 text-ink2">
            {t('Do‘stlaringizni .handle orqali qo‘shing — seriyalari shu yerda ko‘rinadi.', 'Add friends by .handle — their streaks show up here.')}
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5">
            {friends.slice(0, 5).map((f) => (
              <li key={f.handle} className="flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-bold text-white">
                  {initials(f.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-caption block truncate font-semibold text-ink">{f.name}</span>
                  <span className="t-caption block truncate text-[10px] text-accent">{f.handle}</span>
                </span>
                <span className="num chip-warn shrink-0 gap-1 px-2 py-0.5 text-[10.5px]">
                  <Flame size={10} fill="currentColor" /> {f.streak}
                </span>
                <button
                  type="button"
                  onClick={() => onNudge?.(f.handle, f.name)}
                  disabled={Boolean(nudged?.[f.handle])}
                  data-testid={`nudge-${f.handle.replace(/^\./, '')}`}
                  aria-label={`${t('Turtki berish', 'Nudge')} ${f.name}`}
                  title={t('Turtki / Wake up friend', 'Nudge / Wake up friend')}
                  className={cx(
                    'tap shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold',
                    nudged?.[f.handle] ? 'bg-goodSoft text-good' : 'bg-warn/15 text-warn',
                  )}
                >
                  {nudged?.[f.handle] ? '✓' : `🔥 ${t('Turtki', 'Nudge')}`}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="t-caption mt-2.5 flex items-center gap-1.5 text-[10.5px] text-ink3">
          <ShieldCheck size={11} className="text-accent" /> {t('Sizning seriyangiz', 'Your streak')}: <span className="num font-bold text-warn">{Math.max(myStreak, feed?.myStreak ?? 0)}</span>
        </p>
      </div>

      {/* speaking minutes leaderboard */}
      <div className="card p-3.5" data-testid="speaking-leaderboard">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accentSoft text-accent">
            <Sparkles size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-secondary font-bold leading-tight text-ink">{t('Gapirish daqiqalari reytingi', 'Speaking Minutes leaderboard')}</p>
            <p className="t-caption text-ink3">{t('Bu hafta kim ko‘proq gapirdi', 'Who spoke the most this week')}</p>
          </div>
        </div>
        <div className="mt-2.5 space-y-1.5">
          {(board.length > 0 ? board.slice(0, 5) : []).map((row, i) => (
            <div key={row.handle} className="flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-2">
              <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-card text-[11px] font-extrabold text-accent ring-1 ring-hairline">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-caption block truncate font-semibold text-ink">{row.name}</span>
                <span className="bar mt-1 block">
                  <i style={{ width: `${Math.max(4, Math.round((row.speakingMinutes / maxMinutes) * 100))}%` }} />
                </span>
              </span>
              <span className="num t-caption shrink-0 font-bold text-accent">
                {row.speakingMinutes} {t('daq', 'min')}
              </span>
            </div>
          ))}
          {board.length === 0 && (
            <p className="t-caption rounded-[12px] bg-inset px-3 py-2.5 text-ink2">
              {t('Hozircha reyting bo‘sh — Gapirish mashqini birinchi bo‘lib boshlang.', 'The leaderboard is empty — be the first to start a speaking drill.')}
            </p>
          )}
          <div className="flex items-center gap-2 rounded-[11px] border border-accent/40 bg-accentSoft px-2.5 py-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-bold text-white">
              {initials(myName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-caption block truncate font-bold text-accent">
                {t('Siz', 'You')} · {myHandle || myName}
              </span>
              <span className="bar mt-1 block">
                <i style={{ width: `${Math.max(4, Math.round((myMinutes / maxMinutes) * 100))}%` }} />
              </span>
            </span>
            <span className="num t-caption shrink-0 font-bold text-accent">
              {myMinutes} {t('daq', 'min')}
            </span>
          </div>
        </div>
        <p className="t-caption mt-2.5 text-[10.5px] text-ink3">
          {t('Faqat haqiqiy hisoblar · Gapirish mashqidagi daqiqalar', 'Real accounts only · minutes from speaking drills')}
        </p>
      </div>
    </section>
  )
}

function PostCard({
  post,
  following,
  commentsOpen,
  onLike,
  onFollow,
  onOpenComments,
  onCommentCount,
  onOpenProfile,
  isMine,
  onReport,
  onBlock,
}: {
  post: SocialPost
  following: boolean
  commentsOpen: boolean
  onLike: () => void
  onFollow: () => void
  onOpenComments: () => void
  onCommentCount: (n: number) => void
  onOpenProfile: () => void
  isMine: boolean
  onReport: () => void
  onBlock: () => void
}) {
  const [all, setAll] = useState<SocialComment[] | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const meta = KIND_META[post.kind] ?? KIND_META.note

  useEffect(() => {
    if (!commentsOpen) return
    setAll(null)
    void postComments(post.id)
      .then((res) => setAll(res.comments))
      .catch(() => setAll(post.commentsPreview))
  }, [commentsOpen, post.id, post.commentsPreview])

  const send = async () => {
    const body = draft.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      const res = await commentPost(post.id, body)
      setAll((list) => [...(list ?? []), res.comment])
      setDraft('')
      onCommentCount(res.comments)
    } catch {
      /* the draft stays so nothing is lost */
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="card overflow-hidden" data-testid="jamoa-post">
      <div className="flex items-center gap-2.5 px-4 pt-3.5">
        <button onClick={onOpenProfile} aria-label={`${post.author.name} profili`} className="tap shrink-0">
          <Avatar name={post.author.name} size={34} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <button onClick={onOpenProfile} className="tap t-secondary truncate font-semibold text-ink">
              {post.author.name}
            </button>
          </div>
          <p className="t-caption truncate text-ink3">
            {post.author.handle} · {timeAgo(post.createdAt)}
          </p>
        </div>
        {!isMine && post.author.handle && (
          <button
            onClick={onFollow}
            aria-pressed={following}
            className={cx(
              'tap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
              following ? 'border-hairline bg-inset text-ink2' : 'border-accent bg-accentSoft text-accent',
            )}
            data-testid="post-follow"
          >
            {following ? 'Kuzatilmoqda' : 'Kuzatish'}
          </button>
        )}
      </div>

      <div className="px-4 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={meta.cls}>{meta.label}</span>
          {post.scoreTag && <span className="chip-grey num" lang="ko">{post.scoreTag}</span>}
        </div>
        {post.title && <h3 className="t-headline mt-1.5">{post.title}</h3>}
        <p className="t-body mt-1 whitespace-pre-wrap text-ink2">{post.body}</p>
        {post.photo ? (
          <img
            src={`${API_BASE}${post.photo}`}
            alt=""
            loading="lazy"
            data-testid="post-photo"
            className="mt-2.5 max-h-[360px] w-full rounded-[14px] border border-hairline object-cover"
          />
        ) : null}
      </div>

      <div className="mt-3 flex items-center gap-4 border-t border-hairline px-4 py-2">
        <button
          onClick={onLike}
          aria-pressed={post.liked}
          aria-label="Yoqdi"
          className={cx('tap flex items-center gap-1.5 text-[13px] font-semibold', post.liked ? 'text-bad' : 'text-ink2')}
          data-testid="post-like"
        >
          <Heart size={16} fill={post.liked ? 'currentColor' : 'none'} />
          <span className="num">{post.likes}</span>
        </button>
        <button
          onClick={onOpenComments}
          aria-label="Izohlar"
          className="tap flex items-center gap-1.5 text-[13px] font-semibold text-ink2"
          data-testid="post-comments"
        >
          <MessageCircle size={16} />
          <span className="num">{post.comments}</span>
        </button>
        <span className="ml-auto flex items-center gap-1">
          {!isMine && post.author.handle ? (
            <button
              type="button"
              onClick={() => {
                setMenu((v) => !v)
                setConfirmBlock(false)
              }}
              aria-label="Ko‘proq: shikoyat yoki bloklash"
              aria-expanded={menu}
              data-testid="post-menu"
              className="tap grid h-8 w-8 place-items-center rounded-full text-ink3"
            >
              <MoreVertical size={15} />
            </button>
          ) : (
            <Bookmark size={14} className="text-ink3" />
          )}
        </span>
      </div>

      {menu && !isMine && (
        <div className="border-t border-hairline bg-card px-3 py-2" data-testid="post-menu-panel">
          {confirmBlock ? (
            <div className="rounded-[12px] bg-badSoft px-3 py-2.5">
              <p className="t-caption text-bad">
                <span className="font-bold">{post.author.name}</span> bloklansinmi? Uning postlari, hikoyalari
                va izohlari sizga ko‘rinmaydi.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmBlock(false)}
                  className="tap h-8 flex-1 rounded-full bg-card text-[12px] font-semibold text-ink2"
                >
                  Bekor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenu(false)
                    setConfirmBlock(false)
                    onBlock()
                  }}
                  data-testid="post-block-confirm"
                  className="tap h-8 flex-1 rounded-full bg-bad text-[12px] font-semibold text-white"
                >
                  Bloklash
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMenu(false)
                  onReport()
                }}
                data-testid="post-report"
                className="tap inline-flex items-center gap-1.5 rounded-full bg-inset px-2.5 py-1.5 text-[12px] font-semibold text-ink2"
              >
                <Flag size={12} className="text-warn" /> Shikoyat qilish
              </button>
              <button
                type="button"
                onClick={() => setConfirmBlock(true)}
                data-testid="post-block"
                className="tap inline-flex items-center gap-1.5 rounded-full bg-inset px-2.5 py-1.5 text-[12px] font-semibold text-ink2"
              >
                <Ban size={12} className="text-bad" /> Bloklash
              </button>
              <button
                type="button"
                onClick={() => setMenu(false)}
                className="tap ml-auto text-[12px] font-semibold text-ink3"
              >
                Yopish
              </button>
            </div>
          )}
        </div>
      )}

      {commentsOpen && (
        <div className="border-t border-hairline bg-active/60 px-4 py-3" data-testid="post-comment-list">
          {all === null ? (
            <div className="flex items-center gap-2 text-ink3">
              <Loader2 size={13} className="animate-spin" />
              <span className="t-caption">Izohlar yuklanmoqda…</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {all.map((c) => (
                <li key={c.id} className="flex items-start gap-2">
                  <Avatar name={c.author.name} size={22} />
                  <div className="min-w-0 flex-1">
                    <p className="t-caption">
                      <span className="font-semibold text-ink">{c.author.name}</span>{' '}
                      <span className="text-ink3">{c.author.handle}</span>
                    </p>
                    <p className="t-secondary text-ink2">{c.body}</p>
                  </div>
                </li>
              ))}
              {all.length === 0 && <li className="t-caption text-ink3">Birinchi izohni yozing.</li>}
            </ul>
          )}

          <div className="mt-2.5 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void send()
              }}
              placeholder="Izoh yozing…"
              aria-label="Izoh"
              data-testid="comment-input"
              className="t-secondary h-9 min-w-0 flex-1 rounded-full border border-hairline bg-card px-3 text-ink outline-none placeholder:text-ink3 focus:border-accent"
            />
            <button
              onClick={() => void send()}
              disabled={busy || !draft.trim()}
              aria-label="Yuborish"
              data-testid="comment-send"
              className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-white disabled:bg-inset disabled:text-ink3"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

/* ── referral card (rail + mobile) ───────────────────────────────────────── */

function ReferralCard({ credits, compact }: { credits: Credits | null; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [info, setInfo] = useState<{ link: string; count: number } | null>(null)

  useEffect(() => {
    void referralInfo()
      .then((r) => setInfo({ link: r.referralLink, count: r.referralCount }))
      .catch(() => undefined)
  }, [])

  const link = info?.link ?? credits?.referralLink ?? ''
  const copy = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* the link is still visible to copy by hand */
    }
  }

  return (
    <div className={cx('card p-3.5', compact ? 'mt-6' : '')} data-testid="referral-card">
      <p className="t-micro text-ink3">DO‘STNI TAKLIF QILING</p>
      <p className="t-caption mt-1 text-ink2">
        Har bir tasdiqlangan do‘st uchun sizga ham, unga ham <span className="font-bold text-accent">+25 AI kredit</span>.
      </p>
      <div className="mt-2 flex items-center gap-1.5 rounded-[10px] bg-inset px-2.5 py-2">
        <span className="t-caption min-w-0 flex-1 truncate" lang="ko">{link || '…'}</span>
        <button
          onClick={() => void copy()}
          aria-label="Havolani nusxalash"
          data-testid="referral-copy"
          className={cx('tap grid h-7 w-7 shrink-0 place-items-center rounded-full', copied ? 'bg-good text-white' : 'bg-card text-accent')}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className="t-caption text-ink3">Taklif qilingan: {info?.count ?? credits?.referralCount ?? 0}</span>
        <span className="chip-blue num">
          <Sparkles size={10} /> {credits?.unlimited ? '∞' : (credits?.remaining ?? 0)}
        </span>
      </div>
      {link && typeof navigator !== 'undefined' && 'share' in navigator && (
        <button
          onClick={() => void navigator.share?.({ title: 'Iqra', text: 'Koreys tilini birga o‘rganamiz!', url: link }).catch(() => undefined)}
          className="btn-quiet tap mt-2 h-8 w-full text-[12px]"
        >
          Ulashish
        </button>
      )}
    </div>
  )
}

/* ── story viewer ────────────────────────────────────────────────────────── */

function StoryViewer({ story, onClose }: { story: SocialStory; onClose: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 7000)
    return () => window.clearTimeout(t)
  }, [onClose])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${story.author.name} hikoyasi`}
      data-testid="story-viewer"
    >
      <motion.div
        initial={{ scale: 0.96, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        className="relative flex h-[520px] w-full max-w-[360px] flex-col overflow-hidden rounded-[24px] p-5 text-white"
        style={{ background: STORY_BG[story.bgStyle] ?? STORY_BG.blue }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/20 font-bold">{initials(story.author.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold">{story.author.name}</p>
            <p className="text-[10.5px] text-white/75">
              {story.author.handle} · {timeAgo(story.createdAt)}
            </p>
          </div>
          <button onClick={onClose} aria-label="Yopish" className="grid h-8 w-8 place-items-center rounded-full bg-black/20">
            <X size={16} />
          </button>
        </div>

        <div className="mt-auto mb-auto">
          {story.badge && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">
              {story.kind === 'streak' && <Flame size={12} />}
              {story.badge}
            </span>
          )}
          <p className="mt-3 text-[24px] font-extrabold leading-[31px] tracking-[-0.02em]">{story.text}</p>
        </div>

        <p className="text-[10px] text-white/70">Iqra · Jamoa hikoyasi · 24 soat</p>
      </motion.div>
    </motion.div>
  )
}

/* ── story composer ──────────────────────────────────────────────────────── */

function StoryComposer({
  onClose,
  onDone,
  streak,
}: {
  onClose: () => void
  onDone: (story: SocialStory) => void
  streak: number
}) {
  const [kind, setKind] = useState<'streak' | 'score' | 'tip' | 'question'>('tip')
  const [text, setText] = useState('')
  const [badge, setBadge] = useState(streak > 0 ? `${streak} kun` : '')
  const [bg, setBg] = useState<'blue' | 'mint' | 'violet' | 'amber'>('blue')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const send = async () => {
    if (text.trim().length < 2 || busy) return
    setBusy(true)
    setMsg('')
    try {
      const res = await postStory({ kind, text: text.trim(), badge: badge.trim(), bg_style: bg })
      onDone(res.story)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Hikoya saqlanmadi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SheetShell title="Hikoya qo‘shish" onClose={onClose}>
      <p className="t-caption text-ink2">Hikoya 24 soat ko‘rinadi — keyin o‘zi o‘chadi.</p>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {(
          [
            ['streak', 'Streak'],
            ['score', 'Natija'],
            ['tip', 'Maslahat'],
            ['question', 'Savol'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={cx(
              'tap rounded-[10px] border py-1.5 text-[12px] font-semibold',
              kind === k ? 'border-accent bg-accentSoft text-accent' : 'border-hairline text-ink2',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 300))}
        rows={3}
        placeholder="Bugungi natijangiz yoki maslahatingiz…"
        aria-label="Hikoya matni"
        data-testid="story-text"
        className="t-body mt-3 w-full resize-none rounded-[12px] border border-hairline bg-inset px-3 py-2.5 text-ink outline-none placeholder:text-ink3 focus:border-accent"
      />

      <div className="mt-2 flex gap-2">
        <input
          value={badge}
          onChange={(e) => setBadge(e.target.value.slice(0, 24))}
          placeholder="Belgi (masalan: 12 kun)"
          aria-label="Belgi"
          className="t-caption h-9 min-w-0 flex-1 rounded-full border border-hairline bg-inset px-3 text-ink outline-none"
        />
        <div className="flex gap-1">
          {(['blue', 'mint', 'violet', 'amber'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setBg(c)}
              aria-label={`Fon ${c}`}
              aria-pressed={bg === c}
              className={cx('h-9 w-7 rounded-full border-2', bg === c ? 'border-ink' : 'border-transparent')}
              style={{ background: STORY_BG[c] }}
            />
          ))}
        </div>
      </div>

      {msg && <p className="t-caption mt-2 text-bad">{msg}</p>}

      <button onClick={() => void send()} disabled={busy || text.trim().length < 2} className="btn-primary tap mt-4 h-12 text-[15px]" data-testid="story-send">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Hikoyani joylash
      </button>
    </SheetShell>
  )
}

/* ── post composer ───────────────────────────────────────────────────────── */

function PostComposer({ onClose, onDone }: { onClose: () => void; onDone: (post: SocialPost) => void }) {
  const s = useApp()
  const lastExam = s.exams[s.exams.length - 1]
  const [kind, setKind] = useState<'result' | 'note' | 'question' | 'tip'>('note')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [scoreTag, setScoreTag] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const send = async () => {
    if (body.trim().length < 4 || busy) return
    setBusy(true)
    setMsg('')
    try {
      const res = await createPost({ kind, title: title.trim(), body: body.trim(), score_tag: scoreTag.trim() })
      onDone(res.post)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Post saqlanmadi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SheetShell title="Yangi post" onClose={onClose}>
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            ['result', 'Natija'],
            ['note', 'Konspekt'],
            ['question', 'Savol'],
            ['tip', 'Maslahat'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={cx(
              'tap rounded-[10px] border py-1.5 text-[12px] font-semibold',
              kind === k ? 'border-accent bg-accentSoft text-accent' : 'border-hairline text-ink2',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value.slice(0, 120))}
        placeholder="Sarlavha (ixtiyoriy)"
        aria-label="Sarlavha"
        data-testid="post-title"
        className="t-secondary mt-3 h-10 w-full rounded-[11px] border border-hairline bg-inset px-3 font-semibold text-ink outline-none placeholder:font-normal placeholder:text-ink3 focus:border-accent"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, 2000))}
        rows={5}
        placeholder="Nima o‘rgandingiz yoki nima so‘ramoqchisiz?"
        aria-label="Post matni"
        data-testid="post-body"
        className="t-body mt-2 w-full resize-none rounded-[12px] border border-hairline bg-inset px-3 py-2.5 text-ink outline-none placeholder:text-ink3 focus:border-accent"
      />
      <div className="mt-2 flex gap-2">
        <input
          value={scoreTag}
          onChange={(e) => setScoreTag(e.target.value.slice(0, 40))}
          placeholder="Ball / daraja (masalan: KIIP 78/100)"
          aria-label="Ball belgisi"
          className="t-caption h-9 min-w-0 flex-1 rounded-full border border-hairline bg-inset px-3 text-ink outline-none"
        />
        {lastExam && kind === 'result' && (
          <button
            onClick={() => setScoreTag(`KIIP ${Math.round(lastExam.score)}/75`)}
            className="chip-blue shrink-0"
            type="button"
          >
            Oxirgi natija
          </button>
        )}
      </div>

      {msg && <p className="t-caption mt-2 text-bad">{msg}</p>}

      <button onClick={() => void send()} disabled={busy || body.trim().length < 4} className="btn-primary tap mt-4 h-12 text-[15px]" data-testid="post-send">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Joylash
      </button>
      <p className="t-caption mt-2 text-ink3">
        Shaxsiy ma’lumot (telefon, manzil, ARC raqami) yozmang. Post jamoaga ochiq ko‘rinadi.
      </p>
    </SheetShell>
  )
}

/* ── profile sheet ───────────────────────────────────────────────────────── */

function ProfileSheet({
  handle,
  onClose,
  onFollow,
  following,
  onReport,
  onBlock,
  onUnblock,
}: {
  handle: string
  onClose: () => void
  onFollow: (h: string) => void
  following: boolean
  onReport?: () => void
  onBlock?: () => void
  onUnblock?: () => void
}) {
  const [data, setData] = useState<Awaited<ReturnType<typeof socialProfile>> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void socialProfile(handle)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Profil topilmadi.'))
  }, [handle])

  return (
    <SheetShell title="Profil" onClose={onClose}>
      {error && <p className="t-secondary text-bad">{error}</p>}
      {!data && !error && (
        <div className="flex items-center gap-2 text-ink3">
          <Loader2 size={15} className="animate-spin" /> <span className="t-secondary">Yuklanmoqda…</span>
        </div>
      )}
      {data && (
        <>
          <div className="flex items-center gap-3">
            <Avatar name={data.profile.name} size={52} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="t-headline truncate">{data.profile.name}</p>
              </div>
              <p className="t-secondary text-ink3">{data.profile.handle}</p>
              <p className="t-caption mt-0.5 text-ink2">
                {data.profile.followers} kuzatuvchi · {data.profile.following} kuzatiladi
              </p>
            </div>
          </div>

          {!data.profile.isMe && (
            <button
              onClick={() => {
                onFollow(data.profile.handle.replace(/^\./, ''))
              }}
              className={cx('tap mt-3 h-10 w-full rounded-btn text-[13px] font-semibold', following ? 'btn-quiet' : 'bg-accent text-white')}
            >
              {following ? 'Kuzatishni to‘xtatish' : 'Kuzatish'}
            </button>
          )}

          {/* App Store 1.2: every person's page can be reported or blocked from here. */}
          {!data.profile.isMe && (
            <div className="mt-2 flex gap-2">
              {onBlock && !data.profile.blocked && (
                <button
                  type="button"
                  onClick={onBlock}
                  data-testid="profile-block"
                  className="tap inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-inset text-[12px] font-semibold text-ink2"
                >
                  <Ban size={13} className="text-bad" /> Bloklash
                </button>
              )}
              {onUnblock && data.profile.blocked && (
                <button
                  type="button"
                  onClick={onUnblock}
                  data-testid="profile-unblock"
                  className="tap inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-inset text-[12px] font-semibold text-ink2"
                >
                  <ShieldCheck size={13} className="text-good" /> Blokdan chiqarish
                </button>
              )}
              {onReport && (
                <button
                  type="button"
                  onClick={onReport}
                  data-testid="profile-report"
                  className="tap inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-inset text-[12px] font-semibold text-ink2"
                >
                  <Flag size={13} className="text-warn" /> Shikoyat
                </button>
              )}
            </div>
          )}

          {data.profile.blocked && (
            <p className="t-caption mt-2 rounded-[12px] bg-inset px-3 py-2 text-ink2">
              Bu odamni bloklagansiz — postlari va hikoyalari sizga ko‘rinmaydi.
            </p>
          )}

          <div className="mt-4 space-y-2">
            {data.posts.length === 0 ? (
              <p className="t-secondary text-ink3">Hozircha post yo‘q.</p>
            ) : (
              data.posts.map((p) => (
                <div key={p.id} className="rounded-[12px] bg-inset p-3">
                  <p className="t-caption text-ink3">{timeAgo(p.createdAt)} · {KIND_META[p.kind]?.label ?? p.kind}</p>
                  {p.title && <p className="t-secondary font-semibold">{p.title}</p>}
                  <p className="t-caption mt-0.5 line-clamp-3 text-ink2">{p.body}</p>
                  <p className="t-caption mt-1 text-ink3">♥ {p.likes} · 💬 {p.comments}</p>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </SheetShell>
  )
}

/* ── report sheet ────────────────────────────────────────────────────────── */

/**
 * The report path App Store review looks for: a reason, an optional note, and a confirmation that a
 * person (not a bot) reads it. The Worker stores it in `social_reports` and answers 429 when the same
 * account has an open report from the last day, so the button cannot be used to spam.
 */
function ReportSheet({
  target,
  onClose,
  onDone,
}: {
  target: { postId?: string; handle: string; name: string }
  onClose: () => void
  onDone: (text: string) => void
}) {
  const [reason, setReason] = useState<ReportReason>('spam')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const send = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await reportContent({ postId: target.postId, handle: target.postId ? undefined : target.handle, reason, note })
      onDone('Shikoyat yuborildi — 24 soat ichida ko‘rib chiqiladi. Rahmat!')
    } catch (e) {
      const code = (e as { code?: string }).code
      setError(
        code === 'report_pending'
          ? 'Oldingi shikoyatingiz hali ko‘rib chiqilmoqda. 24 soatdan keyin yana yozishingiz mumkin.'
          : e instanceof Error
            ? e.message
            : 'Shikoyat yuborilmadi.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <SheetShell title="Shikoyat qilish" onClose={onClose}>
      <p className="t-secondary text-ink2">
        <span className="font-semibold text-ink">{target.name || target.handle}</span> ning
        {target.postId ? ' posti' : ' profili'} bo‘yicha shikoyat. Shikoyat 24 soat ichida ko‘rib chiqiladi;
        qoidani buzgan kontent o‘chiriladi.
      </p>

      <div className="mt-3 space-y-1.5" data-testid="report-reasons">
        {REPORT_REASONS.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setReason(r.key)}
            aria-pressed={reason === r.key}
            data-testid={`report-reason-${r.key}`}
            className={cx(
              'tap flex w-full items-center gap-2 rounded-[12px] border px-3 py-2.5 text-left text-[13px] font-semibold',
              reason === r.key ? 'border-accent bg-accentSoft text-accent' : 'border-hairline bg-card text-ink2',
            )}
          >
            <span
              className={cx(
                'grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                reason === r.key ? 'border-accent bg-accent text-white' : 'border-hairline',
              )}
            >
              {reason === r.key && <Check size={10} />}
            </span>
            {r.label}
          </button>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="t-caption font-semibold text-ink2">Qo‘shimcha izoh (ixtiyoriy)</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={400}
          rows={3}
          data-testid="report-note"
          className="field mt-1 resize-none"
          placeholder="Nima uchun shikoyat qilyapsiz?"
        />
      </label>

      {error && (
        <p className="t-caption mt-2 rounded-[12px] bg-badSoft px-3 py-2 text-bad" data-testid="report-error">
          {error}
        </p>
      )}

      <button onClick={() => void send()} disabled={busy} className="btn-primary tap mt-3 h-12 text-[15px] justify-center" data-testid="report-send">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Flag size={16} />} Shikoyatni yuborish
      </button>
      <p className="t-caption mt-2 text-ink3">
        Yolg‘on shikoyat hisobingizni cheklashga olib kelishi mumkin. Shu odamni ko‘rmaslik uchun
        «Bloklash» dan foydalaning.
      </p>
    </SheetShell>
  )
}

/* ── shell for the bottom sheets ─────────────────────────────────────────── */

function SheetShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 backdrop-blur-[2px] md:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="jamoa-sheet"
    >
      <motion.div
        ref={ref}
        initial={{ y: 30, opacity: 0.7 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        className="max-h-[88dvh] w-full max-w-[520px] overflow-y-auto rounded-t-[24px] bg-card px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 md:rounded-[24px] md:pb-5"
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-dot md:hidden" />
        <div className="flex items-center gap-2">
          <h2 className="t-headline flex-1">{title}</h2>
          <button onClick={onClose} aria-label="Yopish" className="tap grid h-8 w-8 place-items-center rounded-full bg-inset text-ink2">
            <X size={16} />
          </button>
        </div>
        <div className="mt-3">{children}</div>
      </motion.div>
    </motion.div>
  )
}

