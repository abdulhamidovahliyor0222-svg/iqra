import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  CircleUser,
  KeyRound,
  Loader2,
  Moon,
  RotateCcw,
  Settings2,
  Sun,
  SunMoon,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { cx } from '../components/ui'
import { actions, useApp, type EngineChoice, type Tier } from '../lib/store'
import { useTheme, type ThemeChoice } from '../lib/theme'
import { GOAL_LABEL } from '../data/placement'
import { deleteKey, listKeys, saveKey, signOut, useCloud, type SavedKey } from '../lib/api'
import { player } from '../lib/player'
import { speak } from '../lib/speech'

/**
 * Settings: everything the learner controls, in four sections.
 *
 * Appearance (Day / Night / System), study (language, daily target, audio speed), AI (engine + a
 * personal API key stored encrypted in D1), and the account (retake the placement test, clear
 * progress, sign out).
 */
export function Settings({ onClose, onRetake }: { onClose: () => void; onRetake: () => void }) {
  const s = useApp()
  const cloud = useCloud()
  const { choice: themeChoice, setTheme } = useTheme()

  const [keys, setKeys] = useState<SavedKey[]>([])
  const [provider, setProvider] = useState<'gemini' | 'upstage' | 'openrouter'>('gemini')
  const [keyDraft, setKeyDraft] = useState('')
  const [keyBusy, setKeyBusy] = useState(false)
  const [keyMsg, setKeyMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    if (cloud.status === 'signedIn' || cloud.status === 'synced') void listKeys().then(setKeys)
  }, [cloud.status])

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

  const engines = cloud.engines.length > 0 ? cloud.engines : []
  const givenKeys = keys.map((k) => k.provider)

  return (
    <div className="appscroll px-6 pb-32 pt-3" data-testid="settings">
      <div className="flex items-center gap-3">
        <button onClick={onClose} aria-label="Yopish" className="tap -ml-2 grid h-11 w-11 place-items-center rounded-full text-ink active:bg-inset">
          <ChevronLeft size={22} />
        </button>
        <h1 className="t-title flex-1">Sozlamalar</h1>
        <Settings2 size={18} className="text-ink3" />
      </div>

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
                onClick={() => setTheme(value as ThemeChoice)}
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

      {/* ── display & study ──────────────────────────────────────────────── */}
      <Section title="Til va o‘qish" note="Kunlik maqsad va ovoz tezligi darhol qo‘llanadi.">
        <Label>Til</Label>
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
      </Section>

      <p className="t-caption mt-6 text-center text-ink3">
        KIIP Uzbek Prep v5 · norasmiy oʻquv ilovasi · rasmiy imtihon emas
      </p>
    </div>
  )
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
