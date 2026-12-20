/**
 * Generates the static legal pages `public/privacy.html` and `public/terms.html` from the app's
 * single source of truth (`src/data/legal.ts` + its English dictionary in `src/data/en/legal.ts`).
 *
 * Why static: Google's OAuth branding verification and search/AI crawlers read the raw HTML of
 * the privacy policy URL and the homepage link to it without running JavaScript. The same text
 * also stays readable inside the app (InfoSheet) unchanged.
 *
 * Run: node scripts/build-legal-pages.mjs
 */
import { buildSync } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tmp = mkdtempSync(join(tmpdir(), 'iqra-legal-'))

function bundleToCjs(entry, outName) {
  const out = join(tmp, outName)
  buildSync({ entryPoints: [join(root, entry)], bundle: true, format: 'cjs', platform: 'node', outfile: out, logLevel: 'silent' })
  return import(pathToFileURL(out).href)
}

const legalMod = await bundleToCjs('src/data/legal.ts', 'legal.cjs')
const enMod = await bundleToCjs('src/data/en/legal.ts', 'legal-en.cjs')
const INFO_DOCS = legalMod.INFO_DOCS ?? legalMod.default?.INFO_DOCS
const LEGAL_EN = enMod.LEGAL_EN ?? enMod.default?.LEGAL_EN ?? []
const EN = new Map(LEGAL_EN)
rmSync(tmp, { recursive: true, force: true })

const SITE = 'https://iqra.useclasspilot.com'
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const PAGES = {
  privacy: {
    file: 'privacy.html',
    enTitle: 'Privacy Policy',
    metaDesc:
      'Iqra maxfiylik siyosati: qanday ma’lumot saqlanadi, Google, Kakao va Telegram orqali kirish, AI Ustoz, fayllar va huquqlaringiz.',
    enMetaDesc:
      'Iqra privacy policy: what data is stored, Google, Kakao and Telegram sign-in, AI Ustoz, files and your rights. Iqra is a Korean, KIIP and TOPIK learning platform in Uzbek.',
  },
  terms: {
    file: 'terms.html',
    enTitle: 'Terms of Use',
    metaDesc:
      'Iqra foydalanish shartlari: xizmat tavsifi, hisob qoidalari, AI kreditlar, Jamoa qoidalari va javobgarlik. Koreys tili, KIIP va TOPIK — o‘zbek tilida.',
    enMetaDesc:
      'Iqra terms of use: the service, account rules, AI credits, community rules and liability. Iqra is a Korean, KIIP and TOPIK learning platform in Uzbek.',
  },
}

function blockHtml(block, lang) {
  const tr = (s) => (lang === 'en' ? EN.get(s) ?? s : s)
  let out = ''
  if (block.h) out += `        <h2>${esc(tr(block.h))}</h2>\n`
  for (const p of block.p ?? []) out += `        <p>${esc(tr(p))}</p>\n`
  if (block.list?.length) {
    out += '        <ul>\n'
    for (const li of block.list) out += `          <li>${esc(tr(li))}</li>\n`
    out += '        </ul>\n'
  }
  if (block.note) out += `        <p class="note">${esc(tr(block.note))}</p>\n`
  return out
}

function render(lang, doc, page) {
  const blocks = doc.blocks.map((b) => blockHtml(b, lang)).join('')
  return lang === 'uz'
    ? `<section id="uz" lang="uz">\n        <h1>${esc(doc.title)}</h1>\n        <p class="lead">${esc(doc.lead)}</p>\n        <p class="meta">Yangilangan: ${esc(doc.updated)}</p>\n${blocks}      </section>\n`
    : `<section id="en" lang="en">\n        <h1>${esc(page.enTitle)}</h1>\n        <p class="lead">${esc(EN.get(doc.lead) ?? doc.lead)}</p>\n        <p class="meta">Last updated: ${esc(EN.get(doc.updated) ?? doc.updated)}</p>\n${blocks}      </section>\n`
}

const CSS = `
:root{color-scheme:light dark;--bg:#FAF8F5;--card:#ffffff;--ink:#15201D;--ink2:#40514d;--ink3:#66746f;--line:#E3E8F0;--accent:#1E6F73;--accent2:#0F6655}
@media (prefers-color-scheme:dark){:root{--bg:#0F1614;--card:#141d1a;--ink:#EAF3F1;--ink2:#BFD1CC;--ink3:#8FA5A0;--line:#243330;--accent:#7AD8CE;--accent2:#A8E6DC}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Noto Sans KR",Arial,sans-serif;line-height:1.6;font-size:16px}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;background:color-mix(in srgb,var(--bg) 86%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px;color:var(--ink)}
.brand img{display:block;width:38px;height:38px;border-radius:10px;background:#fff;border:1px solid var(--line)}
.brand strong{display:block;font-size:17px;line-height:1.15;letter-spacing:-.02em}
.brand small{display:block;font-size:11px;color:var(--ink3)}
.top nav{display:flex;gap:14px;font-size:13px;font-weight:600}
main{max-width:820px;margin:0 auto;padding:28px 18px 40px}
section{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:24px 22px 18px;margin-bottom:22px}
section+section{margin-top:0}
h1{font-size:28px;line-height:1.2;letter-spacing:-.03em;margin:0 0 8px}
h2{font-size:18px;line-height:1.3;letter-spacing:-.01em;margin:26px 0 8px;color:var(--accent2)}
.lead{color:var(--ink2);margin:0 0 6px;font-size:16px}
.meta{color:var(--ink3);font-size:12.5px;margin:0 0 6px}
p{margin:8px 0;color:var(--ink2)}
ul{margin:8px 0 4px;padding-left:20px;color:var(--ink2)}
li{margin:5px 0}
.note{margin-top:12px;padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--accent) 10%,transparent);color:var(--ink);font-size:14px}
.langswitch{display:flex;gap:8px;font-size:12.5px;font-weight:700;margin:0 0 18px}
.langswitch a{padding:5px 11px;border:1px solid var(--line);border-radius:999px;background:var(--card)}
footer{max-width:820px;margin:0 auto;padding:0 18px 46px;color:var(--ink3);font-size:12.5px}
.footbrand{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.footbrand img{width:26px;height:26px;border-radius:7px;background:#fff;border:1px solid var(--line);display:block}
.footlinks{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:6px}
@media (max-width:560px){main{padding:18px 12px 30px}section{padding:20px 16px 14px;border-radius:16px}h1{font-size:24px}.top nav a:first-child{display:none}}
`

function pageHtml(key) {
  const doc = INFO_DOCS[key]
  const page = PAGES[key]
  const url = `${SITE}/${key}`
  const other = key === 'privacy' ? 'terms' : 'privacy'
  return `<!doctype html>
<html lang="uz">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(doc.title)} — Iqra</title>
  <meta name="description" content="${esc(page.metaDesc)}" />
  <link rel="canonical" href="${url}" />
  <meta name="robots" content="index,follow" />
  <meta name="theme-color" content="#FAF8F5" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#0F1614" media="(prefers-color-scheme: dark)" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icons/iqra-192.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Iqra" />
  <meta property="og:title" content="${esc(doc.title)} — Iqra" />
  <meta property="og:description" content="${esc(page.metaDesc)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:locale" content="uz_UZ" />
  <meta property="og:locale:alternate" content="en_US" />
  <meta property="og:image" content="${SITE}/iqra-korean-learning-kiip-topik-og-preview.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Iqra — Koreys tili, KIIP &amp; TOPIK" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(doc.title)} — Iqra" />
  <meta name="twitter:description" content="${esc(page.metaDesc)}" />
  <meta name="twitter:image" content="${SITE}/iqra-korean-learning-kiip-topik-og-preview.png" />
  <style>${CSS}</style>
</head>
<body>
  <header class="top">
    <a class="brand" href="/" aria-label="Iqra — bosh sahifa">
      <img src="/iqra-logo.png" width="38" height="38" alt="Iqra — Suzani Knot logotipi" />
      <span><strong>Iqra</strong><small>Koreys tili · KIIP &amp; TOPIK</small></span>
    </a>
    <nav aria-label="Sahifalar">
      <a href="/">Ilova</a>
      <a href="/privacy">Maxfiylik</a>
      <a href="/terms">Shartlar</a>
    </nav>
  </header>
  <main>
    <div class="langswitch" aria-label="Til">
      <a href="#uz">O‘zbekcha</a>
      <a href="#en">English</a>
    </div>
    ${render('uz', doc, page)}
    ${render('en', doc, page)}
  </main>
  <footer>
    <div class="footbrand">
      <img src="/iqra-logo.png" width="26" height="26" alt="Iqra logotipi" />
      <span><strong>Iqra</strong> — Koreys tili, KIIP va TOPIK taʼlim platformasi · O‘zbekistondan Koreyaga · Ilhom</span>
    </div>
    <div>Rasmiy imtihon portallari: <a href="https://www.socinet.go.kr" rel="noopener">socinet.go.kr</a> · <a href="https://www.topik.go.kr" rel="noopener">topik.go.kr</a>. Iqra mustaqil taʼlim xizmati.</div>
    <div class="footlinks">
      <a href="/">Bosh sahifa</a>
      <a href="${key === 'privacy' ? '/terms' : '/privacy'}">${esc(INFO_DOCS[other].nav)}</a>
      <a href="/llms.txt">llms.txt</a>
    </div>
  </footer>
</body>
</html>
`
}

for (const key of Object.keys(PAGES)) {
  const out = join(root, 'public', PAGES[key].file)
  writeFileSync(out, pageHtml(key), 'utf8')
  console.log('wrote', out, readFileSync(out, 'utf8').length, 'chars')
}
