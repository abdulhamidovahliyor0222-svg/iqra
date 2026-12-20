#!/usr/bin/env node
/**
 * v20 checks — Ibrat-inspired polish for Natija (Results), Bugun and Sozlamalar (Settings).
 *
 *   node tests/v20-check.mjs
 *
 * Pure activity helpers (src/lib/activity.ts) are bundled and run for real; the UI contracts are
 * checked on the source files (testids, UZ/EN copy, zero personal data, bumped SW cache).
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const read = (p) => readFileSync(resolve(root, p), 'utf8')

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function bundle(entry, name = 'v20-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"VITE_API_URL":""}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v20-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

/* ── 1 · activity helpers ─────────────────────────────────────────────────── */
console.log('\n1. Activity helpers — weekly XP, streak record, study time, chart axis')
{
  const act = await bundle(`export * from './src/lib/activity.ts'`)

  const week = act.weekDays(new Date('2026-12-20T10:00:00+09:00'))
  ok('weekDays: Mon 14 → Sun 20 Dec 2026, indexes 0..6',
    week.length === 7 && week[0].key === '2026-12-14' && week[6].key === '2026-12-20' && week.every((d, i) => d.index === i),
    week.map((d) => d.key).join(','))

  const state = {
    days: {
      '2026-12-14': { done: ['takrorlash', 'yangi'], target: 80 },
      '2026-12-15': { done: ['takrorlash'], target: 80 },
      '2026-12-17': { done: ['takrorlash', 'yangi', 'grammatika'], target: 80 },
      '2026-12-18': { done: ['takrorlash', 'yangi', 'grammatika', 'yozma'], target: 80 },
      '2026-12-19': { done: ['takrorlash', 'yangi'], target: 80 },
      '2026-12-05': { done: ['takrorlash'], target: 80 },
      '2026-12-06': { done: ['takrorlash'], target: 80 },
      '2026-12-07': { done: ['takrorlash'], target: 80 },
      '2026-12-08': { done: ['takrorlash'], target: 80 },
      '2026-12-09': { done: ['takrorlash'], target: 80 },
    },
    xpDays: { '2026-12-14': 50, '2026-12-15': 25, '2026-12-17': 40, '2026-12-18': 55, '2026-12-19': 60, '2026-12-20': 0 },
    freezeDays: [],
    speaks: [{ seconds: 65 }, { seconds: 50 }],
  }
  ok('activeOn: checklist step or XP counts, zero does not', act.activeOn(state, '2026-12-14') && !act.activeOn(state, '2026-12-16') && !act.activeOn(state, '2026-12-20'))
  ok('weekXp: seven real values Mon–Sun (50,25,0,40,55,60,0)',
    JSON.stringify(act.weekXp(state, new Date('2026-12-20T10:00:00+09:00'))) === '[50,25,0,40,55,60,0]',
    JSON.stringify(act.weekXp(state, new Date('2026-12-20T10:00:00+09:00'))))
  ok('bestStreak: longest ever run is 5 (not the current 3)', act.bestStreak(state) === 5, String(act.bestStreak(state)))
  ok('bestStreak: empty state is 0', act.bestStreak({ days: {}, xpDays: {}, freezeDays: [] }) === 0)
  // studyMinutes: 20+10+35+45+20 (this week) + 50 (earlier run) = 180 planned minutes + 115 s ≈ 2 → 182
  ok('studyMinutes: completed step minutes + recorded speaking seconds (182)',
    act.studyMinutes(state) === 182, String(act.studyMinutes(state)))
  ok('studyTimeParts: <60 min stays minutes; 292 min → 4.9 hours; 600 min → 10 hours',
    act.studyTimeParts(45).value === '45' && act.studyTimeParts(45).unit === 'min'
    && act.studyTimeParts(292).value === '4.9' && act.studyTimeParts(292).unit === 'hour'
    && act.studyTimeParts(600).value === '10' && act.studyTimeParts(600).unit === 'hour')
  ok('niceCeil: 0 → 0, 7 → 10, 35 → 50, 120 → 200 or 150',
    act.niceCeil(0) === 0 && act.niceCeil(7) === 10 && act.niceCeil(35) === 50 && act.niceCeil(120) >= 120)
  const blank = act.axisTicks(0)
  const sixty = act.axisTicks(60)
  ok('axisTicks: blank week = five zeros; max 60 → 80/60/40/20/0',
    JSON.stringify(blank.ticks) === '[0,0,0,0,0]' && blank.top === 0
    && sixty.top === 80 && JSON.stringify(sixty.ticks) === '[80,60,40,20,0]',
    JSON.stringify(sixty))
  ok('axisTicks: every tick divides the top evenly (no fractional labels)',
    [7, 12, 33, 47, 120, 300].every((v) => {
      const a = act.axisTicks(v)
      return a.top >= v && a.ticks.every((t) => Number.isInteger(t)) && a.ticks[0] === a.top && a.ticks[4] === 0
    }))
}

/* ── 2 · Natija (Results) redesign ────────────────────────────────────────── */
console.log('\n2. Natija — learner header, sub-tabs, 2×2 stat grid, weekly XP chart, certs')
{
  const nat = read('src/screens/Natija.tsx')
  const weekly = read('src/components/Weekly.tsx')
  ok('learner summary header: avatar initials, name, @handle, XP, streak',
    nat.includes('data-testid="natija-profile"') && nat.includes('data-testid="profile-name"')
    && nat.includes('data-testid="profile-handle"') && nat.includes('data-testid="profile-xp"')
    && nat.includes('data-testid="profile-streak"') && nat.includes('{initials}') && nat.includes('handleText'))
  ok('sub-tabs: Ma’lumot | Nishonlar | Sertifikatlar (Overview | Badges | Certificates)',
    nat.includes('data-testid="natija-tabs"') && nat.includes('natija-tab-${t.key}')
    && nat.includes("uz: 'Ma’lumot', en: 'Overview'") && nat.includes("uz: 'Nishonlar', en: 'Badges'")
    && nat.includes("uz: 'Sertifikatlar', en: 'Certificates'"))
  ok('2×2 stat grid with 4 distinct colorful circular icon badges + UZ/EN labels',
    nat.includes('data-testid="natija-stat-grid"') && nat.includes('testId="stat-study-time"')
    && nat.includes('testId="stat-exercises"') && nat.includes('testId="stat-streak"')
    && nat.includes('testId="stat-best-streak"') && nat.includes('data-testid={testId}')
    && nat.includes("L('O‘qish vaqti', 'Study time')") && nat.includes("L('Mashqlar', 'Exercises')")
    && nat.includes("L('Ketma-ketlik', 'Streak')") && nat.includes("L('Rekord', 'Best streak')")
    && nat.includes('rounded-full') && nat.includes('bg-[#2563EB]/10') && nat.includes('bg-[#D97706]/12')
    && nat.includes('bg-[#EA580C]/12') && nat.includes('bg-[#059669]/10'))
  ok('stat values are real activity (studyMinutes, totalAnswered, streakDays, bestStreak)',
    nat.includes('studyMinutes(s)') && nat.includes('bestStreak(s)') && nat.includes('value={totalAnswered}')
    && nat.includes('value={streak}') && nat.includes('value={best}') && !nat.includes('value={128}'))
  ok('weekly chart: Haftalik natija / Weekly XP + day-by-day subtitle + 7-point polyline + gridlines',
    weekly.includes('data-testid="weekly-xp-chart"') && weekly.includes("L('Haftalik natija', 'Weekly XP')")
    && weekly.includes("L('Kunma-kun yig‘ilgan XP', 'XP accumulated day by day')")
    && weekly.includes('<polyline') && weekly.includes('vectorEffect="non-scaling-stroke"')
    && weekly.includes('bg-hairline') && weekly.includes('weekXp(s)'))
  ok('weekly chart shows real XP (s.xpDays via weekXp) and a Mon–Sun label row',
    weekly.includes('const values = weekXp(s)') && weekly.includes("['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']")
    && weekly.includes("['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']") && weekly.includes('data-testid="weekly-xp-total"'))
  ok('KIIP 100-pt breakdown + QR certificates live in the Certificates sub-tab',
    nat.includes('data-testid="natija-certs-tab"') && nat.includes('data-testid="natija-certificates"')
    && nat.includes('data-testid="kiip-score-card"') && nat.includes('data-testid="kiip-result-card"')
    && nat.includes('QR Verified'))
  ok('EN header sub-line is localised (no “sinov / to‘g‘ri” in English)',
    nat.includes('`Mock ${s.exams.length} · ${shortDate(last.at)} · ${last.correct}/${last.total} correct`'))
}

/* ── 3 · Bugun weekly streak strip ────────────────────────────────────────── */
console.log('\n3. Bugun — weekly Du–Ya / Mon–Sun streak strip')
{
  const bugun = read('src/screens/Bugun.tsx')
  const weekly = read('src/components/Weekly.tsx')
  ok('Bugun mounts <WeeklyStreak /> right above the primary CTA',
    bugun.includes("import { WeeklyStreak } from '../components/Weekly'") && bugun.includes('<WeeklyStreak />')
    && bugun.indexOf('<WeeklyStreak />') < bugun.indexOf('data-testid="primary-cta"'))
  ok('strip: 7 day cells with done / today ring / missed / future states',
    weekly.includes('data-testid="weekly-streak"') && weekly.includes('data-testid={`streak-day-${i}`}')
    && weekly.includes("d.state === 'done' && 'bg-accent'") && weekly.includes("d.state === 'today' && 'border-2 border-accent bg-accentSoft text-accent'")
    && weekly.includes("d.state === 'missed' && 'border border-hairline bg-inset text-ink3'"))
  ok('strip: motivational status pill in UZ + EN',
    weekly.includes('data-testid="streak-status"') && weekly.includes("L('Bugun streakni boshlang', 'Start your streak today')")
    && weekly.includes("L('Streakni davom ettiring', 'Keep your streak going')")
    && weekly.includes("L('Bugun bajarildi — streak davom etmoqda', 'Today done — streak continues')"))
  ok('strip: real activity states + streak count (activeOn + streakDays), no fake marks',
    weekly.includes('activeOn(s, d.key)') && weekly.includes('streakDays(s)') && weekly.includes('weekDays()'))
}

/* ── 4 · Sozlamalar grouped iOS rows + theme pill ─────────────────────────── */
console.log('\n4. Sozlamalar — grouped iOS cards, 3-way theme pill, red account rows')
{
  const settings = read('src/screens/Settings.tsx')
  ok('grouped cards: Profil · Sozlamalar · Hisob & Xavfsizlik',
    settings.includes('data-testid="settings-group-profil"') && settings.includes('data-testid="settings-group-sozlamalar"')
    && settings.includes('data-testid="settings-group-hisob"')
    && settings.includes("L('Profil', 'Profile')") && settings.includes("L('Sozlamalar', 'Settings')")
    && settings.includes("L('Hisob & Xavfsizlik', 'Account & Security')"))
  ok('one-line SettingsRow: icon tile · label · value · chevron; opens in place',
    settings.includes('function SettingsRow({') && settings.includes('data-testid={`settings-section-${id}`}')
    && settings.includes('data-testid={`settings-accordion-${id}`}') && settings.includes('settings-summary-${id}')
    && settings.includes('min-h-[56px]') && settings.includes('<ChevronRight'))
  ok('3-way theme pill: Avto | Kun | Tun (Auto | Day | Night) supporting system',
    settings.includes("['system', L('Avto', 'Auto'), SunMoon]") && settings.includes("['light', L('Kun', 'Day'), Sun]")
    && settings.includes("['dark', L('Tun', 'Night'), Moon]")
    && settings.includes('data-testid={`settings-theme-${value}`}') && settings.includes('setTheme(value as ThemeChoice'))
  ok('theme pill is visible in the Settings group by default (no accordion needed)',
    settings.includes('data-testid="settings-theme-block"') && settings.includes('Ilova mavzusi'))
  ok('red Hisobdan chiqish / Hisobni o‘chirish rows are always visible in the account card',
    settings.includes('data-testid="settings-signout"') && settings.includes("L('Hisobdan chiqish', 'Sign out')")
    && settings.includes('data-testid="settings-delete"') && settings.includes("L('Hisobni o‘chirish', 'Delete account')")
    && settings.includes('data-testid="settings-delete-panel"'))
  ok('headless title is «Sozlamalar / Settings» with back arrow',
    settings.includes('data-testid="settings-title"') && settings.includes("L('Sozlamalar', 'Settings')"))
  ok('existing contracts kept: linked accounts id="ulanish", email-link panel, goal tiers, telegram toggle',
    settings.includes('id="ulanish"') && settings.includes('identity-link-${p}') && settings.includes('identity-unlink-${p}')
    && settings.includes('data-testid="email-link-panel"') && settings.includes('settings-tier-${tier}')
    && settings.includes('data-testid="daily-goal-note"') && settings.includes('data-testid="tg-notify-knob"'))
}

/* ── 5 · hygiene: SW cache, zero personal data ────────────────────────────── */
console.log('\n5. Hygiene — service worker cache bump + zero personal data')
{
  const sw = read('public/sw.js')
  ok('SW cache bumped to a fresh build id', sw.includes("const CACHE = 'iqra-v23-reader-r1'") && !sw.includes("iqra-v19-oneaccount-r8"))
  const sources = ['src/screens/Natija.tsx', 'src/screens/Bugun.tsx', 'src/screens/Settings.tsx', 'src/components/Weekly.tsx', 'src/lib/activity.ts', 'public/sw.js']
  const banned = ['Akhliyor', 'akhliyor', 'abdulhamidov', 'abdulkhamidov', 'abdulhamidovahliyor0222']
  const hits = []
  for (const p of sources) {
    const txt = read(p)
    for (const b of banned) if (txt.includes(b)) hits.push(`${p}:${b}`)
  }
  ok('zero personal data in the new/changed files', hits.length === 0, hits.join(', '))
}

console.log(failures === 0 ? '\nAll v20 checks passed.' : `\n${failures} v20 check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
