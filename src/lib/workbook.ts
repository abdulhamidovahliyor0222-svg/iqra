/**
 * The printable workbook. One generator feeds the on-screen sheet and the downloadable standalone
 * `.html` file, so what the learner prints and what they save are the same page — inline CSS, A4 page
 * rules inside the file, no fonts or scripts to fetch. That is what makes it work on iOS Safari too.
 */
import { planOf } from './plans'
import { WORDS } from '../data/vocab'
import { GRAMMAR } from '../data/grammar'
import { PASSAGES } from '../data/passages'
import { videoFor } from '../data/videos'
import type { Tier } from './store'
import { translateText } from './i18n'

export type WorkbookLang = 'uz' | 'en'
/** English export: every Uzbek label and glossary goes through the same dictionary as the app. */
const L = (lang: WorkbookLang, text: string): string => (lang === 'en' ? translateText(text) ?? text : text)

export type WorkbookMode = 'daily' | 'weekly'

/**
 * The only way text reaches the workbook's HTML. Everything interpolated below goes through it,
 * including the single quote (an attribute value can be written with either quote), so a lesson
 * string or a name can never close a tag or start one. Exported because the check in
 * `tests/v9-check.mjs` feeds it hostile input.
 */
export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const esc = escapeHtml

const fmtDate = (d: Date) => {
  const days = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba']
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} · ${days[d.getDay()]}`
}

const shortDate = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`

interface DayBlock {
  date: Date
  index: number
  words: typeof WORDS
  drills: typeof GRAMMAR
  passage: (typeof PASSAGES)[number]
}

function dayBlocks(day: number, count: number): DayBlock[] {
  return Array.from({ length: count }).map((_, i) => {
    const offset = ((day + i - 1) * 8) % WORDS.length
    return {
      date: new Date(Date.now() + i * 86_400_000),
      index: day + i,
      words: Array.from({ length: 8 }).map((__, k) => WORDS[(offset + k) % WORDS.length]),
      drills: Array.from({ length: 3 }).map((__, k) => GRAMMAR[(offset + k) % GRAMMAR.length]),
      passage: PASSAGES[(day + i - 1) % PASSAGES.length],
    }
  })
}

const CSS = `
.wb{color:#111;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans KR',sans-serif;font-size:12px;line-height:1.5}
.wb *{box-sizing:border-box}
.wb .wb-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;border-bottom:1.5px solid #111;padding-bottom:10px}
.wb .wb-kicker{font-size:9px;font-weight:800;letter-spacing:.18em;color:#555;text-transform:uppercase}
.wb h1{font-size:22px;line-height:1.2;margin:3px 0 0;letter-spacing:-.02em}
.wb .wb-meta{font-size:11px;color:#444;margin-top:3px}
.wb .wb-target{text-align:right;font-size:10px;color:#333;white-space:nowrap}
.wb h2{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#333;margin:16px 0 5px;border-bottom:1px solid #ddd;padding-bottom:3px}
.wb ul{list-style:none;margin:0;padding:0}
.wb .wb-plan{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px}
.wb .wb-plan li{display:flex;gap:7px;align-items:baseline;font-size:11.5px}
.wb .wb-box{width:11px;height:11px;border:1px solid #888;border-radius:2px;flex:none;display:inline-block;transform:translateY(1px)}
.wb table{width:100%;border-collapse:collapse;font-size:11.5px}
.wb td{padding:4px 6px;vertical-align:top;border-bottom:1px solid #eee}
.wb tr:nth-child(even) td{background:#fafafa}
.wb .ko{font-family:'Noto Sans KR','Apple SD Gothic Neo',sans-serif;font-weight:600}
.wb .muted{color:#666}
.wb .small{font-size:10.5px;color:#555}
.wb .wb-drill li{margin:0 0 6px;font-size:12px}
.wb .wb-passage p{margin:0 0 2px;font-size:12.5px;line-height:1.75}
.wb .wb-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.wb .wb-note{font-size:10px;color:#555;margin-top:4px}
.wb .wb-lines{height:56px;background:repeating-linear-gradient(to bottom,transparent 0,transparent 22px,#e5e5e5 22px,#e5e5e5 23px)}
.wb footer{margin-top:16px;border-top:1px solid #ccc;padding-top:6px;font-size:8.5px;line-height:1.45;color:#666}
.wb .wb-day{page-break-after:always;break-after:page}
.wb .wb-day:last-of-type{page-break-after:auto}
.wb .wb-daytag{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #ddd;padding-bottom:3px;margin-top:12px}
.wb .wb-daytag b{font-size:13px}
.wb .wb-print-btn{position:fixed;right:14px;bottom:14px;background:#111;color:#fff;border:0;border-radius:999px;padding:10px 16px;font-size:12px;font-weight:700;font-family:inherit}
@media print{.wb-print-btn{display:none!important}.wb{font-size:10.5px}.wb h1{font-size:19px}.wb h2{margin-top:11px}td{padding:3px 5px!important}}
`

function head(day: DayBlock, mode: WorkbookMode, tier: Tier, totalDays: number, lang: WorkbookLang) {
  const plan = planOf(tier)
  const planLabel = L(lang, plan.label)
  const title = mode === 'daily' ? L(lang, 'Kunlik o‘quv varaqasi') : L(lang, 'Haftalik o‘quv varaqasi')
  const dayLine =
    lang === 'en'
      ? `Day ${day.index}`
      : `${day.index}-kun`
  const weekly = mode === 'weekly' ? (lang === 'en' ? ` · ${totalDays}-day plan` : ` · ${totalDays} kunlik reja`) : ''
  const mins = lang === 'en' ? `${plan.minutes} min` : `${plan.minutes} daqiqa`
  return `
  <div class="wb-head">
    <div>
      <p class="wb-kicker">Iqra · ${lang === 'en' ? 'Korean, KIIP &amp; TOPIK' : 'Koreys tili, KIIP &amp; TOPIK'}</p>
      <h1>${esc(title)}</h1>
      <p class="wb-meta">${esc(fmtDate(day.date))} · ${esc(dayLine)}${weekly} · ${esc(planLabel)} ${mins}</p>
    </div>
    <div class="wb-target">
      <b>${lang === 'en' ? 'Goal: KIIP 61+' : 'Maqsad: KIIP 61+'}</b><br />TOPIK I · TOPIK II<br /><span class="muted">${lang === 'en' ? 'self-study' : 'mustaqil mashq'}</span>
    </div>
  </div>`
}

function daySection(day: DayBlock, tier: Tier, withHead: boolean, lang: WorkbookLang) {
  const plan = planOf(tier)
  const video = videoFor('c2-9')
  const imp = GRAMMAR[(day.index - 1) % GRAMMAR.length]
  const T = (s: string) => esc(L(lang, s))
  const daq = lang === 'en' ? 'min' : 'daq.'
  const dayTitle = lang === 'en' ? `Day ${day.index}` : `${day.index}-kun`
  return `
  <div class="wb-day">
    ${withHead ? '' : `<div class="wb-daytag"><b>${esc(dayTitle)} · ${shortDate(day.date)}</b><span class="small">${esc(L(lang, plan.label))} · ${plan.minutes} ${daq}</span></div>`}
    <h2>${T('Bugungi reja')}</h2>
    <ul class="wb-plan">
      ${plan.steps.map((st) => `<li><span class="wb-box"></span><span>${esc(L(lang, st.title))} <span class="muted">· ${esc(L(lang, st.meta))} · ${st.minutes} ${daq}</span></span></li>`).join('')}
    </ul>

    <h2>${lang === 'en' ? '8 words' : '8 so‘z'}</h2>
    <table><tbody>
      ${day.words
        .map(
          (w) => `<tr><td style="width:22%"><span class="ko">${esc(w.ko)}</span></td><td style="width:30%">${esc(L(lang, w.uz))}</td><td class="small ko">${esc(w.ko_ex)}</td></tr>`,
        )
        .join('')}
    </tbody></table>

    <h2>${T('Grammatika · bo‘sh joyni to‘ldiring')}</h2>
    <ol class="wb-drill">
      ${day.drills
        .map((d) => `<li><span class="ko">${esc(d.pre)} ( ________ ) ${esc(d.post)}</span> <span class="small">— ${esc(L(lang, d.gloss_uz))}</span></li>`)
        .join('')}
    </ol>

    <h2>${T("O‘qish")} · ${esc(L(lang, day.passage.title_uz))}</h2>
    <div class="wb-passage">
      ${day.passage.sentences.slice(0, 5).map((sen) => `<p class="ko">${esc(sen.ko)}</p>`).join('')}
      <p class="small">${lang === 'en' ? 'Question' : 'Savol'}: ${esc(L(lang, day.passage.questions[0]?.q_uz ?? ''))}</p>
    </div>

    <div class="wb-cols" style="margin-top:12px">
      <div>
        <h2>${T('Rasmiy video')} · ${esc(video?.label ?? '')}</h2>
        <p class="ko" style="margin:0 0 2px">${esc(video?.title ?? '')}</p>
        <p class="small">youtube.com/watch?v=${esc(video?.yt ?? '')} · @kiip7543</p>
      </div>
      <div>
        <h2>${T('Bugungi ibora')}</h2>
        <p class="ko" style="margin:0 0 2px;font-size:12.5px">${esc(imp.pre)} ${esc(imp.answer)} ${esc(imp.post)}</p>
        <p class="small">${lang === 'en' ? 'Read aloud 5 times.' : 'Ovoz chiqarib 5 marta takrorlang.'}</p>
      </div>
    </div>

    <h2>${lang === 'en' ? 'Notes for myself' : 'O‘zim uchun eslatma'}</h2>
    <div class="wb-lines"></div>
  </div>`
}

export function workbookHtml(
  mode: WorkbookMode,
  dayNumber: number,
  tier: Tier,
  lang: WorkbookLang = 'uz',
): { css: string; body: string; title: string; filename: string; lang: WorkbookLang } {
  const now = new Date()
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const en = lang === 'en'
  if (mode === 'daily') {
    const [day] = dayBlocks(dayNumber, 1)
    return {
      css: CSS,
      body: `<div class="wb">${head(day, 'daily', tier, 1, lang)}${daySection(day, tier, true, lang)}<footer>
        ${en
          ? 'Iqra practice sheet — independent study. Sources: Ministry of Justice KIIP official videos (@kiip7543, embed only) · National Institute of Korean Language 한국어와 한국문화 themes. Texts and drills were written for this platform.'
          : 'Iqra mashq varag‘i — mustaqil mashq. Manbalar: Koreya Adliya vazirligi KIIP rasmiy videolari (@kiip7543, faqat embed) · 국립국어원 한국어와 한국문화 mavzulari. Matn va mashqlar shu platforma uchun yozilgan.'}
        Iqra v12 · ${esc(fmtDate(now))} · ${en ? 'Official exam' : 'Rasmiy imtihon'}: socinet.go.kr · topik.go.kr
      </footer></div>`,
      title: en ? `Iqra · Daily sheet · ${stamp}` : `Iqra · Kunlik varaq · ${stamp}`,
      filename: `${en ? 'iqra-daily-sheet' : 'iqra-kunlik-varaq'}-${stamp}.html`,
      lang,
    }
  }

  const days = dayBlocks(dayNumber, 7)
  return {
    css: CSS,
    body: `<div class="wb">
      ${head(days[0], 'weekly', tier, 7, lang)}
      ${days.map((d, i) => daySection(d, tier, i === 0 && false, lang)).join('')}
      <footer>
        ${en
          ? 'A 7-day plan: each day 8 words, 3 grammar drills, 1 passage. Every day is its own A4 page.'
          : 'Haftalik reja 7 kunga: har kuni 8 so‘z, 3 grammatika mashqi, 1 matn. Har bir kun alohida A4 sahifa.'}
        Iqra v12 — ${en ? 'Korean, KIIP and TOPIK learning platform' : 'Koreys tili, KIIP va TOPIK taʼlim platformasi'} · ${esc(fmtDate(now))} · ${en ? 'Official exam' : 'Rasmiy imtihon'}: socinet.go.kr · topik.go.kr
      </footer>
    </div>`,
    title: en ? `Iqra · Weekly sheet · ${stamp}` : `Iqra · Haftalik varaq · ${stamp}`,
    filename: `${en ? 'iqra-weekly-sheet' : 'iqra-haftalik-varaq'}-${stamp}.html`,
    lang,
  }
}

/** The standalone file: complete document, page rules inside, a print button for desktop browsers. */
export function workbookDocument(
  mode: WorkbookMode,
  dayNumber: number,
  tier: Tier,
  lang: WorkbookLang = 'uz',
): { html: string; filename: string } {
  const { css, body, title, filename } = workbookHtml(mode, dayNumber, tier, lang)
  const en = lang === 'en'
  const html = `<!doctype html>
<html lang="${en ? 'en' : 'uz'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm 14mm 12mm; }
  html,body{margin:0;padding:0;background:#f4f4f6}
  body{padding:16px}
  .page{max-width:760px;margin:0 auto;background:#fff;padding:22px 24px;box-shadow:0 2px 12px rgba(0,0,0,.08)}
  @media print{html,body{background:#fff}body{padding:0}.page{box-shadow:none;padding:0;max-width:none}}
  ${css}
</style>
</head>
<body>
<div class="page">${body}</div>
<button class="wb-print-btn" onclick="window.print()">${en ? 'Print / PDF' : 'Chop etish / PDF'}</button>
</body>
</html>`
  return { html, filename }
}
