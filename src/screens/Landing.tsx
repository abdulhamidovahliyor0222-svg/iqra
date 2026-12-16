import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Download,
  HardDrive,
  Laptop,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  MoreVertical,
  Moon,
  Share,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { KiipLogo } from '../components/KiipLogo'
import { IlhomSection } from '../components/IlhomSection'
import { InstallModal } from '../components/InstallModal'
import { InfoSheet } from '../components/InfoSheet'
import { FOOTER_GROUPS, INFO_DOCS, REVIEW_HOURS, SUPPORT_HOURS, type InfoKey } from '../data/legal'
import { cx } from '../components/ui'
import { useTheme } from '../lib/theme'
import { pendingRef } from '../lib/ref'
import { platformLabel, useInstall, type InstallPlatform } from '../lib/install'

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
  const install = useInstall()
  const [installOpen, setInstallOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState<InfoKey | null>(null)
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

  const currentDevice = deviceKeyFor(install.platform)

  return (
    <div
      className="h-[100dvh] w-full overflow-y-auto scroll-smooth overscroll-contain bg-canvas"
      data-testid="landing"
      id="landing-scroll"
    >
      {/* ── top bar (deep navy, stays with the hero) ─────────────────────── */}
      <header
        className="sticky top-0 z-30 border-b border-white/10 bg-[#071A33]/90 text-white backdrop-blur-xl"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <KiipLogo size={32} tone="dark" />
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold leading-[21px] tracking-[-0.02em]">Iqra</p>
              <p className="hidden truncate text-[11px] leading-[14px] text-white/55 sm:block">
                Koreys tili · KIIP &amp; TOPIK
              </p>
            </div>
          </div>

          <nav className="ml-8 hidden items-center gap-6 text-[13px] font-semibold text-white/65 lg:flex" aria-label="Sahifa bo‘limlari">
            <a href="#features" className="transition hover:text-white">
              Imkoniyatlar
            </a>
            <a href="#install" className="transition hover:text-white">
              O‘rnatish
            </a>
            <a href="#stats" className="transition hover:text-white">
              Platforma
            </a>
            <a href="#ilhom" className="transition hover:text-white">
              Ilhom
            </a>
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
              data-testid="landing-theme-toggle"
              className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white/80"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              onClick={() => setInstallOpen(true)}
              data-testid="landing-install"
              className="tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-[12px] font-semibold text-white sm:px-3.5 sm:text-[13px]"
            >
              <Download size={15} className="text-[#7FB6FF]" />
              Ilovani o‘rnatish
            </button>
            <button
              type="button"
              onClick={() => onStart('signin')}
              data-testid="landing-signin"
              className="tap inline-flex h-10 shrink-0 items-center rounded-full bg-white px-4 text-[13px] font-bold text-[#071A33] shadow-[0_10px_26px_-12px_rgba(0,0,0,.70)]"
            >
              Kirish
            </button>
          </div>
        </div>
      </header>

      {/* ── 1 · bold hero (deep navy → Apple blue → emerald glow) ────────── */}
      <section className="relative overflow-hidden bg-[#06152B] text-white">
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden
          style={{
            background:
              'linear-gradient(135deg, #050F20 0%, #071A33 30%, #0A2F6B 64%, #0B63D6 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#1FB2A6]/35 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-20 -top-16 h-80 w-80 rounded-full bg-[#3E8BFF]/40 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute bottom-[-120px] right-1/4 h-64 w-64 rounded-full bg-[#5FE0CF]/20 blur-3xl"
          aria-hidden
        />

        {ref && (
          <div className="relative mx-auto w-full max-w-6xl px-5 pt-4 sm:px-6">
            <div
              className="flex items-center gap-2.5 rounded-[16px] border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur"
              data-testid="landing-referral"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1FB2A6] text-white">
                <Sparkles size={15} />
              </span>
              <p className="t-secondary min-w-0 flex-1 font-semibold leading-[18px] text-white">
                Do‘stingiz taklifi bilan +25 AI kredit oling
              </p>
              <span className="num shrink-0 rounded-full bg-white/15 px-2.5 py-[5px] text-[12px] font-semibold text-[#5FE0CF]">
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-[6px] text-[11.5px] font-semibold text-white/90 backdrop-blur">
              <Sparkles size={12} className="text-[#5FE0CF]" />
              Iqra v9 · Koreys tili, KIIP va TOPIK
            </span>
            <h1 className="balance mt-4 text-[34px] font-extrabold leading-[40px] tracking-[-0.035em] text-white sm:text-[46px] sm:leading-[52px] md:text-[52px] md:leading-[57px]">
              Koreys tili, KIIP va TOPIK —{' '}
              <span className="bg-gradient-to-r from-[#7FB6FF] via-[#9CD8FF] to-[#5FE0CF] bg-clip-text text-transparent">
                bitta rasmiy platformada
              </span>
            </h1>
            <p className="t-body pretty mx-auto mt-4 max-w-[520px] text-white/75 md:mx-0 md:text-[17px] md:leading-[26px]">
              O‘zbek tilida tushuntirilgan 100-ballik KIIP va TOPIK sinovlari, AI Ustoz, 1 GB shaxsiy
              xotira, Jamoa va QR-kodli rasmiy Iqra sertifikati — hammasi bitta ilovada.
            </p>

            <div className="mt-6 flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:justify-center md:justify-start">
              <button
                type="button"
                onClick={() => onStart('signup')}
                data-testid="landing-start"
                className="tap inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full bg-white px-7 text-[16px] font-bold text-[#071A33] shadow-[0_20px_44px_-18px_rgba(0,0,0,.8)]"
              >
                Bepul boshlash <ArrowRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                data-testid="landing-download"
                className="tap inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-[12.5px] font-semibold leading-[17px] text-white backdrop-blur sm:max-w-[330px] sm:text-[13px]"
              >
                <Download size={17} className="shrink-0 text-[#5FE0CF]" />
                <span>Ilovani o‘rnatish (iPhone · Android · Mac · Windows)</span>
              </button>
            </div>

            <p className="t-caption mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-white/60 md:justify-start">
              <span className="inline-flex items-center gap-1">
                <Check size={12} className="text-[#5FE0CF]" /> Bepul boshlash
              </span>
              <span className="inline-flex items-center gap-1">
                <Check size={12} className="text-[#5FE0CF]" /> O‘zbek tilida
              </span>
              <span className="inline-flex items-center gap-1">
                <Check size={12} className="text-[#5FE0CF]" /> App Store komissiyasi yo‘q
              </span>
            </p>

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
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-white/15 text-[#7FB6FF] sm:h-8 sm:w-8 sm:rounded-[10px]">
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

      {/* ── 2 · bold stat counters (deep navy band) ──────────────────────── */}
      <section
        id="stats"
        className="relative overflow-hidden bg-[#071A33] text-white"
        data-testid="landing-stats"
        aria-label="Iqra platforma ko‘rsatkichlari"
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#007AFF] via-[#3E8BFF] to-[#1FB2A6]" aria-hidden />
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          aria-hidden
          style={{
            background:
              'radial-gradient(560px 240px at 10% 0%, rgba(0,122,255,0.38), transparent 70%), radial-gradient(480px 240px at 94% 100%, rgba(31,178,166,0.30), transparent 70%)',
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

      {/* ── ticker (Sweatcoin-style proof strip) ─────────────────────────── */}
      <Ticker />

      {/* ── 3 · install on any device ────────────────────────────────────── */}
      <section id="install" className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 pt-10 sm:px-6 md:pt-14" data-testid="landing-platform-strip">
        <Reveal>
          <div className="hero overflow-hidden p-4 sm:p-6 md:p-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
              <div className="min-w-0">
                <p className="t-micro text-accent">ISTALGAN QURILMA · BEPUL O‘RNATISH</p>
                <h2 id="install-title" className="mt-1 text-[26px] font-extrabold leading-[32px] tracking-[-0.03em] sm:text-[32px] sm:leading-[38px]">
                  Iqra ni istalgan qurilmaga o‘rnating
                </h2>
                <p className="t-secondary pretty mt-2 max-w-[620px] text-ink2">
                  Telefon, planshet yoki kompyuter — bir marta qo‘shsangiz, Iqra bosh ekrandan xuddi ilova
                  kabi ochiladi. To‘g‘ridan-to‘g‘ri{' '}
                  <span className="font-semibold text-ink">iqra.useclasspilot.com</span> dan o‘rnatiladi;
                  App Store yoki Play Store to‘lovi yo‘q.
                </p>
                {install.platform !== 'other' && (
                  <p className="t-caption mt-2 inline-flex items-center gap-1.5 text-ink2" data-testid="landing-detected">
                    <span className="h-2 w-2 rounded-full bg-good" />
                    Sizning qurilmangiz: <span className="font-semibold text-ink">{platformLabel(install.platform)}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                data-testid="landing-platform-install"
                className="btn-primary tap min-h-[52px] w-full px-6 text-[15.5px] md:w-auto md:shrink-0"
              >
                <Download size={18} /> Ilovani o‘rnatish
              </button>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {DEVICES.map((d, idx) => {
                const current = currentDevice === d.key
                const Icon = d.icon
                return (
                  <Reveal key={d.key} delay={idx * 0.05} className="h-full">
                    <div
                      data-testid={`device-${d.key}`}
                      className={cx(
                        'flex h-full flex-col rounded-[18px] border bg-card p-3.5 transition',
                        current ? 'border-accent shadow-hero ring-2 ring-accent/15' : 'border-hairline',
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accentSoft text-accent">
                          <Icon size={17} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-bold leading-[17px] text-ink">{d.name}</p>
                          <p className="t-caption text-ink3">{d.tag}</p>
                        </div>
                        {current && <span className="chip-blue px-2 py-0.5 text-[9.5px]">Siz</span>}
                      </div>

                      <div className="mt-3 rounded-[12px] bg-inset px-2.5 py-2.5">{d.visual}</div>

                      <ol className="mt-3 space-y-1.5">
                        {d.steps.map((step, i) => (
                          <li key={step} className="flex items-start gap-2">
                            <span className="mt-[1px] grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-accent text-[10px] font-bold text-white">
                              {i + 1}
                            </span>
                            <span className="t-caption leading-[15px] text-ink2">{step}</span>
                          </li>
                        ))}
                      </ol>

                      {d.footer && (
                        <p className="mt-auto flex items-center gap-1 pt-2.5 text-[10.5px] font-semibold text-good">
                          <Check size={11} strokeWidth={3} /> {d.footer}
                        </p>
                      )}
                    </div>
                  </Reveal>
                )
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {[
                'App Store komissiyasi yo‘q',
                'Play Store to‘lovi yo‘q',
                '1 bosishda o‘rnatish (qo‘llab-quvvatlansa)',
                'Oflayn ochiladi',
              ].map((line) => (
                <span key={line} className="t-caption inline-flex items-center gap-1 text-ink2">
                  <Check size={12} className="text-good" /> {line}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── 4 · feature highlights ───────────────────────────────────────── */}
      <section id="features" className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 pt-12 sm:px-6 md:pt-16" data-testid="landing-features">
        <Reveal className="text-center">
          <p className="t-micro text-accent">NIMA UCHUN IQRA</p>
          <h2 id="features-title" className="mt-1 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">
            Hammasi bitta Iqra platformasida
          </h2>
          <p className="t-secondary mx-auto mt-2 max-w-[560px] text-ink2">
            O‘yin kabi o‘rganing · AI Ustoz · Jamoa va Hikoyalar · 100% shaxsiy ma’lumotlar himoyasi.
          </p>
        </Reveal>

        <div className="mt-6 grid gap-3.5 md:grid-cols-2 md:gap-4">
          <Reveal delay={0.04} className="h-full">
            <FeatureShell
              testId="feature-exam"
              badge="O‘yin kabi o‘rganing"
              icon={<BookOpen size={18} />}
              title="KIIP, TOPIK I/II va Kundalik koreys tili"
              desc="100-ballik imtihon simulyatori + og‘zaki suhbat. Kunlik seriya, XP va vazifalar bilan o‘yin kabi."
            >
              <FeatureExam />
            </FeatureShell>
          </Reveal>
          <Reveal delay={0.1} className="h-full">
            <FeatureShell
              testId="feature-ai"
              badge="AI Ustoz"
              icon={<Brain size={18} />}
              title="AI Ustoz + 1 GB Shaxsiy Xotira"
              desc="PDF/rasm tahlili, suhbatlar tarixi, audio. Shaxsiy API kalitingiz bilan cheksiz."
            >
              <FeatureAI />
            </FeatureShell>
          </Reveal>
          <Reveal delay={0.16} className="h-full">
            <FeatureShell
              testId="feature-jamoa"
              badge="Jamoa va Hikoyalar"
              icon={<Users size={18} />}
              title="Jamoa va Do‘stlar"
              desc="24 soatlik hikoyalar, .handle profil, natija ulashish."
            >
              <FeatureJamoa />
            </FeatureShell>
          </Reveal>
          <Reveal delay={0.22} className="h-full">
            <FeatureShell
              testId="feature-cert"
              badge="100% Shaxsiy ma’lumotlar himoyasi"
              icon={<BadgeCheck size={18} />}
              title="QR-kodli Rasmiy Iqra Sertifikati"
              desc="Skanerlanganda jonli tekshiruv — natija istalgan qurilmada tasdiqlanadi."
            >
              <FeatureCert />
            </FeatureShell>
          </Reveal>
        </div>
      </section>

      {/* ── 4b · «Samarqanddan Koreyaga · Ilhom» (midnight-navy editorial pause) ── */}
      <IlhomSection onStart={() => onStart('signup')} />

      {/* ── 5 · privacy / trust callout (Sweatcoin-style big number cards) ── */}
      <section className="mx-auto w-full max-w-6xl px-5 pt-12 sm:px-6 md:pt-16" data-testid="landing-privacy">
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

        <div className="mt-6 grid gap-4 md:grid-cols-2">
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

      {/* ── official Iqra footer (deep navy, Sweatcoin-style link map) ───── */}
      <footer className="mt-12 bg-[#071A33] text-white" data-testid="landing-footer">
        <div className="h-1 w-full bg-gradient-to-r from-[#1FB2A6] via-[#3E8BFF] to-[#007AFF]" aria-hidden />
        <div className="mx-auto max-w-6xl px-5 py-9 sm:px-6 sm:py-11">
          <div className="grid gap-8 md:grid-cols-[1.15fr_2fr]">
            <div className="max-w-[380px]">
              <div className="flex items-center gap-2.5">
                <KiipLogo size={34} tone="dark" />
                <div>
                  <p className="text-[19px] font-extrabold leading-[22px] tracking-[-0.02em]">Iqra</p>
                  <p className="text-[11px] text-white/60">Koreys tili · KIIP &amp; TOPIK</p>
                </div>
              </div>
              <p className="mt-3 text-[12.5px] leading-[18px] text-white/70">
                Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi. O‘zbek tilida, telefonda va
                kompyuterda.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80">
                  <MapPin size={11} className="text-[#7FB6FF]" /> Janubiy Koreya · Busan
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80">
                  <ShieldCheck size={11} className="text-[#5BE3B0]" /> HTTPS · TLS
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-4">
              {FOOTER_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7FB6FF]">{group.title}</p>
                  <div className="mt-2.5 flex flex-col items-start gap-2 text-[12.5px] text-white/80">
                    {group.keys.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => openInfo(key)}
                        data-testid={`footer-${key}`}
                        className="tap text-left transition hover:text-white"
                      >
                        {INFO_DOCS[key].nav}
                      </button>
                    ))}
                    {group.title === 'Iqra' && (
                      <a href="#features" className="transition hover:text-white">
                        Imkoniyatlar
                      </a>
                    )}
                    {group.title === 'Yordam' && (
                      <a href="#install" className="transition hover:text-white">
                        O‘rnatish
                      </a>
                    )}
                  </div>
                </div>
              ))}

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7FB6FF]">Platforma</p>
                <div className="mt-2.5 flex flex-col items-start gap-2 text-[12.5px] text-white/80">
                  <button type="button" onClick={() => onStart('signup')} className="tap text-left transition hover:text-white">
                    Bepul boshlash
                  </button>
                  <button type="button" onClick={() => onStart('signin')} className="tap text-left transition hover:text-white">
                    Kirish
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstallOpen(true)}
                    data-testid="footer-install"
                    className="tap text-left transition hover:text-white"
                  >
                    Ilovani o‘rnatish
                  </button>
                  <a
                    href="https://www.socinet.go.kr"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 transition hover:text-white"
                  >
                    socinet.go.kr <ArrowUpRight size={11} className="text-white/40" />
                  </a>
                  <a
                    href="https://www.topik.go.kr"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 transition hover:text-white"
                  >
                    topik.go.kr <ArrowUpRight size={11} className="text-white/40" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* the one line of support contact the footer promises */}
          <div className="mt-8 rounded-[16px] border border-white/10 bg-white/[0.04] px-4 py-3.5 sm:flex sm:items-center sm:gap-3">
            <div className="flex items-center gap-2.5 sm:min-w-0 sm:flex-1">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[#7FB6FF]">
                <Mail size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold">Savolingiz yoki taklifingiz bormi?</p>
                <p className="text-[11.5px] leading-[16px] text-white/60">
                  O‘zbek yoki koreys tilida yozing — {SUPPORT_HOURS}. Javob {REVIEW_HOURS} soat ichida.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openInfo('contact')}
              data-testid="footer-contact-cta"
              className="tap mt-3 inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#071A33] sm:mt-0 sm:w-auto"
            >
              Aloqa <ArrowRight size={13} />
            </button>
          </div>

          <div className="mt-6 flex flex-col gap-1.5 border-t border-white/10 pt-4 text-[11px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <span>© 2026 Iqra · South Korea — Koreys tili, KIIP va TOPIK taʼlim platformasi</span>
            <span className="inline-flex items-center gap-1.5">
              O‘zbek tilida o‘rganuvchilar uchun
              <span className="text-white/25">·</span>
              <button type="button" onClick={() => openInfo('privacy')} className="tap underline decoration-white/25 underline-offset-2 transition hover:text-white/80">
                Maxfiylik
              </button>
              <span className="text-white/25">·</span>
              <button type="button" onClick={() => openInfo('terms')} className="tap underline decoration-white/25 underline-offset-2 transition hover:text-white/80">
                Shartlar
              </button>
            </span>
          </div>
        </div>
      </footer>

      <InfoSheet
        open={infoOpen !== null}
        doc={infoOpen}
        onClose={() => setInfoOpen(null)}
        onNavigate={(key) => setInfoOpen(key)}
        onStart={onStart}
      />

      <InstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  )
}

function deviceKeyFor(platform: InstallPlatform): 'iphone' | 'ipad' | 'android' | 'mac' | 'windows' | null {
  if (platform === 'ios') return 'iphone'
  if (platform === 'ipad') return 'ipad'
  if (platform === 'android') return 'android'
  if (platform === 'mac-safari') return 'mac'
  if (platform === 'windows' || platform === 'desktop-chromium') return 'windows'
  return null
}

/* ── motion helpers ──────────────────────────────────────────────────────── */

/** A soft fade-up that plays once when the element scrolls into view. */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}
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
    <div className="flex flex-col gap-1 px-5 py-5 sm:px-6 md:py-7" data-testid="stat-card" aria-label={`${ariaValue} — ${label}`}>
      <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-white/10 text-[#7FB6FF]">{icon}</span>
      <p className="num mt-1.5 text-[24px] font-extrabold leading-[28px] tracking-[-0.03em] text-white sm:text-[30px] sm:leading-[34px] lg:text-[32px] lg:leading-[36px]">
        {value}
      </p>
      <p className="text-[12px] font-bold text-[#5FE0CF]">{label}</p>
      <p className="text-[11px] leading-[15px] text-white/60">{sub}</p>
    </div>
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
                <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-accent to-[#1FB2A6]" />
                {t}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── 1 · interactive hero preview: tap the tasks, watch the ring fill ────── */

const HERO_TASKS = [
  { title: '8 so‘z takrorlash', meta: 'SRS kartalar' },
  { title: 'Grammatika · -는데 / -지만', meta: '12 savol' },
  { title: 'KIIP sinov · 100 ball', meta: 'Yozma + og‘zaki' },
]

function HeroPreview() {
  const [done, setDone] = useState<boolean[]>([true, true, false])
  const count = done.filter(Boolean).length
  const pct = Math.round((count / HERO_TASKS.length) * 100)
  const C = 2 * Math.PI * 26
  const xp = 40 + count * 20

  const toggle = (idx: number) => setDone((prev) => prev.map((v, i) => (i === idx ? !v : v)))

  return (
    <div className="relative mx-auto w-full max-w-[340px] md:max-w-[380px]">
      <div
        className="absolute -inset-5 -z-10 rounded-[44px] bg-gradient-to-br from-[#3E8BFF]/45 via-[#1FB2A6]/20 to-transparent blur-2xl"
        aria-hidden
      />
      <div
        className="rounded-[28px] border border-white/20 bg-card p-4 text-ink shadow-[0_36px_90px_-30px_rgba(0,0,0,.85)] ring-1 ring-black/5 sm:p-5"
        data-testid="hero-preview"
      >
        <div className="flex items-center gap-2">
          <KiipLogo size={26} />
          <span className="text-[14px] font-extrabold tracking-[-0.01em]">Iqra</span>
          <span className="chip-grey ml-auto px-2 py-0.5 text-[10px]">Bugun · 16-dek</span>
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
                stroke="rgb(var(--c-accent))"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(C * pct) / 100} ${C}`}
                className="transition-[stroke-dasharray] duration-300"
              />
            </svg>
            <span
              className="num absolute inset-0 grid place-items-center text-[15px] font-extrabold transition"
              data-testid="hero-preview-pct"
            >
              {pct}%
            </span>
          </div>
          <div className="min-w-0">
            <p className="t-headline leading-[22px]">Bugungi maqsad</p>
            <p className="t-caption mt-0.5 text-ink2">
              <span className="num">{count}</span> / {HERO_TASKS.length} vazifa bajarildi
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              <span className="chip-blue num px-2 py-0.5 text-[10px]">+{xp} XP</span>
              <span className="chip-warn px-2 py-0.5 text-[10px]">7 kun ketma-ket</span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 space-y-1.5">
          {HERO_TASKS.map((task, idx) => {
            const on = done[idx]
            return (
              <button
                key={task.title}
                type="button"
                onClick={() => toggle(idx)}
                aria-pressed={on}
                data-testid={`hero-task-${idx}`}
                className={cx(
                  'tap flex w-full items-center gap-2.5 rounded-[13px] bg-card px-2.5 py-2 text-left ring-1 transition-colors',
                  on ? 'ring-good/30' : 'ring-hairline',
                )}
              >
                <span
                  className={cx(
                    'grid h-5 w-5 shrink-0 place-items-center rounded-full transition',
                    on ? 'bg-good text-white' : 'border border-hairline text-ink3',
                  )}
                >
                  {on ? <Check size={11} strokeWidth={3.5} /> : <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                </span>
                <span
                  className={cx(
                    't-caption min-w-0 flex-1 truncate font-semibold',
                    on ? 'text-ink2 line-through decoration-ink3/50' : 'text-ink',
                  )}
                >
                  {task.title}
                </span>
                <span className={cx('t-caption shrink-0 font-semibold', on ? 'text-good' : 'text-accent')}>
                  {on ? 'Bajarildi' : task.meta}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-2.5 flex items-start gap-2 rounded-[16px] bg-accentSoft px-3 py-2.5">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-white">
            <Sparkles size={12} />
          </span>
          <p className="t-caption text-ink2" data-testid="hero-preview-ai">
            <span className="font-bold text-accent">AI Ustoz:</span>{' '}
            {count === HERO_TASKS.length
              ? 'Ajoyib! Bugungi maqsad bajarildi — ertaga yangi reja tayyor bo‘ladi.'
              : `Yana ${HERO_TASKS.length - count} ta vazifa qoldi — keyingi qadamni bosib boshlang.`}
          </p>
        </div>

        <p className="t-caption mt-2.5 text-center text-[10px] text-ink3">
          Interaktiv namuna — vazifalarni bosib ko‘ring
        </p>
      </div>
    </div>
  )
}

/* ── 3 · multi-device install showcase cards ─────────────────────────────── */

type DeviceCard = {
  key: 'iphone' | 'ipad' | 'android' | 'mac' | 'windows'
  name: string
  tag: string
  icon: typeof Smartphone
  steps: [string, string]
  visual: ReactNode
  footer?: string
}

const SAFARI_BAR = (
  <div className="flex items-center justify-around rounded-[9px] bg-card px-2 py-1.5 text-ink3 ring-1 ring-hairline">
    <span className="text-[12px] font-semibold">aA</span>
    <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-white ring-2 ring-accent/20">
      <Share size={12} />
    </span>
    <span className="text-[11px]">▢</span>
    <span className="text-[11px]">▢</span>
  </div>
)

const DEVICES: DeviceCard[] = [
  {
    key: 'iphone',
    name: 'iPhone',
    tag: 'Safari · 2 qadam',
    icon: Smartphone,
    steps: ['Ulashish (Share) tugmasini bosing', '“Bosh ekranga qo‘shish” (Add to Home Screen) ni tanlang'],
    visual: SAFARI_BAR,
    footer: 'Bosh ekrandan ilova kabi ochiladi',
  },
  {
    key: 'ipad',
    name: 'iPad',
    tag: 'Safari · 2 qadam',
    icon: Tablet,
    steps: ['Yuqoridagi Ulashish (Share) tugmasini bosing', '“Bosh ekranga qo‘shish” (Add to Home Screen) ni tanlang'],
    visual: SAFARI_BAR,
    footer: 'Katta ekranda to‘liq rejim',
  },
  {
    key: 'android',
    name: 'Android',
    tag: 'Chrome · 1 bosishda',
    icon: Smartphone,
    steps: ['Chrome menyusidan “Ilovani o‘rnatish” ni tanlang', '“O‘rnatish”ni tasdiqlang'],
    visual: (
      <div className="flex items-center gap-2 rounded-[9px] bg-card px-2 py-1.5 text-accent ring-1 ring-hairline">
        <MoreVertical size={13} />
        <span className="text-[11px] font-semibold">Ilovani o‘rnatish</span>
        <Download size={12} className="ml-auto" />
      </div>
    ),
    footer: '1 bosishda o‘rnatish (qo‘llab-quvvatlansa)',
  },
  {
    key: 'mac',
    name: 'Mac',
    tag: 'Safari · Dock',
    icon: Laptop,
    steps: ['Safari menyusidan File → Add to Dock… ni tanlang', '“Add” tugmasini bosing'],
    visual: (
      <div className="flex items-center gap-2 rounded-[9px] bg-card px-2 py-1.5 text-accent ring-1 ring-hairline">
        <span className="text-[11px] font-semibold">File → Add to Dock…</span>
        <Check size={12} className="ml-auto" />
      </div>
    ),
    footer: 'Dock’da doim qo‘lingizda',
  },
  {
    key: 'windows',
    name: 'Windows',
    tag: 'Edge / Chrome · 1 bosishda',
    icon: Monitor,
    steps: ['Manzil satridagi o‘rnatish belgisini bosing', '“Install Iqra”ni tasdiqlang'],
    visual: (
      <div className="flex items-center gap-2 rounded-[9px] bg-card px-2 py-1.5 ring-1 ring-hairline">
        <span className="min-w-0 flex-1 truncate text-[10.5px] text-ink2">iqra.useclasspilot.com</span>
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-white">
          <Monitor size={11} />
        </span>
      </div>
    ),
    footer: 'Alohida oynada ochiladi',
  },
]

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
    <div className="relative flex h-full flex-col overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-br from-[#071A33] via-[#0A2A5E] to-[#0B4FA8] p-5 text-white shadow-lift sm:p-6">
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#1FB2A6]/30 blur-2xl"
        aria-hidden
      />
      <div className="relative flex items-start justify-between gap-3">
        <p className="num text-[46px] font-extrabold leading-[48px] tracking-[-0.04em] text-white sm:text-[54px] sm:leading-[56px]">
          {value}
        </p>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-[#7FB6FF]">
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
    </div>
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
      data-testid={testId}
      className="card flex h-full flex-col p-4 transition-shadow duration-200 hover:shadow-hero sm:p-5"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-accentSoft text-accent">
          {icon}
        </span>
        <span className="chip-blue text-[10.5px]">{badge}</span>
      </div>
      <h3 className="t-headline mt-3 text-[18px] leading-[23px]">{title}</h3>
      <p className="t-secondary pretty mt-1 text-ink2">{desc}</p>
      <div className="mt-3.5 flex-1 rounded-[18px] bg-inset p-3">{children}</div>
    </article>
  )
}

/* ── 4a · exam simulator preview ─────────────────────────────────────────── */

const EXAM_TRACKS = [
  { key: 'KIIP', score: 87, max: 100, note: '사전평가 · 100 ball', level: '61+ — 중급1' },
  { key: 'TOPIK I', score: 168, max: 200, note: '듣기 · 읽기', level: '3-daraja' },
  { key: 'TOPIK II', score: 214, max: 300, note: '듣기 · 쓰기 · 읽기', level: '4-daraja' },
] as const

function FeatureExam() {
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

function FeatureAI() {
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
            <Sparkles size={12} />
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

const STORIES = [
  { initial: 'D', name: 'Dilnoza', text: 'Bugun 40 ta yangi so‘z o‘rgandim 🔥', bg: 'linear-gradient(150deg,#0B63D6,#3E8BFF)' },
  { initial: 'J', name: 'Javohir', text: 'TOPIK II sinovidan 214 ball!', bg: 'linear-gradient(150deg,#1FB2A6,#007AFF)' },
  { initial: 'S', name: 'Sevinch', text: 'Grammatika: -는데 / -지만 farqini yodladim', bg: 'linear-gradient(150deg,#7B5CFF,#3E8BFF)' },
] as const

function FeatureJamoa() {
  const [i, setI] = useState(0)
  const story = STORIES[i]

  return (
    <div data-testid="feature-jamoa-preview">
      <div className="flex items-center gap-3">
        {STORIES.map((s, idx) => (
          <button
            key={s.name}
            type="button"
            onClick={() => setI(idx)}
            aria-label={`${s.name} hikoyasi`}
            aria-pressed={idx === i}
            className="tap flex flex-col items-center gap-1"
          >
            <span
              className={cx(
                'grid rounded-full p-[2px] transition',
                idx === i ? 'bg-gradient-to-tr from-accent to-[#1FB2A6]' : 'bg-hairline',
              )}
            >
              <span
                className="grid h-10 w-10 place-items-center rounded-full text-[13px] font-extrabold text-white ring-2 ring-inset"
                style={{ background: s.bg }}
              >
                {s.initial}
              </span>
            </span>
            <span className={cx('text-[10px] font-semibold', idx === i ? 'text-accent' : 'text-ink3')}>{s.name}</span>
          </button>
        ))}
        <span className="ml-auto flex items-center gap-1 self-start rounded-full bg-card px-2 py-1 text-[10px] font-semibold text-ink2 ring-1 ring-hairline">
          <Sparkles size={10} className="text-accent" /> 24 soat
        </span>
      </div>

      <div
        className="mt-3 flex items-center gap-2.5 rounded-[16px] px-3 py-3 text-white"
        style={{ background: story.bg }}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/20 text-[12px] font-extrabold">
          {story.initial}
        </span>
        <p className="t-caption min-w-0 flex-1 font-semibold leading-[17px]">{story.text}</p>
        <Share2 size={14} className="shrink-0 text-white/80" />
      </div>

      <div className="mt-2.5 flex items-center gap-1.5">
        <span className="chip-blue px-2 py-0.5 text-[10px]">.aziza</span>
        <span className="t-caption text-ink3">· .handle profil · natija ulashish</span>
      </div>
    </div>
  )
}

/* ── 4d · QR certificate preview ─────────────────────────────────────────── */

function FeatureCert() {
  const [checked, setChecked] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)

  const certificate = (
    <div className="flex items-center gap-3 rounded-[16px] border border-[#D9C48A] bg-white p-3 text-[#1A1A1A] shadow-sm">
      <div className="min-w-0 flex-1">
        <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#8A6D2B]">
          IQRA RASMIY SERTIFIKATI
        </p>
        <p className="mt-1 truncate text-[15px] font-extrabold leading-[19px]">Aziza Karimova</p>
        <p className="text-[10px] font-semibold text-[#6B6B6B]">KIIP · 87 / 100 · 61+ — 중급1</p>
        <p className="mt-1 text-[8px] text-[#8A6D2B]">Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi</p>
      </div>
      <div className="shrink-0 rounded-[8px] border border-[#E5D9BB] bg-white p-1">
        <QRCodeSVG
          value="https://iqra.useclasspilot.com/?cert=IQRA-8F2K"
          size={48}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#1A1A1A"
        />
      </div>
    </div>
  )

  return (
    <div data-testid="feature-cert-preview">
      {certificate}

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
          {checked ? 'Tasdiqlangan ✓' : 'QR ni tekshirish'}
        </button>
        <p className="t-caption min-w-0 flex-1 text-ink3">
          {checked ? 'Bazada mavjud — jonli tekshiruv.' : 'Skanerlanganda jonli tekshiruv ochiladi.'}
        </p>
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
            className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto overscroll-contain rounded-t-[26px] border border-hairline bg-canvas shadow-lift sm:rounded-[26px]"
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

              <div className="mt-3 rounded-[18px] bg-inset p-3">
                <div className="flex items-center gap-3 rounded-[16px] border border-[#D9C48A] bg-white p-3 text-[#1A1A1A] shadow-sm">
                  <div className="min-w-0 flex-1">
                    <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#8A6D2B]">IQRA RASMIY SERTIFIKATI</p>
                    <p className="mt-1 truncate text-[16px] font-extrabold leading-[20px]">Aziza Karimova</p>
                    <p className="text-[10px] font-semibold text-[#6B6B6B]">KIIP · 87 / 100 · 61+ — 중급1</p>
                    <p className="mt-1 text-[8px] text-[#8A6D2B]">Iqra — Koreys tili, KIIP va TOPIK taʼlim platformasi</p>
                  </div>
                  <div className="shrink-0 rounded-[8px] border border-[#E5D9BB] bg-white p-1">
                    <QRCodeSVG
                      value="https://iqra.useclasspilot.com/?cert=IQRA-8F2K"
                      size={52}
                      level="M"
                      bgColor="#FFFFFF"
                      fgColor="#1A1A1A"
                    />
                  </div>
                </div>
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
