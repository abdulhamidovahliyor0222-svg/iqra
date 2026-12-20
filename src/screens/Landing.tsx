import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Flame,
  Gift,
  HardDrive,
  Heart,
  Lightbulb,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Moon,
  Pencil,
  Plus,
  Clock,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sun,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { KiipLogo } from '../components/KiipLogo'
import { IlhomSection } from '../components/IlhomSection'
import { CertificateCard } from '../components/CertificateCard'
import type { Certificate } from '../lib/v7'
import { InstallModal } from '../components/InstallModal'
import { InfoSheet } from '../components/InfoSheet'
import { TelegramLoginSheet } from '../components/TelegramLoginSheet'
import { FOOTER_GROUPS, INFO_DOCS, REVIEW_HOURS, SUPPORT_HOURS, type InfoKey } from '../data/legal'
import { cx } from '../components/ui'
import { SPRING_HOVER, SPRING_PRESS, SPRING_REVEAL } from '../lib/spring'
import { TiltCard, Odometer, AnimatedTick } from '../components/Motion'
import { KineticFilm } from '../components/KineticFilm'
import { PublicConcierge } from '../components/PublicConcierge'
import { BestOfShowcase } from '../components/BestOfShowcase'
import { useTheme } from '../lib/theme'
import { useUiLang, setUiLang, pick } from '../lib/i18n'
import { pendingRef } from '../lib/ref'
import { API_BASE } from '../lib/api'
import { kakaoSignInUrl } from '../lib/api'

/**
 * The official Iqra landing page — what a logged-out visitor sees before AuthGate.
 *
 * Clean-room promo rhythm modelled on high-converting app landing pages (Sweatcoin):
 * bold navy hero with a live interactive app preview → verified counters strip → ticker →
 * multi-device install showcase → feature highlights → privacy / trust callout → official footer.
 * Everything is drawn in Iqra's own palette (Apple blue, deep navy, emerald). Scroll reveals and
 * counters use motion/react and respect `prefers-reduced-motion`.
 */
export function Landing({ onStart }: { onStart: (mode: 'signup' | 'signin') => void }) {
  const { theme, setTheme } = useTheme()
  const uiLang = useUiLang()
  const [installOpen, setInstallOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState<InfoKey | null>(null)
  const [tgOpen, setTgOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  /*
   * A written page is also a URL, not only a tap: `?legal=privacy` opens it straight away, which is
   * what App Store Connect asks for in the "Privacy Policy URL" field and what allows a link in a
   * reply. Anything not in the list is ignored.
   */
  const openInfo = (key: InfoKey) => setInfoOpen(key)
  const [ref] = useState(() => {
    try {
      return new URL(window.location.href).searchParams.get('ref') || pendingRef()
    } catch {
      return pendingRef()
    }
  })

  // v12.1 — the Landing page scrolls as ONE continuous document: while it is on screen the locked
  // app viewport opens up (`html.landing-page` in index.css) and <html> is the only scroller.
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('landing-page')
    return () => root.classList.remove('landing-page')
  }, [])

  // Scroll-aware navbar: transparent over the dark Hero at the top, frosted glass after 40px.
  useEffect(() => {
    const el = document.getElementById('landing-scroll')
    const offset = () => {
      // The page now scrolls as one document (window); older embeds scrolled #landing-scroll.
      return Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0, el?.scrollTop || 0)
    }
    const onScroll = () => setScrolled(offset() >= 40)
    onScroll()
    el?.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el?.removeEventListener('scroll', onScroll)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    try {
      const wanted = new URL(window.location.href).searchParams.get('legal')
      if (!wanted) return
      const key = wanted.trim().toLowerCase()
      if (key in INFO_DOCS) setInfoOpen(key as InfoKey)
    } catch {
      /* no query string to read */
    }
  }, [])


  return (
    <div
      className="relative w-full overflow-x-clip bg-canvas"
      data-testid="landing"
      id="landing-scroll"
    >
      {/* ── top bar: theme-aware glowing frosted glass — luminous paper-teal gradient by day,
           deep obsidian-emerald glass by night once scrolled; transparent white-on-hero at the top ── */}
      <header
        className={cx(
          'landing-nav sticky top-0 z-30 w-full max-w-full overflow-hidden',
          scrolled
            ? 'backdrop-blur-2xl bg-gradient-to-r from-[#DFF1EB]/70 via-[#F7F4EE]/62 to-[#D8EFE8]/70 text-[#15201D] shadow-[0_8px_30px_rgba(14,102,85,0.12)] border-b border-white/50 dark:from-[#0E1D19]/75 dark:via-[#101816]/72 dark:to-[#0D211C]/75 dark:border-[#2DD4BF]/20 dark:shadow-[0_8px_30px_rgba(0,0,0,0.35)]'
            : 'backdrop-blur-xl landing-nav-top',
        )}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
        data-testid="landing-header"
        data-scrolled={scrolled ? 'true' : 'false'}
      >
        {/* v12.1 — soft teal luminosity inside the frosted glass once scrolled (never blocks controls) */}
        {scrolled && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_160%_at_15%_-20%,rgba(45,212,191,0.22),transparent_70%),radial-gradient(55%_160%_at_88%_-30%,rgba(47,158,151,0.16),transparent_72%)] dark:bg-[radial-gradient(60%_160%_at_15%_-20%,rgba(45,212,191,0.20),transparent_70%),radial-gradient(55%_160%_at_88%_-30%,rgba(45,212,191,0.14),transparent_72%)]"
          />
        )}
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="shrink-0">
              <KiipLogo size={32} tone={scrolled ? 'auto' : 'dark'} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[17px] font-extrabold leading-[20px] tracking-[-0.02em]">Iqra</p>
              <p className="nav-brand-sub hidden truncate text-[11px] leading-[14px] sm:block">
                Koreys tili · KIIP &amp; TOPIK
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-[13px] font-semibold lg:flex" aria-label="Sahifa bo‘limlari">
            <a href="#features" className="nav-link transition" data-testid="nav-features">
              {pick('Imkoniyatlar', 'Features')}
            </a>
            <a href="#showcase" className="nav-link transition" data-testid="nav-showcase">
              Showcase
            </a>
            <a href="#jamoa" className="nav-link transition" data-testid="nav-jamoa">
              {pick('Jamoa', 'Community')}
            </a>
            <a href="#ilhom" className="nav-link transition" data-testid="nav-ilhom">
              {pick('Ilhom', 'Inspiration')}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Oʻzbekcha / English — the visitor's choice here carries into sign-up, onboarding and the app */}
            <div
              role="group"
              aria-label="Til / Language"
              data-testid="landing-lang"
              className="nav-pill flex h-9 shrink-0 items-center rounded-full p-0.5 sm:h-10"
            >
              {([
                { key: 'uz', label: 'O‘zbekcha', short: 'UZ' },
                { key: 'en', label: 'English', short: 'EN' },
              ] as const).map((o) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => setUiLang(o.key)}
                  aria-pressed={uiLang === o.key}
                  data-testid={`landing-lang-${o.key}`}
                  className={cx(
                    'tap nav-tab h-8 rounded-full px-2 text-[11.5px] font-bold transition sm:h-9 sm:px-3 sm:text-[12px]',
                    uiLang === o.key && 'nav-tab-on',
                  )}
                >
                  <span className="sm:hidden">{o.short}</span>
                  <span className="hidden whitespace-nowrap sm:inline">{o.label}</span>
                </button>
              ))}
            </div>
            <motion.button
              type="button"
              onClick={(e) => setTheme(theme === 'dark' ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
              data-wipe
              aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
              data-testid="landing-theme-toggle"
              whileTap={{ scale: 0.86, rotate: -10 }}
              transition={SPRING_PRESS}
              className="nav-pill nav-icon tap grid h-9 w-9 shrink-0 place-items-center rounded-full sm:h-10 sm:w-10"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </motion.button>
            {/* Hidden below 640px: the hero already carries the install CTA, and the 390px header must stay crisp. */}
            <motion.button
              type="button"
              onClick={() => setInstallOpen(true)}
              data-testid="landing-install"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_PRESS}
              className="nav-install tap hidden h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold sm:inline-flex"
            >
              <Download size={15} className="nav-install-icon" />
              Ilovani o‘rnatish
            </motion.button>
            <motion.button
              type="button"
              onClick={() => onStart('signin')}
              data-testid="landing-signin"
              whileTap={{ scale: 0.93 }}
              whileHover={{ y: -1 }}
              transition={SPRING_PRESS}
              className="nav-cta tap inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[12.5px] font-bold sm:h-10 sm:px-4 sm:text-[13px]"
            >
              Kirish
            </motion.button>
          </div>
        </div>
      </header>

      <main id="main">
      {/* ── 1 · bold hero (deep teal → sage glow) — slides under the sticky header so the gradient reaches the top edge ── */}
      <section
        className="relative overflow-hidden bg-[#0C2022] text-white"
        style={{ marginTop: 'calc(-56px - env(safe-area-inset-top))', paddingTop: 'calc(56px + env(safe-area-inset-top))' }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden
          style={{
            background:
              'linear-gradient(135deg, #091A1B 0%, #10282A 30%, #15494C 64%, #1E6F73 100%)',
          }}
        />

        {/* v12 · desktop-only 3D floating social glass badges (pointer-events-none, clipped inside the Hero) */}
        <div className="pointer-events-none absolute inset-0 hidden select-none overflow-hidden lg:block" aria-hidden>
          <div className="float-badge absolute top-[24%] -left-2 hidden h-14 w-14 items-center justify-center rounded-[18px] border border-white/20 bg-white/10 shadow-lift backdrop-blur-xl xl:left-8 lg:flex">
            <GoogleGlyph size={26} />
          </div>
          <div className="float-badge absolute top-[58%] left-1 hidden h-14 w-14 items-center justify-center rounded-[18px] border border-white/20 bg-white/10 shadow-lift backdrop-blur-xl xl:left-12 lg:flex" style={{ animationDelay: '-2.4s' }}>
            <KakaoGlyph size={28} />
          </div>
          <div className="float-badge absolute top-[22%] right-1 hidden h-14 w-14 items-center justify-center rounded-[18px] border border-white/20 bg-white/10 shadow-lift backdrop-blur-xl xl:right-10 lg:flex" style={{ animationDelay: '-1.2s' }}>
            <TelegramGlyph size={26} />
          </div>
          <div className="float-badge absolute bottom-[16%] -right-2 hidden h-12 w-12 items-center justify-center rounded-[16px] border border-white/20 bg-white/10 shadow-lift backdrop-blur-xl xl:right-14 lg:flex" style={{ animationDelay: '-3.6s' }}>
            <span className="text-[22px] font-black leading-none text-white" lang="ko" aria-hidden>가</span>
          </div>
        </div>

        {ref && (
          <div className="relative mx-auto w-full max-w-6xl px-5 pt-4 sm:px-6">
            <div
              className="flex items-center gap-2.5 rounded-[16px] border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur"
              data-testid="landing-referral"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2F9E97] text-white">
                <Gift size={15} />
              </span>
              <p className="t-secondary min-w-0 flex-1 font-semibold leading-[18px] text-white">
                Do‘stingiz taklifi bilan +25 AI kredit oling
              </p>
              <span className="num shrink-0 rounded-full bg-white/15 px-2.5 py-[5px] text-[12px] font-semibold text-[#A8E6DC]">
                +25
              </span>
            </div>
          </div>
        )}

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-8 px-5 pb-12 pt-8 sm:px-6 md:grid-cols-[1.05fr_0.95fr] md:gap-10 md:pb-16 md:pt-14">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-center md:text-left"
          >
            <h1 className="balance text-[34px] font-extrabold leading-[40px] tracking-[-0.035em] text-white sm:text-[46px] sm:leading-[52px] md:text-[52px] md:leading-[57px]">
              Koreys tili, KIIP va TOPIK —{' '}
              <span className="text-[#A8E6DC]">
                bitta rasmiy platformada
              </span>
            </h1>
            <p className="t-body pretty mx-auto mt-4 max-w-[520px] text-white/75 md:mx-0 md:text-[17px] md:leading-[26px]">
              {pick(
                '100-ballik KIIP va TOPIK sinovlari, AI Ustoz, qulflangan audio, Jamoa va QR-sertifikat — o‘zbek tilida.',
                '100-point KIIP & TOPIK mocks, AI Ustoz, lockscreen audio, Jamoa and QR certificates — in Uzbek & English.',
              )}
            </p>

            <div className="mt-6 flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:justify-center md:justify-start">
              <motion.button
                type="button"
                onClick={() => onStart('signup')}
                data-testid="landing-start"
                whileHover={{ y: -2, scale: 1.035 }}
                whileTap={{ scale: 0.945 }}
                transition={SPRING_HOVER}
                className="tap inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full bg-white px-7 text-[16px] font-bold text-[#10282A] shadow-[0_20px_44px_-18px_rgba(0,0,0,.8)]"
              >
                Bepul boshlash <ArrowRight size={18} />
              </motion.button>
              <motion.button
                type="button"
                onClick={() => setInstallOpen(true)}
                data-testid="landing-download"
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.955 }}
                transition={SPRING_PRESS}
                className="tap inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-[12.5px] font-semibold leading-[17px] text-white backdrop-blur sm:max-w-[330px] sm:text-[13px]"
              >
                <Download size={17} className="shrink-0 text-[#A8E6DC]" />
                <span>{pick('Ilovani o‘rnatish', 'Install the app')}</span>
              </motion.button>
            </div>

            {/* v12 · compact 1-tap social sign-in row */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 md:justify-start" data-testid="hero-social">
              <span className="t-caption hidden text-white/60 sm:inline">{pick('Tez kirish:', 'Continue with:')}</span>
              <motion.button
                type="button"
                onClick={() => onStart('signin')}
                data-testid="hero-google"
                whileTap={{ scale: 0.93 }}
                whileHover={{ y: -1 }}
                transition={SPRING_PRESS}
                className="tap inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 text-[12.5px] font-semibold text-white backdrop-blur transition hover:bg-white/15"
              >
                <GoogleGlyph size={15} /> Google
              </motion.button>
              <motion.button
                type="button"
                onClick={() => setTgOpen(true)}
                data-testid="hero-telegram"
                whileTap={{ scale: 0.93 }}
                whileHover={{ y: -1 }}
                transition={SPRING_PRESS}
                className="tap inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 text-[12.5px] font-semibold text-white backdrop-blur transition hover:bg-white/15"
              >
                <TelegramGlyph size={15} /> Telegram
              </motion.button>
              <motion.button
                type="button"
                onClick={() => {
                  window.location.href = kakaoSignInUrl()
                }}
                data-testid="hero-kakao"
                whileTap={{ scale: 0.93 }}
                whileHover={{ y: -1 }}
                transition={SPRING_PRESS}
                className="tap inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 text-[12.5px] font-semibold text-white backdrop-blur transition hover:bg-white/15"
              >
                <KakaoGlyph size={16} /> KakaoTalk
              </motion.button>
            </div>



            {/* 3 punchy benefit pillars */}
            <div className="mt-6 grid grid-cols-3 gap-2" data-testid="landing-pillars">
              {(
                [
                  ['Kuniga 15 daqiqa', 'Bugungi reja', Zap],
                  ['AI Ustoz 24/7', 'PDF · rasm · savol', Brain],
                  ['QR Sertifikat', 'Jonli tekshiruv', BadgeCheck],
                ] as const
              ).map(([title, sub, Icon]) => (
                <div
                  key={title}
                  className="flex flex-col items-start gap-1.5 rounded-[15px] border border-white/15 bg-white/10 px-2.5 py-2.5 text-left backdrop-blur sm:flex-row sm:items-center sm:gap-2.5 sm:px-3"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-white/15 text-[#9AD6D0] sm:h-8 sm:w-8 sm:rounded-[10px]">
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-bold leading-[14px] text-white sm:text-[12.5px] sm:leading-[16px]">
                      {title}
                    </span>
                    <span className="block text-[10px] leading-[13px] text-white/55 sm:text-[11px] sm:leading-[15px]">
                      {sub}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          >
            <HeroPreview />
          </motion.div>
        </div>
      </section>

      {/* ── 1b · responsive Interactive Kinetic Launch Film (16:9 laptop · 9:16 phone) → #showcase ── */}
      <ScrollReveal>
        <KineticFilm />
      </ScrollReveal>

      {/* ── 2 · bold stat counters (deep navy band) ──────────────────────── */}
      <ScrollReveal>
      <section
        id="stats"
        className="landing-band relative scroll-mt-24 overflow-hidden"
        data-testid="landing-stats"
        aria-label="Iqra platforma ko‘rsatkichlari"
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#1E6F73] via-[#4F9D99] to-[#2F9E97]" aria-hidden />
        <div
          className="band-glow pointer-events-none absolute inset-0"
          aria-hidden
          style={{
            background:
              'radial-gradient(560px 240px at 10% 0%, rgba(47,158,151,0.38), transparent 70%), radial-gradient(480px 240px at 94% 100%, rgba(47,158,151,0.30), transparent 70%)',
          }}
        />
        <div className="relative mx-auto grid max-w-6xl grid-cols-2 gap-px md:grid-cols-4">
          <StatCard
            value={<CountUp to={100} suffix=" ball" />}
            ariaValue="100 ball"
            label="KIIP · TOPIK I & II"
            sub="Yozma + og‘zaki suhbat simulyatori"
            icon={<BookOpen size={16} />}
          />
          <StatCard
            value={<CountUp to={1} suffix=" GB" />}
            ariaValue="1 GB"
            label="Shaxsiy Xotira"
            sub="Har bir hisobda PDF, rasm va audio uchun"
            icon={<HardDrive size={16} />}
          />
          <StatCard
            value={<CountUp to={100} suffix="%" />}
            ariaValue="100%"
            label="QR Sertifikat"
            sub="Skanerlanganda jonli tekshiruv"
            icon={<BadgeCheck size={16} />}
          />
          <StatCard
            value={
              <>
                <span>AES-</span>
                <CountUp to={256} />
                <span>-GCM</span>
              </>
            }
            ariaValue="AES-256-GCM"
            label="Maxfiylik"
            sub="Kalitlar va fayllar shifrlangan"
            icon={<ShieldCheck size={16} />}
          />
        </div>
      </section>
      </ScrollReveal>

      {/* ── ticker (Sweatcoin-style proof strip) ─────────────────────────── */}
      <Ticker />

      {/* ── 3b · «Best of Iqra» product showcase → #features (legacy #install anchor kept) ── */}
      <span id="install" className="block scroll-mt-24" aria-hidden />
      <ScrollReveal>
        <BestOfShowcase />
      </ScrollReveal>

      {/* ── 4 · feature highlights → #jamoa (Jamoa, hikoyalar va QR-sertifikat) ── */}
      <ScrollReveal>
      <section id="jamoa" className="mx-auto w-full max-w-6xl scroll-mt-24 overflow-x-clip px-5 pt-12 sm:px-6 md:pt-16" data-testid="landing-features">
        <Reveal className="text-center">
          <p className="t-micro text-accent">{pick('JAMOA VA SERTIFIKAT', 'COMMUNITY & CERTIFICATE')}</p>
          <h2 id="features-title" className="mt-1 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">
            {pick('Jamoa, hikoyalar va QR-sertifikat', 'Community, stories and QR certificates')}
          </h2>
          <p className="t-secondary mx-auto mt-2 max-w-[560px] text-ink2">
            {pick(
              '24 soatlik hikoyalar, .handle profil va skanerlanganda jonli tekshiriladigan rasmiy sertifikat.',
              '24-hour stories, .handle profiles and an official certificate that verifies live when scanned.',
            )}
          </p>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 items-start gap-3.5 md:grid-cols-2 md:gap-4">
          <Reveal delay={0.16} className="h-full w-full min-w-0 max-w-full">
            <FeatureShell
              testId="feature-jamoa"
              badge="Jamoa va Hikoyalar"
              icon={<Users size={18} />}
              title="Jamoa va Do‘stlar"
              desc="24 soatlik hikoyalar, .handle profil, natija ulashish."
            >
              <FeatureJamoa onStart={() => onStart('signup')} />
            </FeatureShell>
          </Reveal>
          <Reveal delay={0.22} className="w-full min-w-0 max-w-full lg:sticky lg:top-24">
            <div className="flex flex-col gap-3.5">
              <FeatureShell
                testId="feature-cert"
                badge="100% Shaxsiy ma’lumotlar himoyasi"
                icon={<BadgeCheck size={18} />}
                title="QR-kodli Rasmiy Iqra Sertifikati"
                desc="Skanerlanganda jonli tekshiruv — natija istalgan qurilmada tasdiqlanadi."
              >
                <FeatureCert />
              </FeatureShell>
              <CertInsideCard />
            </div>
          </Reveal>
        </div>
      </section>
      </ScrollReveal>

      {/* ── 4b · «Samarqanddan Koreyaga · Ilhom» (midnight-navy editorial pause) ── */}
      <ScrollReveal>
        <IlhomSection onStart={() => onStart('signup')} />
      </ScrollReveal>

      {/* ── 5 · privacy / trust callout (Sweatcoin-style big number cards) ── */}

      <ScrollReveal>
      <section id="privacy" className="mx-auto w-full max-w-6xl scroll-mt-24 overflow-x-clip px-5 pt-12 sm:px-6 md:pt-16" data-testid="landing-privacy">
        <Reveal className="text-center">
          <p className="t-micro text-accent">ISHONCH VA MAXFIYLIK</p>
          <h2 className="mt-1 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">
            Ma’lumotlaringiz — faqat sizniki
          </h2>
          <p className="t-secondary mx-auto mt-2 max-w-[560px] text-ink2">
            Iqra o‘quv jarayoningizni saqlaydi, lekin shaxsiy ma’lumotlaringizni sotmaydi va AI ga
            yuborgan fayllaringizni saqlamaydi.
          </p>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Reveal delay={0.05} className="h-full">
            <TrustCard
              value={<CountUp to={100} suffix="%" />}
              title="Shaxsiy ma’lumotlar himoyasi"
              text="Parollar PBKDF2 bilan saqlanadi, sessiya HMAC bilan imzolanadi, shaxsiy API kalitlar AES-256-GCM bilan shifrlanadi. AI Ustozga yuborgan fayllaringiz saqlanmaydi."
              chips={['PBKDF2', 'HMAC', 'AES-256-GCM', 'Cloudflare R2']}
              icon={<Lock size={19} />}
            />
          </Reveal>
          <Reveal delay={0.12} className="h-full">
            <TrustCard
              value={<CountUp to={1} suffix=" GB" />}
              title="Shaxsiy xotira — sizning nazoratingizda"
              text="Har bir hisobga 1 GB ajratilgan: o‘quv PDF va rasmlaringiz, AI Ustozga biriktirgan fayllar. Istalgan faylni istalgan paytda o‘chirasiz."
              chips={['PDF', 'Rasm', 'Audio', 'Sinxronlash']}
              icon={<HardDrive size={19} />}
            />
          </Reveal>
        </div>
      </section>
      </ScrollReveal>

      {/* ── official Iqra footer (deep navy, Sweatcoin-style link map) ───── */}
      </main>
      <ScrollReveal>
      <footer className="landing-footer mt-12" data-testid="landing-footer">
        <div className="h-1 w-full bg-gradient-to-r from-[#2F9E97] via-[#4F9D99] to-[#1E6F73]" aria-hidden />
        <div className="mx-auto max-w-6xl px-5 pb-[calc(152px+env(safe-area-inset-bottom))] pt-9 text-left sm:px-6 sm:pb-14 sm:pt-11">
          <div className="grid grid-cols-1 gap-8 text-left md:grid-cols-[1.15fr_2fr]">
            <div className="max-w-[380px] text-left">
              <div className="flex items-center gap-2.5">
                <KiipLogo size={36} tone="auto" />
                <div>
                  <p className="text-[19px] font-extrabold leading-[22px] tracking-[-0.02em]">Iqra</p>
                  <p className="text-[11px] ft-muted">Koreys tili · KIIP &amp; TOPIK</p>
                </div>
              </div>
              <p className="mt-3 text-[12.5px] leading-[18px] ft-text">
                Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi. O‘zbek tilida, telefonda va
                kompyuterda.
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-start gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full ft-chip px-2.5 py-1 text-[11px] font-semibold ft-text">
                  <MapPin size={11} className="ft-icon" /> Janubiy Koreya · Busan
                </span>
                <span className="inline-flex items-center gap-1 rounded-full ft-chip px-2.5 py-1 text-[11px] font-semibold ft-text">
                  <ShieldCheck size={11} className="ft-icon" /> HTTPS · TLS
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-start gap-x-4 gap-y-0.5 text-[12px] ft-text">
                <a
                  href="https://www.socinet.go.kr"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="footer-link ft-link inline-flex items-center justify-start gap-1 px-0 py-1 text-left transition"
                >
                  socinet.go.kr <ArrowUpRight size={11} className="ft-arrow" />
                </a>
                <a
                  href="https://www.topik.go.kr"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="footer-link ft-link inline-flex items-center justify-start gap-1 px-0 py-1 text-left transition"
                >
                  topik.go.kr <ArrowUpRight size={11} className="ft-arrow" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 items-start gap-x-4 gap-y-6 text-left sm:gap-x-6 sm:gap-y-7 sm:grid-cols-4">
              {FOOTER_GROUPS.map((group) => (
                <div key={group.title} className="min-w-0 text-left">
                  <p className="ft-kicker text-left text-[10px] font-bold uppercase tracking-[0.12em]">{group.title}</p>
                  <div className="mt-1.5 flex flex-col items-start gap-0.5 text-left text-[12.5px] ft-text sm:mt-2.5 sm:gap-1">
                    {group.keys.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => openInfo(key)}
                        data-testid={`footer-${key}`}
                        className="footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left"
                      >
                        {INFO_DOCS[key].nav}
                      </button>
                    ))}
                    {group.title === 'Iqra' && (
                      <a href="#features" className="footer-link ft-link inline-flex items-center justify-start px-0 py-1 text-left transition">
                        Imkoniyatlar
                      </a>
                    )}
                    {group.title === 'Yordam' && (
                      <a href="#install" className="footer-link ft-link inline-flex items-center justify-start px-0 py-1 text-left transition">
                        O‘rnatish
                      </a>
                    )}
                  </div>
                </div>
              ))}

              <div className="min-w-0 text-left">
                <p className="ft-kicker text-left text-[10px] font-bold uppercase tracking-[0.12em]">Platforma</p>
                <div className="mt-1.5 flex flex-col items-start gap-0.5 text-left text-[12.5px] ft-text sm:mt-2.5 sm:gap-1">
                  <button type="button" onClick={() => onStart('signup')} className="footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left">
                    Bepul boshlash
                  </button>
                  <button type="button" onClick={() => onStart('signin')} className="footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left">
                    Kirish
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstallOpen(true)}
                    data-testid="footer-install"
                    className="footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left"
                  >
                    Ilovani o‘rnatish
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* the one line of support contact the footer promises */}
          <div className="mt-8 rounded-[16px] border ft-card px-4 py-3.5 text-left sm:flex sm:items-center sm:gap-3">
            <div className="flex items-center gap-2.5 sm:min-w-0 sm:flex-1">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full ft-chip ft-icon">
                <Mail size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold">Savolingiz yoki taklifingiz bormi?</p>
                <p className="text-[11.5px] leading-[16px] ft-muted">
                  {pick(
                    `O‘zbek yoki koreys tilida yozing — ${SUPPORT_HOURS}. Javob ${REVIEW_HOURS} soat ichida.`,
                    `Write in Uzbek or Korean — Monday–Saturday · 09:00–21:00 (KST). Reply within ${REVIEW_HOURS} hours.`,
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openInfo('contact')}
              data-testid="footer-contact-cta"
              className="tap mt-3 inline-flex h-10 w-auto shrink-0 items-center justify-start gap-1.5 self-start ft-cta rounded-full px-4 text-left text-[12.5px] font-bold sm:mt-0"
            >
              Aloqa <ArrowRight size={13} />
            </button>
          </div>

          <div className="mt-6 flex flex-col items-start gap-2 border-t pt-4 text-left text-[11px] ft-rule ft-faint sm:flex-row sm:items-center sm:justify-between">
            <span className="text-left">© 2026 Iqra · South Korea — Koreys tili, KIIP va TOPIK taʼlim platformasi</span>
            <span className="inline-flex flex-wrap items-center justify-start gap-x-1.5 gap-y-0.5 text-left">
              O‘zbek tilida o‘rganuvchilar uchun
              <span aria-hidden className="ft-faint">·</span>
              <button
                type="button"
                onClick={() => openInfo('privacy')}
                data-testid="footer-legal-privacy"
                className="footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left underline underline-offset-2 transition hover:ft-text"
              >
                {INFO_DOCS.privacy.nav}
              </button>
              <span aria-hidden className="ft-faint">·</span>
              <button
                type="button"
                onClick={() => openInfo('terms')}
                data-testid="footer-legal-terms"
                className="footer-link tap ft-link inline-flex items-center justify-start px-0 py-1 text-left underline underline-offset-2 transition hover:ft-text"
              >
                {INFO_DOCS.terms.nav}
              </button>
            </span>
          </div>
        </div>
      </footer>
      </ScrollReveal>

      <InfoSheet
        open={infoOpen !== null}
        doc={infoOpen}
        onClose={() => setInfoOpen(null)}
        onNavigate={(key) => setInfoOpen(key)}
        onStart={onStart}
      />

      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
      <TelegramLoginSheet open={tgOpen} onClose={() => setTgOpen(false)} />
      <PublicConcierge />
    </div>
  )
}

/* ── motion helpers ──────────────────────────────────────────────────────── */

/**
 * v12.1 — clean IntersectionObserver scroll reveal for a Landing section: it fades in and lifts the
 * last 16px once it enters the viewport (`opacity-0 translate-y-4` → `opacity-100 translate-y-0`,
 * 500ms), then stays put. Reduced-motion readers and browsers without IntersectionObserver get the
 * section straight away, and nothing animates off-screen forever.
 */
function ScrollReveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) {
    return (
      <div data-reveal="in" className={className}>
        {children}
      </div>
    )
  }
  return (
    <motion.div
      data-reveal="in"
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08, margin: '0px 0px -6% 0px' }}
      transition={SPRING_REVEAL}
    >
      {children}
    </motion.div>
  )
}

/** A soft fade-up that plays once when the element scrolls into view. */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ ...SPRING_REVEAL, delay }}
    >
      {children}
    </motion.div>
  )
}

/** Bold counter that ticks up from 0 the first time it enters the viewport. */
function CountUp({
  to,
  prefix = '',
  suffix = '',
  duration = 1400,
  className,
}: {
  to: number
  prefix?: string
  suffix?: string
  duration?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })
  const reduce = useReducedMotion()
  const [val, setVal] = useState(0)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setVal(to)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setVal(Math.round(to * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, to, duration, reduce])

  return (
    <span ref={ref} className={className} aria-label={`${prefix}${to}${suffix}`}>
      {prefix}
      {val}
      {suffix}
    </span>
  )
}

/* ── 2 · stat card ───────────────────────────────────────────────────────── */

function StatCard({
  value,
  ariaValue,
  label,
  sub,
  icon,
}: {
  value: ReactNode
  ariaValue: string
  label: string
  sub: string
  icon: ReactNode
}) {
  return (
    <motion.div
      className="flex flex-col gap-1 px-5 py-5 sm:px-6 md:py-7"
      data-testid="stat-card"
      aria-label={`${ariaValue} — ${label}`}
      whileHover={{ y: -4 }}
      transition={SPRING_HOVER}
    >
      <span className="band-icon grid h-8 w-8 place-items-center rounded-[10px]">{icon}</span>
      <p className="band-value num mt-1.5 text-[24px] font-extrabold leading-[28px] tracking-[-0.03em] sm:text-[30px] sm:leading-[34px] lg:text-[32px] lg:leading-[36px]">
        {value}
      </p>
      <p className="band-label text-[12px] font-bold">{label}</p>
      <p className="band-sub text-[11px] leading-[15px]">{sub}</p>
    </motion.div>
  )
}

/* ── ticker strip ────────────────────────────────────────────────────────── */

function Ticker() {
  const items = [
    'KIIP',
    'TOPIK I',
    'TOPIK II',
    'Kundalik koreys tili',
    'AI Ustoz',
    '1 GB shaxsiy xotira',
    'Jamoa va hikoyalar',
    'QR-kodli sertifikat',
    '100 ballik sinov',
    'Oflayn ochiladi',
  ]
  return (
    <div className="relative overflow-hidden border-b border-hairline bg-card/50 py-3" aria-hidden data-testid="landing-ticker">
      <div className="flex w-max animate-[iqra-marquee_34s_linear_infinite] motion-reduce:animate-none">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center gap-6 pr-6">
            {items.map((t) => (
              <span
                key={`${k}-${t}`}
                className="flex shrink-0 items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink3"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-accent to-[#2F9E97]" />
                {t}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── 1 · interactive hero preview: tap tasks, add, edit, watch the ring fill ─ */

type HeroTask = {
  id: string
  uz: string
  en: string
  metaUz: string
  metaEn: string
  done: boolean
}

const HERO_TASKS: HeroTask[] = [
  { id: 'words', uz: '8 so‘z takrorlash', en: 'Review 8 words', metaUz: 'SRS kartalar', metaEn: 'SRS cards', done: true },
  { id: 'grammar', uz: 'Grammatika · -는데 / -지만', en: 'Grammar · -는데 / -지만', metaUz: '12 savol', metaEn: '12 questions', done: true },
  { id: 'kiip', uz: 'KIIP sinov · 100 ball', en: 'KIIP exam · 100 pts', metaUz: 'Yozma + og‘zaki', metaEn: 'Written + oral', done: false },
]

const HERO_TASK_MAX = 48

function HeroPreview() {
  useUiLang()
  const [tasks, setTasks] = useState<HeroTask[]>(() => HERO_TASKS.map((t) => ({ ...t })))
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const nextId = useRef(1)

  const total = tasks.length
  const count = tasks.filter((t) => t.done).length
  const pct = total === 0 ? 0 : Math.round((count / total) * 100)
  const C = 2 * Math.PI * 26
  const xp = count * 40
  const changed = tasks.length !== HERO_TASKS.length || tasks.some((t, i) => t.id !== HERO_TASKS[i]?.id || t.uz !== HERO_TASKS[i]?.uz)

  const toggle = (id: string) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))

  const addTask = () => {
    const text = draft.replace(/\s+/g, ' ').trim().slice(0, HERO_TASK_MAX)
    if (!text) return
    setTasks((prev) => [
      ...prev,
      { id: `custom-${nextId.current++}`, uz: text, en: text, metaUz: 'Yangi', metaEn: 'New', done: false },
    ])
    setDraft('')
    setAdding(false)
  }

  const saveEdit = (id: string) => {
    const text = editDraft.replace(/\s+/g, ' ').trim().slice(0, HERO_TASK_MAX)
    if (text) setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, uz: text, en: text } : t)))
    setEditingId(null)
    setEditDraft('')
  }

  const removeTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
    if (editingId === id) setEditingId(null)
  }

  const resetTasks = () => {
    setTasks(HERO_TASKS.map((t) => ({ ...t })))
    setEditingId(null)
    setAdding(false)
    setDraft('')
    setEditDraft('')
  }

  const aiLine =
    total === 0
      ? pick('Bugungi reja bo‘sh — pastdagi «Vazifa qo‘shish» bilan boshlang.', 'Today’s plan is empty — add a task below to start.')
      : count === total
        ? pick('Ajoyib! Bugungi maqsad bajarildi — ertaga yangi reja tayyor bo‘ladi.', 'Great! Today’s goal is done — a fresh plan is ready tomorrow.')
        : pick(
            `Yana ${total - count} ta vazifa qoldi — keyingi qadamni bosib boshlang.`,
            `${total - count} more task${total - count > 1 ? 's' : ''} left — tap one to start.`,
          )

  return (
      <ScrollReveal>
        <TiltCard className="relative mx-auto w-full max-w-[340px] md:max-w-[380px]" max={8} tilt={false} testId="hero-preview-tilt">
          <div
            className="rounded-[28px] border border-white/20 bg-card p-4 text-ink shadow-[0_36px_90px_-30px_rgba(0,0,0,.85)] ring-1 ring-black/5 sm:p-5"
            data-testid="hero-preview"
          >
        <div className="flex items-center gap-2">
          <TiltCard max={16} className="shrink-0" testId="hero-emblem-tilt">
            <KiipLogo size={26} />
          </TiltCard>
          <span className="text-[14px] font-extrabold tracking-[-0.01em]">Iqra</span>
          <span className="chip-grey ml-auto px-2 py-0.5 text-[10px]">
            {pick('Bugun', 'Today')} · {pick('16-dek', 'Dec 16')}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-3.5 rounded-[20px] bg-inset p-3">
          <div className="relative h-[70px] w-[70px] shrink-0">
            <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden>
              <circle cx="32" cy="32" r="26" fill="none" stroke="rgb(var(--c-track))" strokeWidth="6" />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke={pct === 100 ? 'rgb(var(--c-good))' : 'rgb(var(--c-accent))'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(C * pct) / 100} ${C}`}
                className="transition-[stroke-dasharray,stroke] duration-500 ease-out"
              />
            </svg>
            <span
              className="num absolute inset-0 grid place-items-center text-[15px] font-extrabold transition"
              data-testid="hero-preview-pct"
            >
              <Odometer value={`${pct}%`} />
            </span>
          </div>
          <div className="min-w-0">
            <p className="t-headline leading-[22px]">{pick('Bugungi maqsad', 'Today’s goal')}</p>
            <p className="t-caption mt-0.5 text-ink2">
              <span className="num">{count}</span> / <span className="num">{total}</span> {pick('vazifa bajarildi', 'tasks done')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              <span className="chip-blue num px-2 py-0.5 text-[10px]">
                +<Odometer value={xp} /> XP
              </span>
              <span className="chip-warn px-2 py-0.5 text-[10px]">{pick('7 kun ketma-ket', '7-day streak')}</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 space-y-1.5" data-testid="hero-tasks">
          {total === 0 && (
            <p
              className="t-caption rounded-[13px] border border-dashed border-hairline px-3 py-3 text-center text-ink3"
              data-testid="hero-tasks-empty"
            >
              {pick('Hozircha vazifa yo‘q — yangi vazifa qo‘shing.', 'No tasks yet — add your first one.')}
            </p>
          )}
          {tasks.map((task, idx) => {
            const on = task.done
            const editing = editingId === task.id
            return (
              <div
                key={task.id}
                data-testid={`hero-task-row-${idx}`}
                className={cx(
                  'flex items-center rounded-[13px] bg-card ring-1 transition-colors',
                  on ? 'ring-good/30' : 'ring-hairline',
                )}
              >
                {editing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      saveEdit(task.id)
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1 py-1 pl-2.5 pr-1"
                    data-testid={`hero-task-edit-form-${idx}`}
                  >
                    <input
                      autoFocus
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value.slice(0, HERO_TASK_MAX))}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setEditingId(null)
                          setEditDraft('')
                        }
                      }}
                      maxLength={HERO_TASK_MAX}
                      placeholder={pick('Vazifa nomi…', 'Task name…')}
                      aria-label={pick('Vazifani tahrirlash', 'Edit task')}
                      data-testid={`hero-task-edit-input-${idx}`}
                      className="h-8 min-w-0 flex-1 rounded-full border border-accent/40 bg-inset px-2.5 text-[11.5px] font-semibold text-ink placeholder:text-ink3 focus:border-accent"
                    />
                    <button
                      type="submit"
                      aria-label={pick('Saqlash', 'Save')}
                      data-testid={`hero-task-edit-save-${idx}`}
                      className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-white"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null)
                        setEditDraft('')
                      }}
                      aria-label={pick('Bekor qilish', 'Cancel')}
                      data-testid={`hero-task-edit-cancel-${idx}`}
                      className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink3"
                    >
                      <X size={13} />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => toggle(task.id)}
                      aria-pressed={on}
                      data-testid={`hero-task-${idx}`}
                      className="tap flex min-w-0 flex-1 items-center gap-2.5 rounded-[13px] py-2 pl-2.5 pr-1 text-left"
                    >
                      <span
                        className={cx(
                          'grid h-5 w-5 shrink-0 place-items-center rounded-full transition',
                          on ? 'bg-good text-white' : 'border border-hairline text-ink3',
                        )}
                      >
                        {on ? <AnimatedTick size={12} /> : <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                      </span>
                      <span
                        className={cx(
                          't-caption min-w-0 flex-1 truncate font-semibold',
                          on ? 'text-ink2 line-through decoration-ink3/50' : 'text-ink',
                        )}
                      >
                        {pick(task.uz, task.en)}
                      </span>
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={on ? 'done' : 'meta'}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.14 }}
                          className={cx('t-caption shrink-0 font-semibold', on ? 'text-good' : 'text-accent')}
                        >
                          {on ? pick('Bajarildi', 'Done') : pick(task.metaUz, task.metaEn)}
                        </motion.span>
                      </AnimatePresence>
                    </button>
                    <div className="flex shrink-0 items-center pr-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(task.id)
                          setEditDraft(task.uz)
                          setAdding(false)
                        }}
                        aria-label={pick('Vazifani tahrirlash', 'Edit task')}
                        data-testid={`hero-task-edit-${idx}`}
                        className="tap grid h-7 w-6 place-items-center rounded-full text-ink3 transition hover:text-accent"
                      >
                        <Pencil size={11.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTask(task.id)}
                        aria-label={pick('Vazifani o‘chirish', 'Delete task')}
                        data-testid={`hero-task-delete-${idx}`}
                        className="tap grid h-7 w-6 place-items-center rounded-full text-ink3 transition hover:text-bad"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>

        <div className="mt-2" data-testid="hero-task-add-wrap">
          {adding ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                addTask()
              }}
              className="flex items-center gap-1.5 rounded-[13px] border border-dashed border-accent/50 bg-accentSoft/70 py-1 pl-2 pr-1"
              data-testid="hero-task-add-form"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-white">
                <Plus size={13} />
              </span>
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, HERO_TASK_MAX))}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setAdding(false)
                    setDraft('')
                  }
                }}
                maxLength={HERO_TASK_MAX}
                placeholder={pick('Yangi vazifa nomi…', 'New task name…')}
                aria-label={pick('Yangi vazifa nomi', 'New task name')}
                data-testid="hero-task-input"
                className="h-8 min-w-0 flex-1 bg-transparent px-0.5 text-[11.5px] font-semibold text-ink placeholder:text-ink3"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label={pick('Qo‘shish', 'Add')}
                data-testid="hero-task-submit"
                className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-white disabled:opacity-40"
              >
                <Check size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdding(false)
                  setDraft('')
                }}
                aria-label={pick('Bekor qilish', 'Cancel')}
                data-testid="hero-task-add-cancel"
                className="tap grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink3"
              >
                <X size={13} />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setAdding(true)
                  setEditingId(null)
                }}
                data-testid="hero-task-add"
                className="tap flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[13px] border border-dashed border-accent/40 bg-accentSoft/50 text-[11.5px] font-bold text-accent transition hover:bg-accentSoft"
              >
                <Plus size={13} /> {pick('Vazifa qo‘shish', 'Add task')}
              </button>
              {changed && (
                <button
                  type="button"
                  onClick={resetTasks}
                  data-testid="hero-task-reset"
                  className="tap inline-flex h-9 shrink-0 items-center gap-1 rounded-[13px] px-2 text-[11px] font-semibold text-ink3 transition hover:text-ink"
                >
                  <RotateCcw size={12} /> {pick('Tiklash', 'Reset')}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-2.5 flex items-start gap-2 rounded-[16px] bg-accentSoft px-3 py-2.5">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-white">
            <Lightbulb size={12} />
          </span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={`${count}-${total}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="t-caption text-ink2"
              data-testid="hero-preview-ai"
            >
              <span className="font-bold text-accent">AI Ustoz:</span> {aiLine}
            </motion.p>
          </AnimatePresence>
        </div>

        <p className="t-caption mt-2.5 text-center text-[10px] text-ink3">
          {pick('Interaktiv namuna — bosing, qo‘shing yoki tahrirlang', 'Interactive sample — tap, add or edit tasks')}
        </p>
      </div>
    </TiltCard>
      </ScrollReveal>
  )
}

/* ── 3 · multi-device install showcase cards ─────────────────────────────── */

/* ── 5 · trust card (big number + copy + chips) ──────────────────────────── */

function TrustCard({
  value,
  title,
  text,
  chips,
  icon,
}: {
  value: ReactNode
  title: string
  text: string
  chips: string[]
  icon: ReactNode
}) {
  return (
    <motion.div
      className="trust-card relative flex h-full flex-col overflow-hidden rounded-[24px] border border-white/10 p-5 text-white shadow-lift sm:p-6"
      whileHover={{ y: -4, scale: 1.01 }}
      transition={SPRING_HOVER}
    >
      <div className="relative flex items-start justify-between gap-3">
        <p className="num text-[46px] font-extrabold leading-[48px] tracking-[-0.04em] text-white sm:text-[54px] sm:leading-[56px]">
          {value}
        </p>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-[#9AD6D0]">
          {icon}
        </span>
      </div>
      <p className="relative mt-3 text-[18px] font-bold leading-[23px] tracking-[-0.015em] text-white">{title}</p>
      <p className="relative mt-1.5 text-[12.5px] leading-[19px] text-white/70">{text}</p>
      <div className="relative mt-4 flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <span
            key={chip}
            className="rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold text-[#BFE3FF]"
          >
            {chip}
          </span>
        ))}
      </div>
    </motion.div>
  )
}

/* ── 4 · feature card shell ──────────────────────────────────────────────── */

function FeatureShell({
  badge,
  icon,
  title,
  desc,
  children,
  testId,
}: {
  badge: string
  icon: ReactNode
  title: string
  desc: string
  children: ReactNode
  testId?: string
}) {
  return (
    <article
      id={testId === 'feature-jamoa' ? 'community' : undefined}
      data-testid={testId}
      className="card flex h-full w-full min-w-0 max-w-full scroll-mt-24 flex-col p-3 transition-shadow duration-200 hover:shadow-hero sm:p-5"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-accent">
          {icon}
        </span>
        <span className="chip-blue text-[10.5px]">{badge}</span>
      </div>
      <h3 className="t-headline mt-3 text-[18px] leading-[23px]">{title}</h3>
      <p className="t-secondary pretty mt-1 text-ink2">{desc}</p>
      <div className="mt-3.5 w-full min-w-0 max-w-full flex-1 rounded-[18px] bg-inset p-2.5 sm:p-3">{children}</div>
    </article>
  )
}

/* ── 4a · exam simulator preview ─────────────────────────────────────────── */

const EXAM_TRACKS = [
  { key: 'KIIP', score: 87, max: 100, note: '사전평가 · 100 ball', level: '61+ — 중급1' },
  { key: 'TOPIK I', score: 168, max: 200, note: '듣기 · 읽기', level: '3-daraja' },
  { key: 'TOPIK II', score: 214, max: 300, note: '듣기 · 쓰기 · 읽기', level: '4-daraja' },
] as const

export function FeatureExam() {
  const [i, setI] = useState(0)
  const t = EXAM_TRACKS[i]
  const pct = Math.round((t.score / t.max) * 100)

  return (
    <div data-testid="feature-exam-preview">
      <div className="flex rounded-full bg-card p-0.5 ring-1 ring-hairline" role="tablist" aria-label="Imtihon turi">
        {EXAM_TRACKS.map((tr, idx) => (
          <button
            key={tr.key}
            type="button"
            role="tab"
            aria-selected={idx === i}
            onClick={() => setI(idx)}
            className={cx(
              'tap flex-1 rounded-full px-2 py-1.5 text-[11.5px] font-semibold',
              idx === i ? 'bg-accent text-white shadow-sm' : 'text-ink2',
            )}
          >
            {tr.key}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <p className="t-caption text-ink2">{t.note}</p>
          <p className="num mt-0.5 text-[26px] font-extrabold leading-none tracking-[-0.02em]">
            {t.score}
            <span className="text-[13px] font-semibold text-ink3"> / {t.max}</span>
          </p>
        </div>
        <span className="chip-good num">{pct}%</span>
      </div>
      <div className="bar mt-2">
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="chip-grey text-[10.5px]">{t.level}</span>
        <span className="chip-blue text-[10.5px]">Og‘zaki suhbat · 25 ball</span>
      </div>
    </div>
  )
}

/* ── 4b · AI Ustoz preview ───────────────────────────────────────────────── */

const AI_MODES = [
  {
    key: 'PDF tahlili',
    ask: 'Shu grammatika PDF ini tahlil qilib ber',
    answer: '3 ta xatoni topdim: -는데 va -지만 farqi. Endi birga mashq qilamiz.',
  },
  {
    key: 'Suhbat tarixi',
    ask: 'Oldingi suhbatimizni davom ettiramizmi?',
    answer: 'Oxirgi 12 suhbat saqlangan — istalgan paytda o‘sha joydan davom eting.',
  },
  {
    key: 'Audio',
    ask: 'Bu gapni tabiiy talaffuzda eshitsam bo‘ladimi?',
    answer: 'Har bir so‘z va gap tabiiy koreys ovozida ijro etiladi.',
  },
] as const

export function FeatureAI() {
  const [i, setI] = useState(0)
  const m = AI_MODES[i]

  return (
    <div data-testid="feature-ai-preview">
      <div className="flex flex-wrap gap-1.5">
        {AI_MODES.map((mode, idx) => (
          <button
            key={mode.key}
            type="button"
            onClick={() => setI(idx)}
            aria-pressed={idx === i}
            className={cx(
              'tap rounded-full px-2.5 py-1 text-[11px] font-semibold',
              idx === i ? 'bg-accent text-white' : 'bg-card text-ink2 ring-1 ring-hairline',
            )}
          >
            {mode.key}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex justify-end">
          <p className="t-caption max-w-[85%] rounded-[14px] rounded-br-[4px] bg-accent px-3 py-2 text-white">
            {m.ask}
          </p>
        </div>
        <div className="flex items-start gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accentSoft text-accent">
            <Brain size={12} />
          </span>
          <p className="t-caption min-w-0 flex-1 rounded-[14px] rounded-tl-[4px] bg-card px-3 py-2 text-ink ring-1 ring-hairline">
            <span className="font-bold text-accent">AI Ustoz</span> · {m.answer}
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5">
        <span className="chip-grey px-2 py-0.5 text-[10px]">
          <HardDrive size={10} /> 1 GB xotira
        </span>
        <span className="chip-grey px-2 py-0.5 text-[10px]">PDF · rasm · audio</span>
      </div>
    </div>
  )
}

/* ── 4c · Jamoa preview ──────────────────────────────────────────────────── */

/**
 * A miniature of the Iqra certificate, drawn with the same colours as the real one: a parchment card,
 * the gold Suzani-knot seal, the score, the verification line and a QR motif. It carries no name and no
 * personal data on purpose — it is a picture of the document, not of a person.
 */
function MiniCertificate({ score = 92, level = 'KIIP 4' }: { score?: number; level?: string }) {
  return (
    <div
      data-testid="jamoa-demo-cert"
      className="relative overflow-hidden rounded-[12px] border border-[#E8D9B0] bg-[#FFFDF7] p-2.5"
      style={{ boxShadow: '0 1px 2px rgba(16,32,64,.08), inset 0 0 0 1px rgba(232,217,176,.55)' }}
    >
      <span className="pointer-events-none absolute left-1 top-1 h-3 w-3 rounded-tl-[6px] border-l-2 border-t-2 border-[#C9A227]/60" />
      <span className="pointer-events-none absolute right-1 top-1 h-3 w-3 rounded-tr-[6px] border-r-2 border-t-2 border-[#C9A227]/60" />
      <span className="pointer-events-none absolute bottom-1 left-1 h-3 w-3 rounded-bl-[6px] border-b-2 border-l-2 border-[#C9A227]/60" />
      <span className="pointer-events-none absolute bottom-1 right-1 h-3 w-3 rounded-br-[6px] border-b-2 border-r-2 border-[#C9A227]/60" />

      <div className="flex items-center gap-2">
        <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden className="shrink-0">
          <defs>
            <radialGradient id="iqra-seal" cx="38%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#2F9E97" />
              <stop offset="62%" stopColor="#0B4744" />
              <stop offset="100%" stopColor="#07302E" />
            </radialGradient>
          </defs>
          <circle cx="20" cy="20" r="18.5" fill="url(#iqra-seal)" stroke="#E8C56B" strokeWidth="1.2" />
          <g stroke="#F7E3A1" strokeWidth="1.1" fill="none" opacity="0.95">
            <path d="M20 8.5c4 4.5 7.5 8 7.5 11.5 0 4.1-3.4 7.5-7.5 7.5s-7.5-3.4-7.5-7.5c0-3.5 3.5-7 7.5-11.5z" />
            <circle cx="20" cy="20" r="4.2" />
          </g>
          <circle cx="20" cy="20" r="22.6" fill="none" stroke="#C9A227" strokeWidth="0.8" opacity="0.6" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="text-[8px] font-bold uppercase leading-[10px] tracking-[0.16em] text-[#8A6D2B]">
            Iqra · Sertifikat
          </p>
          <p className="truncate text-[11px] font-extrabold leading-[14px] text-[#0B4744]">
            {level} · {score}/100
          </p>
        </div>
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden className="shrink-0">
          <rect width="26" height="26" rx="3" fill="#0B4744" />
          <g fill="#FFFDF7">
            <rect x="3" y="3" width="6" height="6" />
            <rect x="4.4" y="4.4" width="3.2" height="3.2" fill="#0B4744" />
            <rect x="17" y="3" width="6" height="6" />
            <rect x="18.4" y="4.4" width="3.2" height="3.2" fill="#0B4744" />
            <rect x="3" y="17" width="6" height="6" />
            <rect x="4.4" y="18.4" width="3.2" height="3.2" fill="#0B4744" />
            <rect x="11" y="3" width="2" height="2" />
            <rect x="11" y="7" width="2" height="2" />
            <rect x="13" y="11" width="2" height="2" />
            <rect x="11" y="13" width="2" height="2" />
            <rect x="17" y="11" width="2" height="2" />
            <rect x="21" y="11" width="2" height="2" />
            <rect x="11" y="17" width="2" height="2" />
            <rect x="15" y="17" width="2" height="2" />
            <rect x="19" y="15" width="2" height="2" />
            <rect x="17" y="19" width="2" height="2" />
            <rect x="21" y="19" width="2" height="2" />
            <rect x="15" y="21" width="2" height="2" />
          </g>
        </svg>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 border-t border-[#E8D9B0] pt-1.5">
        <CheckCircle2 size={10} className="text-[#0B6B63]" />
        <span className="text-[9px] font-bold text-[#0B6B63]">Tasdiqlangan / Verified</span>
        <span className="ml-auto text-[8.5px] font-semibold text-[#8A6D2B]">QR · 24 soat</span>
      </div>
    </div>
  )
}

/**
 * Real generated study photos for the public Landing demo feed (no people, no personal data).
 */
function StudySnapshot({ caption, photo = 'desk' }: { caption?: string; photo?: 'desk' | 'cafe' }) {
  const src =
    photo === 'cafe'
      ? '/iqra-jamoa-uzbek-learner-cafe-korean-study-post.png'
      : '/iqra-jamoa-uzbek-learner-desk-korean-notes-post.png'
  return (
    <figure data-testid="jamoa-demo-study-photo" className="relative m-0 overflow-hidden rounded-[12px] ring-1 ring-hairline">
      <img
        src={src}
        alt={
          photo === 'cafe'
            ? pick(
                'Iqra Jamoa namunasi: kafeda koreys tili lug‘ati bilan mashq qilayotgan o‘quvchi',
                'Iqra Jamoa preview: a learner practising Korean with a vocabulary notebook at a cafe',
              )
            : pick(
                'Iqra Jamoa namunasi: dars stolida koreys tili daftari va konspekt',
                'Iqra Jamoa preview: a Korean study notebook and notes on a desk',
              )
        }
        width={1344}
        height={756}
        loading="lazy"
        decoding="async"
        className="block h-[118px] w-full object-cover"
      />
      {caption ? (
        <figcaption className="bg-card px-2 py-1 text-[9px] font-semibold leading-[13px] text-ink3">{caption}</figcaption>
      ) : null}
    </figure>
  )
}

/**
 * Public demo cast for the Landing preview only — neutral Uzbek learner personas, never seeded
 * into D1 or shown inside the signed-in Jamoa tab (which stays 100% real learners).
 */
type DemoLearner = {
  id: string
  name: string
  handle: string
  initial: string
  ring: string
  avatar: string
  badge: string
  story: {
    time: string
    headline: string
    ko: string
    uz: string
    chip: string
    bg: string
    /** an optional visual inside the story: the certificate, or a generated study photo */
    photo?: 'cert' | 'desk' | 'cafe'
  }
}

const DEMO_LEARNERS: DemoLearner[] = [
  {
    id: 'aziza',
    name: 'Aziza',
    handle: '.aziza',
    initial: 'A',
    ring: 'conic-gradient(from 210deg,#C9A227,#1E6F73,#2F9E97,#C9A227)',
    avatar: 'linear-gradient(145deg,#2F9E97,#1E6F73)',
    badge: 'Lv 4 · 12 kun',
    story: {
      time: '2 soat oldin',
      headline: 'KIIP 4-bosqich mashq sinovi',
      ko: '도서관은 주말에 오후 6시에 닫습니다.',
      uz: 'Kutubxona dam olish kunlari soat 18:00 da yopiladi.',
      chip: '92 / 100 ball',
      bg: 'linear-gradient(155deg,#0B4744 0%,#1E6F73 60%,#2F9E97 100%)',
      photo: 'cert',
    },
  },
  {
    id: 'jasur',
    name: 'Jasur',
    handle: '.jasur',
    initial: 'J',
    ring: 'conic-gradient(from 140deg,#C9A227,#1E6F73,#B45309,#C9A227)',
    avatar: 'linear-gradient(145deg,#D9A93B,#A87512)',
    badge: 'Lv 3 · 14 kun',
    story: {
      time: '3 soat oldin',
      headline: '14 kunlik seriya — to‘xtamadim!',
      ko: '오늘도 한국어 공부했어요!',
      uz: 'Bugun ham koreys tilini o‘rgandim!',
      chip: '14 kun ketma-ket',
      bg: 'linear-gradient(155deg,#0E4C4F 0%,#1E6F73 55%,#C9A227 130%)',
    },
  },
  {
    id: 'madina',
    name: 'Madina',
    handle: '.madina',
    initial: 'M',
    ring: 'conic-gradient(from 300deg,#34D399,#0EA5E9,#10B981,#34D399)',
    avatar: 'linear-gradient(145deg,#34D399,#0F766E)',
    badge: 'Lv 5 · 21 kun',
    story: {
      time: '5 soat oldin',
      headline: 'TOPIK II grammatika maslahati',
      ko: '비가 오는데 우산이 없어요.',
      uz: 'Yomg‘ir yog‘ayotgan edi, lekin soyabonim yo‘q.',
      chip: 'TOPIK II · 4급',
      bg: 'linear-gradient(155deg,#0F766E 0%,#1E6F73 55%,#2F9E97 100%)',
      photo: 'desk',
    },
  },
  {
    id: 'sardor',
    name: 'Sardor',
    handle: '.sardor',
    initial: 'S',
    ring: 'conic-gradient(from 40deg,#C9A227,#B45309,#8A5A10,#C9A227)',
    avatar: 'linear-gradient(145deg,#FBBF24,#B45309)',
    badge: 'Lv 2 · 7 kun',
    story: {
      time: 'kecha',
      headline: 'Savol: «-(으)ㄴ 지» qanday ishlatiladi?',
      ko: '한국어를 배운 지 일 년 됐어요.',
      uz: 'Koreys tilini o‘rgana boshlaganimga bir yil bo‘ldi.',
      chip: 'Grammatika · yangi savol',
      bg: 'linear-gradient(155deg,#1E3A3C 0%,#0F5A5E 55%,#C9A227 130%)',
    },
  },
  {
    id: 'dilnoza',
    name: 'Dilnoza',
    handle: '.dilnoza',
    initial: 'D',
    ring: 'conic-gradient(from 90deg,#2F9E97,#C9A227,#1E6F73,#2F9E97)',
    avatar: 'linear-gradient(145deg,#4F9D99,#1E6F73)',
    badge: 'Lv 3 · 9 kun',
    story: {
      time: '6 soat oldin',
      headline: 'TOPIK I sertifikati tayyor',
      ko: '시험을 잘 봤어요!',
      uz: 'Imtihonni yaxshi topshirdim!',
      chip: 'TOPIK I · 2급',
      bg: 'linear-gradient(155deg,#0B3B3D 0%,#1E6F73 52%,#C9A227 120%)',
      photo: 'cert',
    },
  },
  {
    id: 'oybek',
    name: 'Oybek',
    handle: '.oybek',
    initial: 'O',
    ring: 'conic-gradient(from 250deg,#0EA5E9,#22D3EE,#34D399,#0EA5E9)',
    avatar: 'linear-gradient(145deg,#22D3EE,#0284C7)',
    badge: 'Lv 2 · 6 kun',
    story: {
      time: '8 soat oldin',
      headline: 'Kechqurun 20 daqiqa: kartalar va o‘qish',
      ko: '매일 조금씩 공부해요.',
      uz: 'Har kuni ozgina bo‘lsa ham o‘qiyman.',
      chip: '0% → 20% · Hangul',
      bg: 'linear-gradient(155deg,#052E5C 0%,#0E4C7A 55%,#2F9E97 100%)',
      photo: 'cafe',
    },
  },
]

const DEMO_POSTS: {
  id: string
  author: string
  handle: string
  initial: string
  avatar: string
  time: string
  kind: 'natija' | 'seriya' | 'maslahat'
  text: string
  result?: { label: string; score: number; max: number; chip: string }
  ko?: string
  uz?: string
  likes: number
  comments: number
}[] = [
  {
    id: 'aziza-result',
    author: 'Aziza Karimova',
    handle: '.aziza',
    initial: 'A',
    avatar: 'linear-gradient(145deg,#2F9E97,#1E6F73)',
    time: '2 soat',
    kind: 'natija',
    text: 'KIIP 4-bosqich mashq sinovini 92/100 bilan tugatdim! O‘qish eng kuchli bo‘lim bo‘ldi.',
    result: { label: 'KIIP · 100 ballik sinov', score: 92, max: 100, chip: '61+ — 중급1' },
    likes: 24,
    comments: 6,
  },
  {
    id: 'jasur-streak',
    author: 'Jasur Toshmatov',
    handle: '.jasur',
    initial: 'J',
    avatar: 'linear-gradient(145deg,#38BDF8,#2563EB)',
    time: '5 soat',
    kind: 'seriya',
    text: '14 kun ketma-ket! Bugun 20 ta karta va bitta mock tugadi.',
    result: { label: 'Kunlik seriya', score: 14, max: 14, chip: '14 kun' },
    likes: 18,
    comments: 3,
  },
  {
    id: 'madina-tip',
    author: 'Madina Rakhimova',
    handle: '.madina',
    initial: 'M',
    avatar: 'linear-gradient(145deg,#34D399,#0F766E)',
    time: 'kecha',
    kind: 'maslahat',
    text: 'TOPIK II 쓰기 uchun: «-는데» davom yoki zid ma’no, «-지만» esa faqat «lekin».',
    ko: '비가 오는데 우산이 없어요.',
    uz: 'Yomg‘ir yog‘ayotgan edi, lekin soyabonim yo‘q.',
    likes: 31,
    comments: 9,
  },
]

function JamoaAvatar({
  initial,
  avatar,
  size = 26,
  ring,
}: {
  initial: string
  avatar: string
  size?: number
  ring?: string
}) {
  const inner = (
    <span
      className="grid place-items-center rounded-full font-extrabold text-white ring-2 ring-inset ring-white/25"
      style={{ width: size, height: size, background: avatar, fontSize: Math.max(10, size * 0.4) }}
    >
      {initial}
    </span>
  )
  if (!ring) return inner
  return (
    <span className="rounded-full p-[2.5px]" style={{ background: ring }}>
      {inner}
    </span>
  )
}

const DEMO_COMMENTS: Record<string, { name: string; uz: string; en: string }[]> = {
  'aziza-result': [
    { name: 'Jasur', uz: 'Zo‘r natija! O‘qish bo‘yicha maslahat bering.', en: 'Great score! Share some reading tips.' },
    { name: 'Madina', uz: 'KIIP 4 bosqichga muborak!', en: 'Congrats on KIIP stage 4!' },
  ],
  'jasur-streak': [
    { name: 'Aziza', uz: '14 kun — barakalla! Men ham davom etyapman.', en: '14 days — well done! I’m keeping it up too.' },
    { name: 'Sardor', uz: 'Bugun nechta karta qildingiz?', en: 'How many cards did you do today?' },
  ],
  'madina-tip': [
    { name: 'Dilnoza', uz: '«-는데» ni eslab qoldim, rahmat!', en: 'I finally remember «-는데», thanks!' },
    { name: 'Oybek', uz: 'Namunali gapni saqlab oldim.', en: 'Saved the example sentence.' },
  ],
}

function DemoTile({
  postId,
  author,
  handle,
  initial,
  avatar,
  time,
  kind,
  children,
  likes,
  comments,
}: {
  postId: string
  author: string
  handle: string
  initial: string
  avatar: string
  time: string
  kind: string
  children: ReactNode
  likes: number
  comments: number
}) {
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(likes)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [list, setList] = useState(() => (DEMO_COMMENTS[postId] ?? []).map((c) => ({ name: c.name, text: pick(c.uz, c.en) })))

  const toggleLike = () => {
    setLiked((v) => !v)
    setLikeCount((c) => c + (liked ? -1 : 1))
  }

  return (
    <article className="w-full min-w-0 max-w-full rounded-[14px] bg-card p-2.5 ring-1 ring-hairline">
      <div className="flex items-center gap-2">
        <JamoaAvatar initial={initial} avatar={avatar} size={26} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="truncate text-[11.5px] font-bold leading-[15px] text-ink">{author}</span>
            <span className="shrink-0 text-[9.5px] font-semibold text-accent">{handle}</span>
          </div>
          <p className="t-caption text-[9.5px] text-ink3">
            {time} · {kind}
          </p>
        </div>
      </div>
      <div className="mt-1.5">{children}</div>
      <div className="mt-2 flex items-center gap-3 text-ink3">
        <button
          type="button"
          onClick={toggleLike}
          aria-pressed={liked}
          aria-label={pick('Layk', 'Like')}
          data-testid={`demo-like-${postId}`}
          className="tap flex items-center gap-1 text-[10px] font-semibold"
        >
          <Heart
            size={11}
            className={cx('text-rose-500 transition-transform', liked ? 'scale-125 fill-rose-500' : '')}
          />{' '}
          <span data-testid={`demo-like-count-${postId}`}>{likeCount}</span>
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={pick('Izohlar', 'Comments')}
          data-testid={`demo-comments-${postId}`}
          className="tap flex items-center gap-1 text-[10px] font-semibold"
        >
          <MessageCircle size={11} /> <span data-testid={`demo-comment-count-${postId}`}>{comments + (list.length - (DEMO_COMMENTS[postId]?.length ?? 0))}</span>
        </button>
        <Share2 size={11} className="ml-auto" />
      </div>
      {open && (
        <div className="mt-1.5 rounded-[11px] bg-inset p-2" data-testid={`demo-comment-list-${postId}`}>
          <div className="space-y-1">
            {list.map((c, i) => (
              <p key={`${c.name}-${i}`} className="text-[10px] leading-[14px] text-ink2" data-testid={`demo-comment-${postId}-${i}`}>
                <b className="text-ink">{c.name}</b> {c.text}
              </p>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const text = draft.trim()
              if (!text) return
              setList((l) => [...l, { name: pick('Siz', 'You'), text }])
              setDraft('')
            }}
            className="mt-1.5 flex gap-1.5"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, 120))}
              placeholder={pick('Izoh yozing…', 'Write a comment…')}
              aria-label={pick('Izoh yozing', 'Write a comment')}
              data-testid={`demo-comment-input-${postId}`}
              className="h-8 min-w-0 flex-1 rounded-full border border-hairline bg-card px-2.5 text-[10.5px] text-ink placeholder:text-ink3 focus:border-accent"
            />
            <button
              type="submit"
              data-testid={`demo-comment-send-${postId}`}
              className="tap h-8 shrink-0 rounded-full bg-accent px-2.5 text-[10.5px] font-bold text-white"
            >
              {pick('Yuborish', 'Post')}
            </button>
          </form>
        </div>
      )}
    </article>
  )
}

function FeatureJamoa({ onStart }: { onStart: () => void }) {
  const [storyIdx, setStoryIdx] = useState<number | null>(null)
  const [myStoryOpen, setMyStoryOpen] = useState(false)

  return (
    <div data-testid="feature-jamoa-preview" className="flex h-full w-full min-w-0 max-w-full flex-col">
      <div className="flex items-center justify-between gap-2">
        <span
          data-testid="jamoa-preview-demo-label"
          className="rounded-full bg-card px-2 py-0.5 text-[9.5px] font-semibold tracking-[0.01em] text-ink3 ring-1 ring-hairline"
        >
          Namuna ko‘rinishi
        </span>
        <span className="flex items-center gap-1 rounded-full bg-card px-2 py-1 text-[10px] font-semibold text-ink2 ring-1 ring-hairline">
          <Clock size={10} className="text-accent" /> 24 soat
        </span>
      </div>

      {/* story ring strip */}
      <div
        className="scrollbar-none mt-2.5 flex w-full min-w-0 max-w-full items-start gap-1.5 overflow-x-auto pb-0.5"
        role="list"
        aria-label="Namuna hikoyalar"
        data-testid="jamoa-demo-stories"
      >
        {DEMO_LEARNERS.map((l, i) => (
          <button
            key={l.id}
            type="button"
            role="listitem"
            onClick={() => setStoryIdx(i)}
            data-testid={`jamoa-demo-story-${l.id}`}
            aria-label={`${l.name} hikoyasi (namuna)`}
            className="tap flex w-[52px] shrink-0 flex-col items-center gap-0.5"
          >
            <JamoaAvatar initial={l.initial} avatar={l.avatar} size={42} ring={l.ring} />
            <span className="mt-0.5 text-[10px] font-semibold leading-[13px] text-ink2">{l.name}</span>
            <span className="whitespace-nowrap rounded-full bg-card px-1.5 text-[8px] font-semibold leading-[13px] text-ink3 ring-1 ring-hairline">
              {l.badge}
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMyStoryOpen(true)}
          data-testid="jamoa-demo-add"
          aria-label="O‘z hikoyangizni ko‘ring — tez namuna"
          className="tap flex w-[52px] shrink-0 flex-col items-center gap-0.5"
        >
          <span className="grid h-[47px] w-[47px] place-items-center rounded-full border-2 border-dashed border-accent/50 bg-accentSoft text-accent">
            <Plus size={16} />
          </span>
          <span className="mt-0.5 text-[10px] font-semibold leading-[13px] text-accent">Siz</span>
          <span className="text-[8px] font-semibold leading-[13px] text-ink3">Hikoya</span>
        </button>
      </div>

      {/* example posts */}
      <div className="mt-2.5 w-full min-w-0 max-w-full space-y-2" data-testid="jamoa-demo-posts">
        <DemoTile
          postId="aziza-result"
          author={DEMO_POSTS[0].author}
          handle={DEMO_POSTS[0].handle}
          initial={DEMO_POSTS[0].initial}
          avatar={DEMO_POSTS[0].avatar}
          time={pick(DEMO_POSTS[0].time, '2 h')}
          kind={pick(DEMO_POSTS[0].kind, 'result')}
          likes={DEMO_POSTS[0].likes}
          comments={DEMO_POSTS[0].comments}
        >
          <p className="text-[11.5px] leading-[17px] text-ink2">{pick(DEMO_POSTS[0].text, 'Finished the KIIP stage 4 mock with 92/100! Reading was my strongest section.')}</p>
          {DEMO_POSTS[0].result ? (
            <div className="mt-1.5 rounded-[11px] bg-inset px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-semibold text-ink3">{pick(DEMO_POSTS[0].result.label, 'KIIP · 100-point exam')}</span>
                <span className="num text-[12px] font-extrabold text-ink">
                  {DEMO_POSTS[0].result.score}
                  <span className="text-[9px] font-semibold text-ink3"> / {DEMO_POSTS[0].result.max}</span>
                </span>
              </div>
              <div className="bar mt-1.5">
                <i style={{ width: `${(DEMO_POSTS[0].result.score / DEMO_POSTS[0].result.max) * 100}%` }} />
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="chip-good num px-1.5 py-0 text-[9.5px]">92%</span>
                <span className="text-[9.5px] font-semibold text-ink3">{DEMO_POSTS[0].result.chip}</span>
              </div>
            </div>
          ) : null}
          <div className="mt-1.5">
            <MiniCertificate score={92} level="KIIP 4" />
          </div>
        </DemoTile>

        <DemoTile
          postId="jasur-streak"
          author={DEMO_POSTS[1].author}
          handle={DEMO_POSTS[1].handle}
          initial={DEMO_POSTS[1].initial}
          avatar={DEMO_POSTS[1].avatar}
          time={pick(DEMO_POSTS[1].time, '5 h')}
          kind={pick(DEMO_POSTS[1].kind, 'streak')}
          likes={DEMO_POSTS[1].likes}
          comments={DEMO_POSTS[1].comments}
        >
          <p className="text-[11.5px] leading-[17px] text-ink2">{pick(DEMO_POSTS[1].text, '14 days in a row! Today: 20 cards and one mock done.')}</p>
          <div className="mt-1.5 flex items-center gap-2 rounded-[11px] bg-inset px-2.5 py-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-warn/15 text-warn">
              <Flame size={13} fill="currentColor" />
            </span>
            <span className="text-[10.5px] font-bold text-ink">{pick('14 kun ketma-ket', '14 days in a row')}</span>
            <span className="ml-auto text-[9.5px] font-semibold text-ink3">{pick('Bugun ✓', 'Today ✓')}</span>
          </div>
          <div className="mt-1.5">
            <StudySnapshot photo="cafe" caption={pick('Kafeda 20 daqiqa takror · kunlik maqsad ✓', '20 min review at a café · daily goal ✓')} />
          </div>
        </DemoTile>

        <DemoTile
          postId="madina-tip"
          author={DEMO_POSTS[2].author}
          handle={DEMO_POSTS[2].handle}
          initial={DEMO_POSTS[2].initial}
          avatar={DEMO_POSTS[2].avatar}
          time={pick(DEMO_POSTS[2].time, 'yesterday')}
          kind={pick(DEMO_POSTS[2].kind, 'tip')}
          likes={DEMO_POSTS[2].likes}
          comments={DEMO_POSTS[2].comments}
        >
          <p className="text-[11.5px] leading-[17px] text-ink2">{pick(DEMO_POSTS[2].text, 'For TOPIK II 쓰기: «-는데» sets the scene or continues an idea; «-지만» only means «but».')}</p>
          <div className="mt-1.5 rounded-[11px] bg-inset px-2.5 py-2">
            <p className="text-[12px] font-semibold leading-[18px] text-ink" lang="ko">
              {DEMO_POSTS[2].ko}
            </p>
            <p className="mt-0.5 flex items-start gap-1 text-[10px] leading-[15px] text-ink2">
              <Lightbulb size={11} className="mt-[2px] shrink-0 text-accent" />
              {pick(DEMO_POSTS[2].uz ?? '', 'It was raining, but I had no umbrella.')}
            </p>
          </div>
          <div className="mt-1.5">
            <StudySnapshot photo="desk" caption={pick('TOPIK II · o‘qish · kunlik 20 daqiqa', 'TOPIK II · reading · 20 min daily')} />
          </div>
        </DemoTile>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
        <span className="chip-blue px-2 py-0.5 text-[10px]">.handle</span>
        <span className="t-caption text-[10px] text-ink3">
          · {pick('hisob ochilgach Jamoa’da faqat haqiqiy o‘rganuvchilar', 'after sign-up, Jamoa shows real learners only')} 
        </span>
      </div>

      {myStoryOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="presentation"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setMyStoryOpen(false)}
          data-testid="jamoa-my-story-backdrop"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={pick('Sizning hikoyangiz (namuna)', 'Your story (preview)')}
            data-testid="jamoa-my-story"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[340px] overflow-hidden rounded-[26px] p-5 text-white shadow-lift"
            style={{ background: 'linear-gradient(155deg,#0E6655 0%,#1E6F73 55%,#C9A227 140%)' }}
          >
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white/20 ring-2 ring-white/70">
                <Plus size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold">{pick('Sizning hikoyangiz', 'Your story')} · .siz</p>
                <p className="text-[10px] font-semibold text-white/70">{pick('24 soat · do‘stlaringizga', '24 h · to your friends')} · {pick('namuna', 'preview')}</p>
              </div>
              <button
                type="button"
                onClick={() => setMyStoryOpen(false)}
                aria-label={pick('Yopish', 'Close')}
                data-testid="jamoa-my-story-close"
                className="tap grid h-8 w-8 place-items-center rounded-full bg-white/15"
              >
                <X size={15} />
              </button>
            </div>
            <p className="mt-4 text-[19px] font-extrabold leading-[26px]">
              {pick('Bugun birinchi 0% darsni tugatdim!', 'Finished my first 0% lesson today!')}
            </p>
            <div className="mt-3 rounded-[14px] bg-white/12 px-3 py-2.5 ring-1 ring-white/15">
              <p className="text-[15px] font-semibold leading-[24px]" lang="ko">오늘 처음으로 한국어를 배웠어요.</p>
              <p className="mt-1 text-[11.5px] text-white/85">{pick('Bugun birinchi marta koreys tilini o‘rgandim.', 'Today I learned Korean for the first time.')}</p>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMyStoryOpen(false)
                  onStart()
                }}
                data-testid="jamoa-my-story-start"
                className="tap h-11 flex-1 rounded-full bg-white text-[12.5px] font-bold text-[#14383A]"
              >
                {pick('Iqra’da boshlash', 'Start on Iqra')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <JamoaStorySheet
        index={storyIdx}
        onClose={() => setStoryIdx(null)}
        onPrev={() => setStoryIdx((i) => (i === null ? 0 : (i - 1 + DEMO_LEARNERS.length) % DEMO_LEARNERS.length))}
        onNext={() => setStoryIdx((i) => (i === null ? 0 : (i + 1) % DEMO_LEARNERS.length))}
        onStart={() => {
          setStoryIdx(null)
          onStart()
        }}
      />
    </div>
  )
}

/** A phone-style 24-hour story preview opened from the Landing ring strip (public, no account). */
function JamoaStorySheet({
  index,
  onClose,
  onPrev,
  onNext,
  onStart,
}: {
  index: number | null
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onStart: () => void
}) {
  const open = index !== null
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onNext()
      else if (e.key === 'ArrowLeft') onPrev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, onNext, onPrev])
  // Instagram-style 5-second auto-progress per story
  useEffect(() => {
    if (!open) return
    setTick(0)
    const started = performance.now()
    const t = window.setInterval(() => {
      const pct = ((performance.now() - started) / 5000) * 100
      if (pct >= 100) {
        setTick(0)
        onNext()
      } else setTick(pct)
    }, 80)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index])

  if (typeof document === 'undefined') return null
  const learner = open ? DEMO_LEARNERS[index] : null

  return createPortal(
    <AnimatePresence>
      {open && learner ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 sm:p-6"
          onClick={onClose}
          data-testid="jamoa-story-backdrop"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${learner.name} hikoyasi (namuna)`}
            data-testid="jamoa-story-sheet"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0, 0, 1, 0] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[360px] overflow-hidden rounded-[28px] text-white shadow-lift"
            style={{ background: learner.story.bg }}
          >
            <div className="flex gap-1 px-3 pt-3" data-testid="jamoa-story-progress">
              {DEMO_LEARNERS.map((_, i) => (
                <span key={i} className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/25">
                  <span
                    className="block h-full rounded-full bg-white transition-[width] duration-100 ease-linear"
                    style={{ width: i < (index ?? 0) ? '100%' : i === index ? `${tick}%` : '0%' }}
                  />
                </span>
              ))}
            </div>
            {/* Instagram-style tap zones: left half → previous, right half → next */}
            <button
              type="button"
              onClick={onPrev}
              aria-label="Oldingi hikoya"
              data-testid="jamoa-story-tap-prev"
              className="absolute bottom-0 left-0 top-12 z-30 w-1/2 cursor-pointer"
            />
            <button
              type="button"
              onClick={onNext}
              aria-label="Keyingi hikoya"
              data-testid="jamoa-story-tap-next"
              className="absolute bottom-0 right-0 top-12 z-30 w-1/2 cursor-pointer"
            />
            <div className="relative z-40 flex items-center gap-2 px-4 pt-2.5">
              <JamoaAvatar initial={learner.initial} avatar={learner.avatar} size={32} ring="rgba(255,255,255,.85)" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-bold leading-[16px]">
                  {learner.name} <span className="font-semibold text-white/70">· {learner.handle}</span>
                </p>
                <p className="text-[10px] font-semibold text-white/70">{learner.story.time} · namuna</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Yopish"
                data-testid="jamoa-story-close"
                className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15 text-white"
              >
                <X size={15} />
              </button>
            </div>

            <div className="relative z-20 px-5 pb-5 pt-6">
              <span className="inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-semibold text-white/90">
                {learner.badge}
              </span>
              <h3 className="mt-3 text-[22px] font-extrabold leading-[28px] tracking-[-0.02em]">
                {learner.story.headline}
              </h3>
              {learner.story.photo === 'cert' ? (
                <div className="mt-3">
                  <MiniCertificate score={learner.id === 'dilnoza' ? 88 : 92} level={learner.id === 'dilnoza' ? 'TOPIK I' : 'KIIP 4'} />
                </div>
              ) : null}
              {learner.story.photo === 'desk' || learner.story.photo === 'cafe' ? (
                <div className="mt-3">
                  <StudySnapshot photo={learner.story.photo} caption={learner.id === 'oybek' ? 'Hangul · 0% → 20%' : 'TOPIK II · o‘qish mashqi'} />
                </div>
              ) : null}
              <div className="mt-4 rounded-[16px] bg-white/12 px-3.5 py-3.5 ring-1 ring-white/15">
                <p className="text-[17px] font-semibold leading-[27px]" lang="ko">
                  {learner.story.ko}
                </p>
                <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-[18px] text-white/85">
                  <Lightbulb size={13} className="mt-[2px] shrink-0 text-amber-300" />
                  {learner.story.uz}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">{learner.story.chip}</span>
                <span className="text-[10px] font-semibold text-white/65">24 soatlik hikoya</span>
              </div>

              <p className="mt-4 text-[10.5px] leading-[15px] text-white/70">
                Namuna ko‘rinishi — hisob talab qilinmaydi. Haqiqiy hisobda hikoyangizni do‘stlaringiz bilan ulashasiz.
              </p>
              <div className="relative z-40 mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={onNext}
                  data-testid="jamoa-story-next"
                  className="tap flex h-11 flex-1 items-center justify-center gap-1 rounded-full bg-white/15 text-[12.5px] font-semibold text-white"
                >
                  Keyingi namuna <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  data-testid="jamoa-story-start"
                  className="tap h-11 flex-1 rounded-full bg-white text-[12.5px] font-bold text-[#14383A]"
                >
                  Iqra’da boshlash
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}

/* ── 4d · QR certificate preview ─────────────────────────────────────────── */

/** The public sample certificate shown on the Landing and in the QR preview sheet. */
const SAMPLE_CERT: Certificate = {
  id: 'IQRA-8F2K',
  recipientName: 'Aziza Karimova',
  recipientHandle: '.aziza',
  examType: 'KIIP',
  title: 'KIIP 100 ballik mashq sinovi · yozma + og‘zaki',
  score: 87,
  maxScore: 100,
  levelLabel: '61+ — 중급1',
  issuedAt: Date.UTC(2026, 11, 16, 3, 0, 0),
  verifyUrl: 'https://iqra.useclasspilot.com/?cert=IQRA-8F2K',
}

const SAMPLE_CERTS: Certificate[] = [
  SAMPLE_CERT,
  {
    ...SAMPLE_CERT,
    id: 'sample-topik',
    examType: 'TOPIK II',
    title: 'TOPIK II 모의고사 · 듣기 · 쓰기 · 읽기',
    score: 210,
    maxScore: 300,
    levelLabel: '4-daraja',
    verifyUrl: 'https://iqra.useclasspilot.com/?cert=IQRA-4T9M',
  },
]

function FeatureCert() {
  const [checked, setChecked] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [sample, setSample] = useState(0)
  const cert = SAMPLE_CERTS[sample]

  return (
    <div data-testid="feature-cert-preview" className="w-full min-w-0 max-w-full">
      <TiltCard max={5} className="w-full min-w-0 max-w-full" testId="cert-tilt">
        <CertificateCard certificate={cert} />
      </TiltCard>

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setChecked(true)
            setPreviewOpen(true)
          }}
          aria-haspopup="dialog"
          data-testid="feature-cert-check"
          className={cx(
            'tap inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold',
            checked ? 'bg-good text-white' : 'bg-card text-accent ring-1 ring-hairline',
          )}
        >
          {checked ? <CheckCircle2 size={13} /> : <MessageCircle size={13} />}
          {checked ? pick('Tasdiqlangan ✓', 'Verified ✓') : pick('QR ni tekshirish', 'Check the QR')}
        </button>
        <p className="t-caption min-w-0 flex-1 text-ink3">
          {checked
            ? pick('Bazada mavjud — jonli tekshiruv.', 'Found in the database — live check.')
            : pick('Skanerlanganda jonli tekshiruv ochiladi.', 'A live check opens when it is scanned.')}
        </p>
      </div>

      {/* Switch sample certificate · check any certificate ID */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5" data-testid="feature-cert-samples">
        <span className="t-caption text-ink3">{pick('Namuna:', 'Sample:')}</span>
        {[
          { key: 'kiip', label: 'KIIP 87' },
          { key: 'topik', label: 'TOPIK 210' },
        ].map((s, i) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSample(i)}
            aria-pressed={sample === i}
            data-testid={`feature-cert-sample-${s.key}`}
            className={cx(
              'tap rounded-full px-2.5 py-1 text-[10.5px] font-bold',
              sample === i ? 'bg-accent text-white' : 'bg-inset text-ink2',
            )}
          >
            {s.label}
          </button>
        ))}
        <span className="t-caption ml-auto text-[10px] text-ink3">
          {pick('Har qanday ID jonli tekshiriladi', 'Any certificate ID verifies live')}
        </span>
      </div>

      <CertPreviewSheet open={previewOpen} onClose={() => setPreviewOpen(false)} />
    </div>
  )
}

/**
 * What a phone sees when it scans the sample certificate QR — opened straight from the landing,
 * logged out, with no network call or account in the way. It mirrors the public `?cert=`
 * verification page so the promise on the card is visible right there.
 */
function CertPreviewSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 sm:items-center sm:p-6"
          onClick={onClose}
          data-testid="qr-preview-backdrop"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Sertifikat tekshiruvi namunasi"
            data-testid="qr-preview-sheet"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0, 0, 1, 0] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto overscroll-contain rounded-t-[26px] border border-hairline bg-canvas shadow-lift sm:rounded-[26px]"
            style={{ paddingBottom: 'calc(18px + env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-center gap-2.5 px-5 pt-5">
              <KiipLogo size={30} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-extrabold leading-[18px]">Iqra</p>
                <p className="t-caption text-ink3">Koreys tili · KIIP &amp; TOPIK · Sertifikat tekshiruvi</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Yopish"
                data-testid="qr-preview-close"
                className="tap -mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-inset text-ink2"
              >
                <X size={17} />
              </button>
            </div>

            <div className="px-5 pt-4">
              <div className="flex items-center gap-2 rounded-[14px] bg-goodSoft px-3.5 py-3">
                <ShieldCheck size={18} className="shrink-0 text-good" />
                <div className="min-w-0">
                  <p className="t-secondary font-bold text-good">Tasdiqlangan sertifikat ✓</p>
                  <p className="t-caption text-good/90">Bu sertifikat ilova bazasida mavjud.</p>
                </div>
              </div>

              <div className="mt-3">
                <CertificateCard certificate={SAMPLE_CERT} />
              </div>

              <div className="card mt-3 p-3.5">
                <p className="t-micro text-ink3">TEKSHIRUV MA’LUMOTI</p>
                <dl className="mt-2 space-y-1.5">
                  {[
                    ['Sertifikat ID', 'IQRA-8F2K'],
                    ['Oluvchi', 'Aziza Karimova · .aziza'],
                    ['Imtihon', 'KIIP · 100 ballik mashq sinovi'],
                    ['Natija', '87 / 100'],
                    ['Daraja', '61+ — 중급1'],
                    ['Beruvchi', 'Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-3">
                      <dt className="t-caption w-24 shrink-0 text-ink3">{k}</dt>
                      <dd className="t-caption min-w-0 break-words font-medium text-ink" lang="ko">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <p className="t-caption mt-3 text-ink3">
                Namuna ko‘rinishi — hisob talab qilinmaydi. Haqiqiy sertifikat QR skanerlanganda{' '}
                <span className="font-semibold text-ink2">?cert=</span> havolasi orqali shu sahifani ochadi.
              </p>

              <button
                type="button"
                onClick={onClose}
                data-testid="qr-preview-done"
                className="btn-primary tap mt-4 min-h-[48px] w-full text-[15px]"
              >
                Tushunarli
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}


/* ── v12 brand glyphs for Hero social sign-in & floating badges ─────────────── */
function GoogleGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function TelegramGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      <circle cx="24" cy="24" r="24" fill="#229ED9" />
      <path fill="#fff" d="M11.2 23.6l22.3-8.6c1.0-.4 1.9.2 1.6 1.8l-3.8 17.9c-.3 1.3-1.0 1.6-2.1 1l-5.8-4.3-2.8 2.7c-.3.3-.6.6-1.2.6l.4-5.9 10.8-9.8c.5-.4-.1-.6-.7-.2l-13.4 8.4-5.8-1.8c-1.3-.4-1.3-1.3.3-1.8z" />
    </svg>
  )
}

function KakaoGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#FEE500" />
      <path fill="#3C1E1E" d="M24 13c-6.6 0-12 4.2-12 9.4 0 3.3 2.2 6.2 5.5 7.9l-1.4 5.2c-.1.5.4.9.8.6l6.2-4.1c.3 0 .6.1.9.1 6.6 0 12-4.2 12-9.7S30.6 13 24 13z" />
    </svg>
  )
}

/* ── 4e · «What's inside every Iqra certificate» + live Cert ID verifier ──── */

function CertInsideCard() {
  const [certId, setCertId] = useState('')
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<null | { ok: boolean; text: string }>(null)

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    const id = certId.trim().toUpperCase()
    if (!id || checking) return
    setChecking(true)
    setResult(null)
    try {
      const res = await fetch(`${API_BASE}/api/certificates/${encodeURIComponent(id)}`)
      const data = await res.json().catch(() => null)
      if (res.ok && data?.verified && data?.certificate) {
        const c = data.certificate
        setResult({
          ok: true,
          text: pick(
            `Tasdiqlangan ✓ — ${c.recipientName || 'O‘quvchi'} · ${c.title || c.examType} · ${c.score}/${c.maxScore}`,
            `Verified ✓ — ${c.recipientName || 'Learner'} · ${c.title || c.examType} · ${c.score}/${c.maxScore}`,
          ),
        })
      } else {
        setResult({
          ok: false,
          text: pick('Bunday ID topilmadi — namunani sinab ko‘ring: IQRA-8F2K', 'No certificate with that ID — try the sample: IQRA-8F2K'),
        })
      }
    } catch {
      setResult({ ok: false, text: pick('Tekshirib bo‘lmadi — internetni tekshiring.', 'Could not check — check your connection.') })
    } finally {
      setChecking(false)
    }
  }

  const rows = [
    { icon: <ShieldCheck size={14} />, uz: 'Bir zumda QR tekshiruv', en: 'Instant QR check', subUz: 'Skanerlanganda jonli tasdiq', subEn: 'Live verification when scanned' },
    { icon: <BadgeCheck size={14} />, uz: 'Bo‘limlar bo‘yicha natija', en: 'Section breakdown', subUz: 'Tinglash · o‘qish · grammatika · lug‘at', subEn: 'Listening · reading · grammar · vocabulary' },
    { icon: <Share2 size={14} />, uz: 'LinkedIn / Telegram ulashish', en: 'One-tap LinkedIn / Telegram share', subUz: '«Tasdiqlangan» havola bilan', subEn: 'With a verified link' },
  ]

  return (
    <div className="card min-w-0 p-4 sm:p-5" data-testid="cert-inside-card">
      <p className="t-micro text-accent">{pick('SERTIFIKAT ICHIDA NIMA BOR', 'WHAT’S INSIDE EVERY IQRA CERTIFICATE')}</p>
      <ul className="mt-2.5 divide-y divide-hairline">
        {rows.map((r) => (
          <li key={r.en} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
            <span className="mt-[1px] grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-accentSoft text-accent">{r.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold leading-[17px] text-ink">{pick(r.uz, r.en)}</p>
              <p className="t-caption leading-[15px] text-ink3">{pick(r.subUz, r.subEn)}</p>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={verify} className="mt-3 flex gap-1.5" data-testid="cert-verify-form">
        <input
          value={certId}
          onChange={(e) => {
            setCertId(e.target.value.toUpperCase().slice(0, 24))
            setResult(null)
          }}
          placeholder={pick('Sertifikat ID (masalan IQRA-8F2K)', 'Certificate ID (e.g. IQRA-8F2K)')}
          aria-label={pick('Sertifikat ID', 'Certificate ID')}
          data-testid="cert-verify-input"
          className="h-10 min-w-0 flex-1 rounded-full border border-hairline bg-inset px-3.5 text-[12px] font-semibold text-ink placeholder:text-ink3 focus:border-accent"
        />
        <button
          type="submit"
          disabled={checking || !certId.trim()}
          data-testid="cert-verify-btn"
          className="tap h-10 shrink-0 rounded-full bg-accent px-4 text-[12px] font-bold text-white disabled:opacity-50"
        >
          {checking ? pick('Tekshirilmoqda…', 'Checking…') : pick('Tekshirish', 'Verify')}
        </button>
      </form>
      {result && (
        <p
          role="status"
          data-testid="cert-verify-result"
          className={cx('t-caption mt-2 rounded-[10px] px-3 py-2 font-semibold', result.ok ? 'bg-goodSoft text-good' : 'bg-warn/15 text-warn')}
        >
          {result.text}
        </p>
      )}
      <p className="t-caption mt-2 text-ink3">
        {pick('Har qanday IQRA sertifikat ID sini shu yerda jonli tekshirishingiz mumkin.', 'Verify any IQRA certificate ID live right here.')}
      </p>
    </div>
  )
}
