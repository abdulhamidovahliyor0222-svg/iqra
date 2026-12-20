#!/usr/bin/env node
/**
 * Build the v21 Library seed SQL (`worker/seed/0018_reader_seed.sql`) from verified legal sources:
 *
 *   1. Iqra Originals L0–L3            → scripts/reader-originals.mjs (authored in-house, Tier E)
 *   2. Public-domain Korean classics   → Korean Wikisource texts with a verified {{PD-old-50/70}} template
 *                                        (공유마당's 만료저작물 list was checked in the blueprint; gongu.copyright.or.kr
 *                                        returns 403 to this build environment, so the PD text comes from Wikisource
 *                                        and the licence evidence is the PD template on each page).
 *   3. Kimchi Grammar (CC BY 4.0)      → 16 curated grammar points from Alaanor/kimchi-grammar (English, audio excluded)
 *   4. Global Storybooks Korea (CC BY) → 2 Korean picture stories with credits (audio excluded)
 *   5. Link-only official textbooks    → Nuri-Sejonghakdang (UZ & EN editions), KIIP (socinet), EPS-TOPIK (HRD Korea),
 *                                        university OERs (CC BY-NC — link only)
 *
 * Usage:
 *   node scripts/reader-seed.mjs            # writes worker/seed/0018_reader_seed.sql
 *
 * Sources are cached in tmp/reader-src/ (gitignored); the script re-fetches Wikisource / Storybooks
 * pages if the cache is missing. Kimchi Grammar is cloned if missing:
 *   git clone --depth 1 https://github.com/Alaanor/kimchi-grammar tmp/reader-src/kimchi-grammar
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ORIGINALS } from './reader-originals.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const SRC = join(root, 'tmp', 'reader-src')
const OUT = join(root, 'worker', 'seed', '0018_reader_seed.sql')
const NOW = 1766200000000 // 2026-12-20 (KST) fixed timestamp for deterministic seeds
const VERIFIED_AT = '2026-12-20'

/* ── tiny helpers ─────────────────────────────────────────────────────────── */

const sql = (v) => {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number') return String(Number.isFinite(v) ? Math.round(v * 10000) / 10000 : 0)
  return `'${String(v).replace(/\u0000/g, '').replace(/'/g, "''")}'`
}
const words = (s) => String(s || '').split(/\s+/).filter(Boolean).length
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchText(url, tries = 4) {
  const headers = { 'User-Agent': 'IqraReaderSeed/1.0 (educational; abdulkhamidovakhliyor@gmail.com)' }
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers })
      if (res.ok) return await res.text()
    } catch {
      /* retry */
    }
    await sleep(1500 + i * 2000)
  }
  throw new Error(`Could not fetch ${url}`)
}

function cached(file, fetchFn) {
  const path = join(SRC, file)
  if (existsSync(path)) return readFileSync(path, 'utf8')
  return fetchFn(path)
}

/* ── 1 · public-domain classics (Wikisource) ──────────────────────────────── */

const PD_WORKS = [
  {
    wiki: '운수 좋은 날', file: '운수 좋은 날.wiki', id: 'pd-unusu-joeun-nal', title_ko: '운수 좋은 날', title_uz: 'Omadli kun', title_en: 'A Lucky Day',
    author: '현진건', year: 1924, pd: 'PD-old-50', gongu: '9002094', level: 4, track: 'kiip', hue: 162, minutes: 25,
    desc_uz: "Kambag‘al riksha tortuvchisi Kim Chomjining bir kunlik omadi va fojiasi haqida mashhur hikoya. KIIP 4–5 va TOPIK II o‘qish uchun.",
    desc_en: 'A famous story about one lucky day and the tragedy of Kim Cheomji, a poor rickshaw puller. For KIIP 4–5 and TOPIK II reading.',
    glossary: [
      { ko: '인력거꾼', uz: 'riksha tortuvchi', en: 'rickshaw puller', ro: 'inryeokkeokkun' },
      { ko: '설렁탕', uz: 'mol go‘shtidan sho‘rva', en: 'beef bone soup', ro: 'seolleongtang' },
      { ko: '새침하게', uz: 'sovuqqina, kibrli', en: 'standoffishly', ro: 'saechimhage' },
      { ko: '첨지', uz: 'aka (eski murojaat)', en: 'mister, old fellow (old address)', ro: 'cheomji' },
      { ko: '모주', uz: 'guruch sharobi', en: 'rice wine', ro: 'moju' },
      { ko: '괴상하게도', uz: 'g‘alati tarzda', en: 'strangely enough', ro: 'goesanghagedo' },
    ],
  },
  {
    wiki: '동백꽃', file: '동백꽃.wiki', id: 'pd-dongbaekkkot', title_ko: '동백꽃', title_uz: 'Kameliya guli', title_en: 'Camellia Flower',
    author: '김유정', year: 1936, pd: 'PD-old-70', gongu: '9000397', level: 3, track: 'general', hue: 8, minutes: 18,
    desc_uz: "Qishloq bolasi va qizaloq Chomsoni o‘rtasidagi samimiy va kulgili munosabat haqida iliq hikoya.",
    desc_en: 'A warm, humorous story about a country boy and the lively girl Jeomsun.',
    glossary: [
      { ko: '동백꽃', uz: 'kameliya guli', en: 'camellia flower', ro: 'dongbaekkkot' },
      { ko: '수탉', uz: 'xo‘roz', en: 'rooster', ro: 'sutak' },
      { ko: '횃소리', uz: 'xo‘rozning qanot qoqib qichqirishi', en: 'flapping and crowing of a rooster', ro: 'hwaet-sori' },
      { ko: '바느질', uz: 'tikuvchilik', en: 'sewing', ro: 'baneujil' },
      { ko: '산알', uz: 'tog‘dagi kichik vodiy', en: 'small mountain hollow', ro: 'sanal' },
    ],
  },
  {
    wiki: '봄봄', file: '봄봄.wiki', id: 'pd-bombom', title_ko: '봄·봄', title_uz: 'Bahor, bahor', title_en: 'Spring, Spring',
    author: '김유정', year: 1935, pd: 'PD-old-70', gongu: '9000404', level: 3, track: 'general', hue: 96, minutes: 20,
    desc_uz: "Uch yildan beri qaynotasi uyida ishlab, to‘yini kutayotgan sodda yigit haqidagi hazil hikoya.",
    desc_en: 'A comic story about a simple farmhand who works for his father-in-law for three years waiting for his wedding.',
    glossary: [
      { ko: '장인', uz: 'qaynota', en: 'father-in-law', ro: 'jangin' },
      { ko: '성례', uz: 'to‘y, nikoh', en: 'wedding', ro: 'seongnye' },
      { ko: '지게막대기', uz: 'yuk tashish ustuni', en: 'jige carrying pole', ro: 'jigemakdaegi' },
      { ko: '등신', uz: 'ahmoq, tentak', en: 'blockhead', ro: 'deungsin' },
      { ko: '얼빠진', uz: 'esi og‘ib ketgan', en: 'dazed, bewildered', ro: 'eolppajin' },
    ],
  },
  {
    wiki: '메밀꽃 필 무렵', file: '메밀꽃 필 무렵.wiki', id: 'pd-memilkkot', title_ko: '메밀꽃 필 무렵', title_uz: 'Gresta gullaganda', title_en: 'When Buckwheat Blooms',
    author: '이효석', year: 1936, pd: 'PD-old-70', gongu: '9001211', level: 4, track: 'general', hue: 268, minutes: 22,
    desc_uz: "Tungi grechixa dalasida sayohat qilayotgan keksa savdogar va yosh yigitning yo‘ldagi uchrashuvi.",
    desc_en: 'An elderly peddler and a young farmhand travel together through moonlit buckwheat fields.',
    glossary: [
      { ko: '메밀꽃', uz: 'grechixa guli', en: 'buckwheat flower', ro: 'memilkkot' },
      { ko: '장터', uz: 'bozor maydoni', en: 'marketplace', ro: 'jangteo' },
      { ko: '생원', uz: 'savdogar, mirzo', en: 'peddler, gentleman (old)', ro: 'saengwon' },
      { ko: '나귀', uz: 'eshak', en: 'donkey', ro: 'nagwi' },
      { ko: '봉평', uz: 'Bongpyeong (Pxancheong tumani)', en: 'Bongpyeong (a town in Pyeongchang)', ro: 'Bongpyeong' },
      { ko: '동이', uz: 'yosh yordamchi', en: 'young farmhand', ro: 'dongi' },
    ],
  },
  {
    wiki: '날개', file: '날개.wiki', id: 'pd-nalgae', title_ko: '날개', title_uz: 'Qanot', title_en: 'Wings',
    author: '이상', year: 1936, pd: 'PD-old-70', gongu: '9000973', level: 5, track: 'topik', hue: 228, minutes: 35,
    desc_uz: "1930-yillar Seul hayoti, yolg‘izlik va erkinlik orzusi haqidagi eksperimental zamonaviy hikoya.",
    desc_en: 'An experimental modern story about 1930s Seoul, isolation and the dream of freedom.',
    glossary: [
      { ko: '날개', uz: 'qanot', en: 'wing', ro: 'nalgae' },
      { ko: '겨드랑이', uz: 'qo‘ltiq', en: 'armpit', ro: 'gyeodeurang-i' },
      { ko: '희망', uz: 'umid', en: 'hope', ro: 'huimang' },
      { ko: '야심', uz: 'ambitsiya, orzu', en: 'ambition', ro: 'yasim' },
      { ko: '딕셔너리', uz: 'lug‘at (inglizcha so‘z)', en: 'dictionary', ro: 'dik-syeoneori' },
    ],
  },
  {
    wiki: 'B사감과 러브레터', file: 'B사감과 러브레터.wiki', id: 'pd-b-sagamt', title_ko: 'B사감과 러브레터', title_uz: 'Qattiqqo‘l nazoratchi va sevgi maktubi', title_en: 'Warden B and the Love Letter',
    author: '현진건', year: 1925, pd: 'PD-old-50', gongu: '9002100', level: 3, track: 'kiip', hue: 330, minutes: 15,
    desc_uz: "Qizlar maktabida xizmat qiladigan qattiqqo‘l nazoratchining kutilmagan siri haqida kulgi hikoya.",
    desc_en: 'A humorous story about the unexpected secret of a strict girls’ school warden.',
    glossary: [
      { ko: '사감', uz: 'nazoratchi (yotoqxonada)', en: 'dormitory warden', ro: 'sagam' },
      { ko: '독신주의자', uz: 'yakka yashash tarafdori', en: 'advocate of staying single', ro: 'doksinjuuija' },
      { ko: '처녀', uz: 'qiz, turmush qurmagan ayol', en: 'maiden', ro: 'cheonyeo' },
      { ko: '소곤거리다', uz: 'shivirlamoq', en: 'to whisper', ro: 'sogongeorida' },
      { ko: '가락', uz: 'ohang, navo', en: 'melody, tone', ro: 'garak' },
    ],
  },
  {
    wiki: '고향 (현진건)', file: '고향 (현진건).wiki', id: 'pd-gohyang', title_ko: '고향', title_uz: 'Vatan', title_en: 'Hometown',
    author: '현진건', year: 1926, pd: 'PD-old-50', gongu: '9002117', level: 4, track: 'kiip', hue: 186, minutes: 18,
    desc_uz: "Poyezdda tasodifan uchrashgan ikki tanishning vatan va o‘tmish haqidagi suhbati.",
    desc_en: 'Two acquaintances meet by chance on a train and talk about home and the past.',
    glossary: [
      { ko: '고향', uz: 'vatan, tug‘ilgan joy', en: 'hometown', ro: 'gohyang' },
      { ko: '두루마기', uz: 'koreyscha uzun chopon', en: 'traditional Korean overcoat', ro: 'durumagi' },
      { ko: '취흥', uz: 'kayfiyat, mastlik ruhi', en: 'merry mood from drink', ro: 'chwieheung' },
      { ko: '주거니 받거니', uz: 'navbatma-navbat (ichish)', en: 'taking turns (drinking)', ro: 'jugeoni batgeoni' },
    ],
  },
  {
    wiki: '치숙', file: '치숙.wiki', id: 'pd-chisuk', title_ko: '치숙', title_uz: 'Aqldan ozgan amaki', title_en: 'My Foolish Uncle',
    author: '채만식', year: 1938, pd: 'PD-old-50', gongu: '9001399', level: 4, track: 'topik', hue: 48, minutes: 25,
    desc_uz: "O‘qimishli, lekin hayotda omadi kelmagan amakisi haqida gapirgan jiyanning kinoyali monologi.",
    desc_en: 'A sarcastic monologue by a nephew about his educated but unsuccessful uncle.',
    glossary: [
      { ko: '아저씨', uz: 'amaki', en: 'uncle', ro: 'ajeossi' },
      { ko: '사회주의', uz: 'sotsializm', en: 'socialism', ro: 'sahoejuui' },
      { ko: '징역', uz: 'qamoq jazosi', en: 'imprisonment', ro: 'jingyeok' },
      { ko: '폐병', uz: 'o‘pka kasalligi', en: 'tuberculosis', ro: 'pyebyeong' },
      { ko: '사폐', uz: 'boshqalarga ko‘rsatadigan zarar', en: 'a nuisance to others', ro: 'sapye' },
    ],
  },
  {
    wiki: '광염 소나타', file: '광염 소나타.wiki', id: 'pd-gwangyeom-sonata', title_ko: '광염 소나타', title_uz: 'Olovli sonata', title_en: 'Sonata of Flame',
    author: '김동인', year: 1929, pd: 'PD-old-50', gongu: '9000078', level: 4, track: 'general', hue: 14, minutes: 30,
    desc_uz: "Yorqin iste’dod va uning tashqarisida qolgan jinoyatlar haqidagi psixologik hikoya.",
    desc_en: 'A psychological story about brilliant talent and the crimes around it.',
    glossary: [
      { ko: '천재', uz: 'daho', en: 'genius', ro: 'cheonjae' },
      { ko: '범죄', uz: 'jinoyat', en: 'crime', ro: 'beomjoe' },
      { ko: '예술가', uz: 'san’atkor', en: 'artist', ro: 'yesulga' },
      { ko: '소나타', uz: 'sonata', en: 'sonata', ro: 'sonata' },
      { ko: '편지', uz: 'xat', en: 'letter', ro: 'pyeonji' },
    ],
  },
  {
    wiki: '경희', file: '경희.wiki', id: 'pd-gyeonghui', title_ko: '경희(瓊姬)', title_uz: 'Kyongxi', title_en: 'Gyeonghui',
    author: '나혜석', year: 1918, pd: 'PD-old-50', gongu: '', level: 5, track: 'topik', hue: 300, minutes: 35,
    desc_uz: "1918-yilda yozilgan, yangi ayol qiyofasi va o‘z yo‘lini izlagan Gyeonghining ichki dunyosi haqidagi hikoya.",
    desc_en: 'A 1918 story about Gyeonghui, a modern woman searching for her own path.',
    glossary: [
      { ko: '장마', uz: 'yozgi yomg‘irlar davri', en: 'rainy season', ro: 'jangma' },
      { ko: '기도', uz: 'ibodat, duo', en: 'prayer', ro: 'gido' },
      { ko: '합장', uz: 'qo‘llarni birlashtirib duo qilish', en: 'pressing palms together in prayer', ro: 'hapjang' },
      { ko: '광영', uz: 'shon-sharaf', en: 'glory', ro: 'gwangyeong' },
      { ko: '사돈', uz: 'quda', en: 'in-law (parents of a married couple)', ro: 'sadon' },
    ],
  },
]

function cleanWiki(raw) {
  let t = String(raw).replace(/\r\n?/g, '\n')
  // cut the licence / notes / external-links sections that follow the work
  t = t.split(/\n=+\s*(?:라이선스|저작권|주석|바깥 고리|외부 링크)\s*=+/)[0]
  // templates {{...}} (repeat for nested ones like {{머리말|...}})
  for (let i = 0; i < 6; i++) t = t.replace(/\{\{[^{}]*\}\}/gs, '')
  t = t.replace(/<!--[\s\S]*?-->/g, '')
  t = t.replace(/<\/?[a-zA-Z][^>]*>/g, '')
  t = t.replace(/[\u{1F640}-\u{1F6FF}]/gu, '')
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  t = t.replace(/^=+.*=+\s*$/gm, '')
  // poetry lines start with ':' — keep them as their own lines
  const rawParas = t.split(/\n\s*\n/)
  const paras = []
  for (const block of rawParas) {
    const lines = block.split('\n').map((l) => l.replace(/^:{1,3}\s?/, '').replace(/'{2,3}/g, '').trim())
    const nonEmpty = lines.filter(Boolean)
    if (!nonEmpty.length) continue
    const hadPoetry = block.split('\n').some((l) => /^:{1,3}\s?/.test(l))
    paras.push(hadPoetry ? nonEmpty.join('\n') : nonEmpty.join(' '))
  }
  return paras
    .join('\n\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function splitSections(text, target = 1500) {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  const out = []
  let buf = ''
  for (const p of paras) {
    if (buf && buf.length + p.length + 2 > target) {
      out.push(buf)
      buf = p
    } else {
      buf = buf ? `${buf}\n\n${p}` : p
    }
  }
  if (buf) out.push(buf)
  return out
}

async function buildPdBooks() {
  const books = []
  for (const w of PD_WORKS) {
    const raw = await cached(join('pd', w.file), async (path) => {
      mkdirSync(dirname(path), { recursive: true })
      const api = `https://ko.wikisource.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${encodeURIComponent(w.wiki)}`
      const json = JSON.parse(await fetchText(api))
      const page = Object.values(json.query.pages)[0]
      const text = page.revisions[0].slots.main['*']
      writeFileSync(path, text)
      return text
    })
    const templateSeen = new RegExp(`\\{\\{${w.pd}\\}\\}`).test(raw)
    if (!templateSeen) throw new Error(`${w.file}: {{${w.pd}}} template not found — refusing to seed an unverified PD work`)
    const clean = cleanWiki(raw)
    if (clean.length < 800) throw new Error(`${w.file}: cleaned text too short (${clean.length})`)
    if (/\{\{|\}\}|\[\[|\]\]/.test(clean)) throw new Error(`${w.file}: wiki markup left in clean text`)
    const secs = splitSections(clean, w.level >= 5 ? 1800 : 1500)
    const pageUrl = `https://ko.wikisource.org/wiki/${encodeURIComponent(w.wiki.replace(/ /g, '_'))}`
    const gonguLine = w.gongu ? ` 공유마당 만료저작물(wrtSn ${w.gongu}) 목록에서도 확인.` : ''
    books.push({
      id: w.id,
      slug: w.id,
      kind: 'book',
      tier: 'A',
      access_mode: 'reader',
      source: 'wikisource',
      source_url: pageUrl,
      source_id: w.wiki,
      title_ko: w.title_ko,
      title_uz: w.title_uz,
      title_en: w.title_en,
      author: w.author,
      description_uz: w.desc_uz,
      description_en: w.desc_en,
      license_code: 'PD',
      license_url: 'https://ko.wikisource.org/wiki/위키문헌:저작권_정책',
      attribution: `원작: ${w.author} 《${w.title_ko}》 (${w.year}). 한국어 원문: 한국어 위키문헌 '${w.wiki}' (${w.pd} 틀 확인).${gonguLine}`,
      license_evidence: `${pageUrl} — 문서 끝 {{${w.pd}}} 틀 확인`,
      verified_at: VERIFIED_AT,
      host_allowed: 1, derivatives_allowed: 1, translate_allowed: 1, ai_allowed: 1,
      level: w.level, track: w.track, lang_mode: 'ko-only', lang_scope: 'both',
      cover_hue: w.hue, minutes: w.minutes,
      glossary: w.glossary, questions: [],
      sections: secs.map((content, idx) => ({
        title_ko: `${idx + 1}`, title_uz: `${idx + 1}-qism`, title_en: `Part ${idx + 1}`,
        content_ko: content, content_uz: '', content_en: '',
        intro_uz: idx === 0 ? w.desc_uz : '', intro_en: idx === 0 ? w.desc_en : '',
      })),
      word_count: words(clean),
    })
    console.log(`  PD  ${w.title_ko}: ${clean.length} chars → ${secs.length} sections`)
  }
  return books
}

/* ── 2 · Kimchi Grammar (CC BY 4.0, EN scope) ─────────────────────────────── */

const KIMCHI_POINTS = [
  { file: 'noun_이_가.yaml', level: 1 }, { file: 'noun_을_를.yaml', level: 1 }, { file: 'noun_은_는.yaml', level: 2 },
  { file: 'noun_에.yaml', level: 1 }, { file: 'noun_에서.yaml', level: 1 }, { file: 'noun_도.yaml', level: 1 },
  { file: 'noun_이다.yaml', level: 1 }, { file: 'verb_아_어_여.yaml', level: 1 }, { file: 'verb_았_었_했.yaml', level: 2 },
  { file: '고_싶다.yaml', level: 2 }, { file: 'ㄹ_수_있다.yaml', level: 2 }, { file: 'verb_아서_어서_해서.yaml', level: 2 },
  { file: 'verb_지만.yaml', level: 2 }, { file: 'verb_ㄴ데_은데_는데.yaml', level: 3 }, { file: 'verb_으려고_려고.yaml', level: 3 },
  { file: 'verb_겠.yaml', level: 3 },
]

function cleanKimchi(s) {
  let t = String(s || '').replace(/\r\n?/g, '\n')
  t = t.replace(/<f>(.*?)<\/f>/gs, '$1')
  t = t.replace(/::example\[([^\]]+)\]/g, (_, inner) => {
    const parts = inner.split('|').map((x) => x.trim())
    const example = parts[0] || ''
    const trans = parts[1] || ''
    if (example.length > 2000 || /r2\.kimchi-reader\.app/.test(example)) return ''
    return `\nExample: ${example}${trans ? ` — ${trans}` : ''}`
  })
  t = t.replace(/:grammar\[[^\]]+\](?:\{[^}]*\})?/g, '')
  t = t.replace(/:dict\[([^\]]+)\](?:\{([^}]*)\})?/g, (_, a, b) => (b || a).replace(/\s+/g, ' '))
  t = t.replace(/^:::.*$/gm, '')
  t = t.replace(/^#+\s*/gm, '')
  t = t.replace(/\{#[^}]+\}/g, '')
  t = t.replace(/:correct\[(.*?)\]/g, '$1').replace(/:wrong\[(.*?)\]/g, '$1')
  t = t.replace(/:source\[[^\]]*\]/g, '')
  const lines = t.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim())
  const out = []
  for (const l of lines) {
    if (!l && (!out.length || !out[out.length - 1])) continue
    out.push(l)
  }
  return out.join('\n').trim()
}

function unquoteYaml(v) {
  const s = String(v || '').trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1)
  return s
}

function parseKimchiYaml(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const top = lines.find((l) => /^name:/.test(l))
  const name = unquoteYaml(top ? top.replace(/^name:/, '') : '')
  const defStart = lines.findIndex((l) => /^definitions:/.test(l))
  let defName = '', alts = '', meaning = '', exampleSentence = '', exampleTranslated = ''
  const examples = []
  let inDef = false, seenItem = false, section = '', subIndent = 0
  const pushExample = () => {
    if (exampleSentence || exampleTranslated) examples.push({ ko: exampleSentence.trim(), en: exampleTranslated.trim() })
    exampleSentence = ''
    exampleTranslated = ''
  }
  for (let i = Math.max(0, defStart) + 1; i < lines.length; i++) {
    const raw = lines[i]
    if (/^\S/.test(raw)) break // next top-level key (metadata: / details:)
    if (!raw.trim()) continue
    const indent = raw.match(/^\s*/)[0].length
    const body = raw.trim()
    if (indent === 2 && /^-\s*/.test(body)) {
      if (!inDef) {
        inDef = true
        seenItem = true
      } else if (/^-\s*slug:/.test(body) && section !== 'examples') {
        break // second definition — keep the first
      }
    }
    if (!inDef) continue
    if (/^-?\s*slug:/.test(body)) { section = 'slug'; continue }
    if (/^name:/.test(body) && indent <= 4) { section = 'name'; defName = unquoteYaml(body.replace(/^name:/, '')); continue }
    if (/^english_alternatives:/.test(body)) {
      section = 'alts'
      const inline = body.replace(/^english_alternatives:/, '').trim()
      alts = inline ? unquoteYaml(inline) : ''
      continue
    }
    if (/^meaning:/.test(body)) { section = 'meaning'; meaning = unquoteYaml(body.replace(/^meaning:/, '')); continue }
    if (/^examples:/.test(body)) { section = 'examples'; continue }
    if (/^-\s*(sentence|type|translated|audio_url):/.test(body) || /^(sentence|type|translated|audio_url):/.test(body)) {
      const m = body.match(/^-?\s*(sentence|type|translated|audio_url):\s*(.*)$/)
      const k = m[1]
      const v = unquoteYaml(m[2] || '')
      if (section === 'examples') {
        if (/^-\s*/.test(body)) {
          if (k === 'sentence' || k === 'translated') {
            if (exampleSentence || exampleTranslated) pushExample()
          }
        }
        if (k === 'sentence') exampleSentence = v
        else if (k === 'translated') exampleTranslated = v
      }
      continue
    }
    // continuation lines (indented more than the key)
    if (section === 'alts' && indent >= 6) alts = `${alts} ${unquoteYaml(body)}`.trim()
    else if (section === 'meaning' && indent >= 6) meaning = `${meaning} ${unquoteYaml(body)}`.trim()
    else if (section === 'examples' && indent >= 8) {
      if (exampleSentence && !exampleTranslated && /translated/.test('')) { /* noop */ }
    }
  }
  if (section === 'examples') pushExample()
  // details: |- block at top-level
  const detIdx = lines.findIndex((l) => /^details:\s*\|?-?\s*$/.test(l))
  let details = ''
  if (detIdx >= 0) {
    const buf = []
    for (let i = detIdx + 1; i < lines.length; i++) {
      const l = lines[i]
      if (/^\S/.test(l) && !/^\s/.test(l)) break
      buf.push(l.replace(/^ {2}/, ''))
    }
    details = cleanKimchi(buf.join('\n'))
  }
  return { name, defName, alts, meaning, examples, details }
}

function kimchiSectionText(p, idx) {
  const head = `${idx + 1}. ${p.name} — ${p.defName || 'grammar'}${p.alts ? ` (${p.alts})` : ''}`
  const lines = [head]
  if (p.meaning) lines.push('', `Meaning: ${p.meaning}`)
  if (p.examples.length) {
    lines.push('', 'Examples:')
    for (const ex of p.examples.slice(0, 4)) {
      const ko = String(ex.ko || '').replace(/<f>(.*?)<\/f>/gs, '$1').replace(/<\/?[a-zA-Z][^>]*>/g, '')
      const en = String(ex.en || '').replace(/<f>(.*?)<\/f>/gs, '$1').replace(/<\/?[a-zA-Z][^>]*>/g, '')
      if (ko) lines.push(`• ${ko}${en ? ` — ${en}` : ''}`)
    }
  }
  if (p.details) {
    // keep the sections of details but cap length for a readable page
    const cleaned = p.details.replace(/\[(.*?)\]\((.*?)\)/g, '$1').replace(/<[^>]+>/g, '')
    lines.push('', cleaned.slice(0, 3200))
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

function buildKimchiBook() {
  const dir = join(SRC, 'kimchi-grammar')
  if (!existsSync(join(dir, 'point'))) {
    mkdirSync(dirname(dir), { recursive: true })
    execFileSync('git', ['clone', '--depth', '1', 'https://github.com/Alaanor/kimchi-grammar.git', dir], { stdio: 'ignore' })
  }
  const license = existsSync(join(dir, 'LICENSE')) ? readFileSync(join(dir, 'LICENSE'), 'utf8') : ''
  if (!/Attribution 4\.0 International/.test(license)) throw new Error('Kimchi Grammar LICENSE is not CC BY 4.0 — refusing to seed')
  const parsed = []
  for (const pt of KIMCHI_POINTS) {
    const file = join(dir, 'point', pt.file)
    if (!existsSync(file)) { console.log(`  (Kimchi: ${pt.file} missing — skipped)`); continue }
    const y = parseKimchiYaml(readFileSync(file, 'utf8'))
    if (!y.name) { console.log(`  (Kimchi: ${pt.file} did not parse — skipped)`); continue }
    parsed.push({ ...pt, ...y })
  }
  if (parsed.length < 10) throw new Error(`Kimchi Grammar parsed only ${parsed.length} points`)
  const sections = parsed.map((p, idx) => ({
    title_ko: p.name,
    title_uz: '',
    title_en: `${p.name}${p.defName ? ` — ${p.defName}` : ''}`,
    content_ko: '',
    content_uz: '',
    content_en: kimchiSectionText(p, idx),
    intro_uz: '',
    intro_en: p.meaning || '',
  }))
  console.log(`  OER Kimchi Grammar: ${sections.length} grammar points`)
  return {
    id: 'oer-kimchi-grammar',
    slug: 'oer-kimchi-grammar',
    kind: 'oer',
    tier: 'A',
    access_mode: 'reader',
    source: 'kimchi',
    source_url: 'https://github.com/Alaanor/kimchi-grammar',
    source_id: 'kimchi-grammar',
    title_ko: 'Kimchi Grammar — 한국어 문법 (English)',
    title_uz: '',
    title_en: 'Korean Grammar Reference — Kimchi Grammar',
    author: 'Alaanor · Kimchi Grammar',
    description_uz: '',
    description_en: 'Clear English explanations of core Korean grammar points with examples — a curated selection from Kimchi Grammar (CC BY 4.0).',
    license_code: 'CC-BY-4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: 'Kimchi Grammar by Alaanor (github.com/Alaanor/kimchi-grammar), CC BY 4.0 — 16 grammar points reformatted for Iqra Reader; audio excluded.',
    license_evidence: 'https://github.com/Alaanor/kimchi-grammar — LICENSE file: Attribution 4.0 International (verified 2026-12-20)',
    verified_at: VERIFIED_AT,
    host_allowed: 1, derivatives_allowed: 1, translate_allowed: 1, ai_allowed: 1,
    level: 3, track: 'general', lang_mode: 'ko-en', lang_scope: 'en',
    cover_hue: 248, minutes: 30,
    glossary: [], questions: [],
    sections,
    word_count: words(sections.map((s) => s.content_en).join(' ')),
  }
}

/* ── 3 · Global Storybooks Korea (CC BY) ──────────────────────────────────── */

const GSB_STORIES = [
  {
    gs: '0087', id: 'oer-gsb-0087', level: 1, hue: 24, minutes: 6,
    title_ko: '나는 책 읽기를 좋아해요!', title_uz: 'Men kitob o‘qishni yaxshi ko‘raman!', title_en: 'I Like to Read!',
    author: 'Letta Machoga · Wiehan de Jager · Michelle Kim',
    credit: 'Written by Letta Machoga, illustrated by Wiehan de Jager, translated by Michelle Kim',
    desc_uz: "Kichkina bola o‘z kitobini kimga o‘qib berishni o‘ylaydi. Juda oson koreyscha rasmli hikoya.",
    desc_en: 'A little child wonders who to read to. A very easy Korean picture story.',
    glossary: [
      { ko: '읽기', uz: 'o‘qish', en: 'reading', ro: 'ilggi' },
      { ko: '동생', uz: 'kichik aka-uka yoki opa-singil', en: 'younger sibling', ro: 'dongsaeng' },
      { ko: '바빠요', uz: 'band', en: 'busy', ro: 'bappayo' },
      { ko: '읽어주다', uz: 'ovoz chiqarib o‘qib bermoq', en: 'to read aloud to someone', ro: 'ilgeojuda' },
    ],
    intros: [
      { uz: "Bola kitob o‘qishni yaxshi ko‘radi.", en: 'The child loves reading.' },
      { uz: "U kimga o‘qib berishni o‘ylaydi.", en: 'She wonders who to read to.' },
      { uz: "Ukasi uxlab yotibdi.", en: 'The younger sibling is asleep.' },
      { uz: "Oyisi va buvisi band.", en: 'Mom and grandma are busy.' },
      { uz: "Dadasi va bobosi ham band.", en: 'Dad and grandpa are busy too.' },
      { uz: "Endi kimga o‘qib berish kerak?", en: 'Who can she read to now?' },
      { uz: "O‘zi o‘qishga qaror qiladi.", en: 'She decides to read to herself.' },
    ],
  },
  {
    gs: '0156', id: 'oer-gsb-0156', level: 1, hue: 150, minutes: 5,
    title_ko: '배고픈 악어', title_uz: 'Qorni och timsoh', title_en: 'The Hungry Crocodile',
    author: 'Christian G · Wiehan de Jager · Michelle Kim',
    credit: 'Written by Christian G, illustrated by Wiehan de Jager, translated by Michelle Kim',
    desc_uz: "Judayam qorni och timsoh haqidagi qisqa va oson koreyscha hikoya.",
    desc_en: 'A short, easy Korean story about a very hungry crocodile.',
    glossary: [
      { ko: '악어', uz: 'timsoh', en: 'crocodile', ro: 'ageo' },
      { ko: '배고픈', uz: 'qorni och', en: 'hungry', ro: 'baegopeun' },
      { ko: '느리게', uz: 'sekin', en: 'slowly', ro: 'neurige' },
      { ko: '소리없이', uz: 'ovozsiz, shovqinsiz', en: 'silently', ro: 'sorieopsi' },
      { ko: '행복했어요', uz: 'baxtli edi', en: 'was happy', ro: 'haengbokhaesseoyo' },
    ],
    intros: [
      { uz: "Bir vaqtlar juda qorni och timsoh yashagan.", en: 'Once there was a very hungry crocodile.' },
      { uz: "Timsoh ovqatni sekin va jimgina qidiradi.", en: 'The crocodile looks for food slowly and silently.' },
      { uz: "Qop! Timsoh tishlab oldi!", en: 'Snap! The crocodile bites!' },
      { uz: "Shundan keyin timsoh och qolmadi va xursand bo‘ldi.", en: 'After that the crocodile was no longer hungry and was happy.' },
      { uz: "Toki yana qorni ochmaguncha.", en: 'Until it got hungry again.' },
    ],
  },
]

async function buildGsbBooks() {
  const books = []
  for (const s of GSB_STORIES) {
    const html = await cached(join('gs', `${s.gs}.html`), async (path) => {
      mkdirSync(dirname(path), { recursive: true })
      const text = await fetchText(`https://global-asp.github.io/storybooks-korea/stories/ko/${s.gs}/`)
      writeFileSync(path, text)
      return text
    })
    if (!/creativecommons\.org\/licenses\/by\//.test(html)) throw new Error(`GSB ${s.gs}: CC BY licence not seen on the page`)
    let lines = []
    const defBlocks = [...html.matchAll(/level1-txt\s+def[^>]*>\s*<h3>\s*([\s\S]*?)\s*<\/h3>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim(),
    )
    lines = defBlocks
    if (!lines.length) {
      const blocks = [...html.matchAll(/class="column[^"]*(?:level1-txt|level2-txt)[^"]*"[^>]*>([\s\S]*?)<\/div>/g)].map((m) =>
        m[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim(),
      )
      for (const b of blocks) if (b && (b !== lines[lines.length - 1]) && !lines.includes(b)) lines.push(b)
    }
    if (lines.length < 4) throw new Error(`GSB ${s.gs}: could not extract story lines (${lines.length})`)
    const pageUrl = `https://global-asp.github.io/storybooks-korea/stories/ko/${s.gs}/`
    const sections = lines.map((line, idx) => ({
      title_ko: `${idx + 1}`, title_uz: `${idx + 1}-sahifa`, title_en: `Page ${idx + 1}`,
      content_ko: line, content_uz: '', content_en: '',
      intro_uz: s.intros[idx]?.uz || '', intro_en: s.intros[idx]?.en || '',
    }))
    const fullText = lines.join(' ')
    books.push({
      id: s.id, slug: s.id, kind: 'story', tier: 'A', access_mode: 'reader',
      source: 'gsf', source_url: pageUrl, source_id: `gsb-${s.gs}`,
      title_ko: s.title_ko, title_uz: s.title_uz, title_en: s.title_en, author: s.author,
      description_uz: s.desc_uz, description_en: s.desc_en,
      license_code: 'CC-BY-4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      attribution: `"${s.title_ko}" — ${s.credit}. Storybooks Korea (global-asp.github.io/storybooks-korea) / African Storybook, CC BY 4.0. Reformatted for Iqra Reader; audio excluded.`,
      license_evidence: `${pageUrl} — page licence: Creative Commons Attribution (verified 2026-12-20)`,
      verified_at: VERIFIED_AT,
      host_allowed: 1, derivatives_allowed: 1, translate_allowed: 1, ai_allowed: 1,
      level: s.level, track: 'general', lang_mode: 'ko-only', lang_scope: 'both',
      cover_hue: s.hue, minutes: s.minutes,
      glossary: s.glossary, questions: [],
      sections,
      word_count: words(fullText),
    })
    console.log(`  OER GSB ${s.gs}: ${lines.length} pages`)
  }
  return books
}

/* ── 4 · link-only official textbooks (Tier C, host_allowed = 0) ───────────── */

function linkRow(o) {
  return {
    id: o.id, slug: o.id, kind: o.kind || 'link', tier: 'C', access_mode: 'link',
    source: o.source || 'kogl4', source_url: o.external_url, source_id: o.source_id || '',
    title_ko: o.title_ko, title_uz: o.title_uz || '', title_en: o.title_en || '',
    author: o.author || '',
    description_uz: o.description_uz || '', description_en: o.description_en || '',
    license_code: o.license_code, license_url: o.license_url || '',
    attribution: o.attribution || '', license_evidence: o.license_evidence || '',
    verified_at: VERIFIED_AT,
    host_allowed: 0, derivatives_allowed: 0, translate_allowed: 0, ai_allowed: 0,
    level: o.level ?? 1, track: o.track || 'general', lang_mode: o.lang_mode || 'ko-only',
    lang_scope: o.lang_scope || 'both',
    cover_hue: o.cover_hue ?? 210, minutes: 0,
    external_url: o.external_url, requires_login: o.requires_login ? 1 : 0,
    glossary: [], questions: [], sections: [],
    word_count: 0, sort_order: o.sort_order ?? 0,
  }
}

const LINK_ROWS = [
  // ── Uzbek-scope official Uzbek editions ──
  linkRow({
    id: 'link-ksif-conversation-uz', title_ko: '세종한국어 회화 익힘책 (우즈베크어판) 1-1~4-2',
    title_uz: 'Sejong Koreys tili suhbat daftari (o‘zbekcha nashr)',
    author: '세종학당재단 (King Sejong Institute Foundation)',
    description_uz: "Nuri-Sejonghakdangdagi rasmiy bepul nashr: o‘zbek tilidagi izohlar bilan suhbat mashqlari. Saytda bepul ro‘yxatdan o‘tish kerak.",
    external_url: 'https://nuri.iksi.or.kr', requires_login: 1, license_code: 'KOGL-4', source: 'kogl4', lang_scope: 'uz', level: 1, track: 'general', cover_hue: 196,
    attribution: '세종학당재단 누리-세종학당 — 공공누리 제4유형 (출처표시·상업적 이용 및 2차적 저작물 작성 금지)',
    license_url: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020',
    license_evidence: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020 — KSIF 공공저작물 저작권 정책 (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-ksif-work-uz', title_ko: '농업·어업 근로자를 위한 쉬운 한국어 (우즈베크어판)',
    title_uz: 'Qishloq xo‘jaligi va baliqchilik ishchilari uchun oson koreys tili (o‘zbekcha nashr)',
    author: '세종학당재단 (King Sejong Institute Foundation)',
    description_uz: "Ish joyida kerak bo‘ladigan kundalik koreys tili — o‘zbek tilida izohlar bilan. Nuri-Sejonghakdangda bepul, ro‘yxatdan o‘tish kerak.",
    external_url: 'https://nuri.iksi.or.kr', requires_login: 1, license_code: 'KOGL-4', source: 'kogl4', lang_scope: 'uz', level: 2, track: 'kiip', cover_hue: 138,
    attribution: '세종학당재단 누리-세종학당 — 공공누리 제4유형',
    license_url: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020',
    license_evidence: 'https://www.ksif.or.kr/cop/bbs/selectBoardArticle.do?bbsId=BBSMSTR_000000000071&nttId=9220000006027 (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-eps-uz-1', title_ko: '우즈베키스탄인을 위한 한국어 1 (EPS-TOPIK)',
    title_uz: 'O‘zbekistonliklar uchun koreys tili 1 (EPS-TOPIK)',
    author: '한국산업인력공단 (HRD Korea)',
    description_uz: "EPS-TOPIK imtihoniga tayyorlanish uchun rasmiy o‘quv qo‘llanma. HRD Korea saytida bepul e-kitob sifatida o‘qiladi.",
    external_url: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko', requires_login: 0, license_code: 'ARR', source: 'hrd', lang_scope: 'uz', level: 1, track: 'kiip', cover_hue: 32,
    attribution: '한국산업인력공단 EPS-TOPIK 자가학습용 보조교재 — 공식 사이트에서만 열람 (재배포·변형 금지)',
    license_evidence: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko — no KOGL mark; "all rights reserved" footer (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-eps-uz-2', title_ko: '우즈베키스탄인을 위한 한국어 2 (EPS-TOPIK)',
    title_uz: 'O‘zbekistonliklar uchun koreys tili 2 (EPS-TOPIK)',
    author: '한국산업인력공단 (HRD Korea)',
    description_uz: "EPS-TOPIK bo‘yicha o‘zbek tilidagi ikkinchi rasmiy qo‘llanma — HRD Korea saytida bepul.",
    external_url: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko', requires_login: 0, license_code: 'ARR', source: 'hrd', lang_scope: 'uz', level: 2, track: 'kiip', cover_hue: 32,
    attribution: '한국산업인력공단 EPS-TOPIK 자가학습용 보조교재 — 공식 사이트에서만 열람',
    license_evidence: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-socinet-kiip', title_ko: '사회통합프로그램(KIIP) — 사회통합정보망',
    title_uz: 'KIIP (Ijtimoiy integratsiya dasturi) — rasmiy portal',
    title_en: 'KIIP (Social Integration Program) — official portal',
    author: '법무부 (Ministry of Justice)',
    description_uz: "KIIP darajalari, imtihon jadvali va ro‘yxatdan o‘tish bo‘yicha rasmiy ma’lumot.",
    description_en: 'Official information on KIIP levels, exam schedule and registration.',
    external_url: 'https://www.socinet.go.kr', requires_login: 0, license_code: 'ARR', source: 'socinet', lang_scope: 'both', level: 1, track: 'kiip', cover_hue: 206,
    attribution: '사회통합정보망 (법무부) — official portal link only',
    license_evidence: 'https://www.socinet.go.kr — footer "ALL RIGHTS RESERVED" (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-kcenter-kiip', title_ko: '사회통합프로그램(KIIP) 한국어와 한국문화 — 한국어교수학습샘터',
    title_uz: 'KIIP «Koreys tili va koreys madaniyati» darsliklari — rasmiy sayt',
    title_en: 'KIIP “Korean Language and Culture” textbooks — official site',
    author: '국립국어원 (National Institute of Korean Language)',
    description_uz: "KIIP rasmiy darsliklari (기초, 초급 1–2, 중급 1–2) rasmiy saytda bepul o‘qiladi. Saytda ro‘yxatdan o‘tish kerak; litsenziya faqat havola bilan ko‘rsatiladi.",
    description_en: 'Official KIIP textbooks (Basic, Beginner 1–2, Intermediate 1–2) free on the official site. Login required; KOGL Type 4 — link only.',
    external_url: 'https://kcenter.korean.go.kr', requires_login: 1, license_code: 'KOGL-4', source: 'kogl4', lang_scope: 'both', level: 2, track: 'kiip', cover_hue: 206,
    attribution: '국립국어원 한국어교수학습샘터 — 공공누리 제4유형 추정(개별 도서 배지 확인 필요), 링크만 제공',
    license_url: 'https://korean.go.kr/front/page/pageView.do?mn_id=105&page_id=P000189',
    license_evidence: 'https://klp.korean.go.kr/kcenter/teaching/dmstc/settler.do — in-print titles stay KOGL Type 4 per Feb 2026 policy (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-nuri-sejonghakdang', title_ko: '누리-세종학당 — 온라인 한국어 학습',
    title_uz: 'Nuri-Sejonghakdang — onlayn koreys tili platformasi',
    title_en: 'Nuri-Sejonghakdang — online Korean learning',
    author: '세종학당재단 (King Sejong Institute Foundation)',
    description_uz: "Sejong Koreys tili darsliklari, video darslar va mashqlar — rasmiy bepul platforma (ro‘yxatdan o‘tish kerak).",
    description_en: 'Sejong Korean textbooks, video lessons and exercises — the official free platform (login required).',
    external_url: 'https://nuri.iksi.or.kr', requires_login: 1, license_code: 'KOGL-4', source: 'kogl4', lang_scope: 'both', level: 1, track: 'general', cover_hue: 196,
    attribution: '세종학당재단 누리-세종학당 — 공공누리 제4유형, 공식 사이트 링크만 제공',
    license_url: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020',
    license_evidence: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020 (verified 2026-12-20)',
  }),
  // ── English-scope official / OER link rows ──
  linkRow({
    id: 'link-ksif-textbook-en', title_ko: '세종한국어 1A–4B (English edition)',
    title_en: 'Sejong Korean 1A–4B (English edition)',
    author: 'King Sejong Institute Foundation',
    description_en: 'Official King Sejong Institute coursebooks with English notes, free on Nuri-Sejonghakdang (login required).',
    external_url: 'https://nuri.iksi.or.kr', requires_login: 1, license_code: 'KOGL-4', source: 'kogl4', lang_scope: 'en', level: 1, track: 'general', cover_hue: 196,
    attribution: 'King Sejong Institute Foundation — Nuri-Sejonghakdang, KOGL Type 4 (link only)',
    license_url: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020',
    license_evidence: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020 (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-ksif-work-en', title_ko: 'Easy Korean for Agricultural & Fisheries Workers (English edition)',
    title_en: 'Easy Korean for Agricultural & Fisheries Workers (English edition)',
    author: 'King Sejong Institute Foundation',
    description_en: 'Workplace Korean for agricultural and fisheries workers, English edition, on Nuri-Sejonghakdang (login required).',
    external_url: 'https://nuri.iksi.or.kr', requires_login: 1, license_code: 'KOGL-4', source: 'kogl4', lang_scope: 'en', level: 2, track: 'kiip', cover_hue: 138,
    attribution: 'King Sejong Institute Foundation — Nuri-Sejonghakdang, KOGL Type 4 (link only)',
    license_url: 'https://www.ksif.or.kr/com/cmm/EgovContentView.do?menuNo=90901020',
    license_evidence: 'https://www.ksif.or.kr/cop/bbs/selectBoardArticle.do?bbsId=BBSMSTR_000000000071&nttId=9220000006027 (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-eps-en-1', title_ko: 'Korean for English Speakers 1 (EPS-TOPIK)',
    title_en: 'Korean for English Speakers 1 (EPS-TOPIK)',
    author: 'HRD Korea (한국산업인력공단)',
    description_en: 'Official EPS-TOPIK self-study book for English speakers, free e-book on HRD Korea (link only).',
    external_url: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko', requires_login: 0, license_code: 'ARR', source: 'hrd', lang_scope: 'en', level: 1, track: 'kiip', cover_hue: 32,
    attribution: 'HRD Korea EPS-TOPIK self-study supplement — official site only (all rights reserved)',
    license_evidence: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-eps-en-2', title_ko: 'Korean for English Speakers 2 (EPS-TOPIK)',
    title_en: 'Korean for English Speakers 2 (EPS-TOPIK)',
    author: 'HRD Korea (한국산업인력공단)',
    description_en: 'Second EPS-TOPIK self-study book for English speakers, free e-book on HRD Korea (link only).',
    external_url: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko', requires_login: 0, license_code: 'ARR', source: 'hrd', lang_scope: 'en', level: 2, track: 'kiip', cover_hue: 32,
    attribution: 'HRD Korea EPS-TOPIK self-study supplement — official site only',
    license_evidence: 'https://epstopik.hrdkorea.or.kr/epstopik/book/self/ebookIndex.do?lang=ko (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-iowa-beginning-1', title_ko: 'Beginning Korean 1 (University of Iowa, 2022)',
    title_en: 'Beginning Korean 1 (University of Iowa, 2022)',
    author: 'University of Iowa',
    description_en: 'Open university textbook — free to read online. CC BY-NC 4.0 (non-commercial), so Iqra links to it rather than hosting it.',
    external_url: 'https://open.umn.edu/opentextbooks/textbooks/1195', requires_login: 0, license_code: 'CC-BY-NC-4.0', source: 'oer', lang_scope: 'en', level: 1, track: 'general', cover_hue: 268,
    attribution: 'Beginning Korean 1, University of Iowa — CC BY-NC 4.0 (link only)',
    license_url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    license_evidence: 'https://open.umn.edu/opentextbooks/textbooks/1195 (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-iowa-intermediate-1', title_ko: 'Intermediate Korean 1 (University of Iowa, 2026)',
    title_en: 'Intermediate Korean 1 (University of Iowa, 2026)',
    author: 'University of Iowa',
    description_en: 'Open university textbook for intermediate learners — free to read online. CC BY-NC 4.0 (link only).',
    external_url: 'https://open.umn.edu/opentextbooks/textbooks/2148', requires_login: 0, license_code: 'CC-BY-NC-4.0', source: 'oer', lang_scope: 'en', level: 3, track: 'general', cover_hue: 268,
    attribution: 'Intermediate Korean 1, University of Iowa — CC BY-NC 4.0 (link only)',
    license_url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    license_evidence: 'https://open.umn.edu/opentextbooks/textbooks/2148 (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-psu-folktales', title_ko: 'Korean Through Folktales (Portland State University)',
    title_en: 'Korean Through Folktales (Portland State University)',
    author: 'Portland State University',
    description_en: 'Learn Korean through traditional folktales — free online textbook. CC BY-NC 4.0 (link only).',
    external_url: 'https://pdxscholar.library.pdx.edu/pdxopen/11/', requires_login: 0, license_code: 'CC-BY-NC-4.0', source: 'oer', lang_scope: 'en', level: 2, track: 'general', cover_hue: 14,
    attribution: 'Korean Through Folktales, Portland State University — CC BY-NC 4.0 (link only)',
    license_url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    license_evidence: 'https://pdxscholar.library.pdx.edu/pdxopen/11/ (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-boise-lets-chat', title_ko: "Let's Chat! Korean (Boise State University)",
    title_en: "Let's Chat! Korean (Boise State University)",
    author: 'Boise State University',
    description_en: 'Conversation-focused open Korean textbook — free to read online. CC BY-NC-SA 4.0 (link only).',
    external_url: 'https://boisestate.pressbooks.pub/pathwayskorean/', requires_login: 0, license_code: 'CC-BY-NC-SA-4.0', source: 'oer', lang_scope: 'en', level: 2, track: 'general', cover_hue: 200,
    attribution: "Let's Chat! Korean, Boise State University — CC BY-NC-SA 4.0 (link only)",
    license_url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    license_evidence: 'https://boisestate.pressbooks.pub/pathwayskorean/ (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-upenn-ysk', title_ko: 'You Speak Korean! Book 1 (University of Pennsylvania)',
    title_en: 'You Speak Korean! Book 1 (University of Pennsylvania)',
    author: 'University of Pennsylvania',
    description_en: 'Open Korean textbook — free online. CC BY-NC 4.0 (link only).',
    external_url: 'https://ysk.upenn.domains/ysk1/', requires_login: 0, license_code: 'CC-BY-NC-4.0', source: 'oer', lang_scope: 'en', level: 1, track: 'general', cover_hue: 222,
    attribution: 'You Speak Korean! Book 1, University of Pennsylvania — CC BY-NC 4.0 (link only)',
    license_url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    license_evidence: 'https://ysk.upenn.domains/ysk1/ (verified 2026-12-20)',
  }),
  linkRow({
    id: 'link-fsi-korean', title_ko: 'FSI Korean Basic Course, Vol. 1–2 (1968)',
    title_en: 'FSI Korean Basic Course, Vol. 1–2 (1968)',
    author: 'Foreign Service Institute (US Government)',
    description_en: 'US government Korean course (1968), public domain — free PDFs and audio on fsi-language-courses.org.',
    external_url: 'https://www.fsi-language-courses.org/fsi-korean-basic-course-original/', requires_login: 0, license_code: 'PD', source: 'fsi', lang_scope: 'en', level: 3, track: 'general', cover_hue: 170,
    attribution: 'FSI Korean Basic Course (1968), US Government work — public domain (link only)',
    license_evidence: 'https://www.fsi-language-courses.org/fsi-korean-basic-course-original/ — public domain (verified 2026-12-20)',
  }),
]

/* ── 5 · assemble + emit SQL ──────────────────────────────────────────────── */

function originalToBook(o) {
  return {
    id: o.id, slug: o.slug, kind: 'story', tier: 'E', access_mode: 'reader',
    source: 'iqra', source_url: '', source_id: '',
    title_ko: o.title_ko, title_uz: o.title_uz, title_en: o.title_en, author: o.author,
    description_uz: o.description_uz, description_en: o.description_en,
    license_code: 'IQRA', license_url: '', attribution: '© Iqra Originals — authored in-house for Iqra.',
    license_evidence: '', verified_at: VERIFIED_AT,
    host_allowed: 1, derivatives_allowed: 1, translate_allowed: 1, ai_allowed: 1,
    level: o.level, track: o.track, lang_mode: 'bilingual', lang_scope: 'both',
    cover_hue: o.cover_hue, minutes: o.minutes,
    glossary: o.glossary, questions: o.questions,
    sections: o.sections.map((s) => ({
      title_ko: s.title_ko, title_uz: s.title_uz, title_en: s.title_en,
      content_ko: s.content_ko, content_uz: '', content_en: '',
      intro_uz: s.intro_uz || '', intro_en: s.intro_en || '',
    })),
    word_count: words(o.sections.map((s) => s.content_ko).join(' ')),
  }
}

const BOOK_COLS = ['id', 'slug', 'kind', 'tier', 'access_mode', 'source', 'source_url', 'source_id', 'title_ko', 'title_uz', 'title_en', 'author', 'description_uz', 'description_en', 'license_code', 'license_url', 'attribution', 'license_evidence', 'verified_at', 'host_allowed', 'derivatives_allowed', 'translate_allowed', 'ai_allowed', 'level', 'track', 'lang_mode', 'lang_scope', 'word_count', 'minutes', 'section_count', 'cover_hue', 'content_key', 'external_url', 'requires_login', 'glossary_json', 'questions_json', 'status', 'sort_order', 'created_at', 'updated_at']
const SECTION_COLS = ['book_id', 'idx', 'title_ko', 'title_uz', 'title_en', 'content_ko', 'content_uz', 'content_en', 'intro_uz', 'intro_en', 'word_count', 'audio_key']

function emitSql(allBooks) {
  const lines = []
  lines.push(`-- Iqra Reader v21 — starter catalog seed (generated by scripts/reader-seed.mjs on ${VERIFIED_AT})`)
  lines.push('-- Safe to re-run: each seeded book is replaced, learner progress/highlights/notes are untouched.')
  lines.push('-- Apply:  cd worker && npx wrangler d1 execute kiip-uzbek-db --remote --file=seed/0018_reader_seed.sql')
  lines.push('')
  let sectionTotal = 0
  let sort = 0
  for (const b of allBooks) {
    sort += 10
    const sectionCount = b.access_mode === 'reader' ? b.sections.length : 0
    sectionTotal += sectionCount
    const values = {
      ...b,
      section_count: sectionCount,
      glossary_json: JSON.stringify(b.glossary || []),
      questions_json: JSON.stringify(b.questions || []),
      content_key: '',
      status: 'published',
      sort_order: sort,
      created_at: NOW,
      updated_at: NOW,
    }
    if (b.access_mode === 'reader') {
      lines.push(`DELETE FROM book_sections WHERE book_id = ${sql(b.id)};`)
      lines.push(`INSERT OR REPLACE INTO books (${BOOK_COLS.join(', ')}) VALUES (${BOOK_COLS.map((c) => sql(values[c])).join(', ')});`)
      b.sections.forEach((s, idx) => {
        const row = { book_id: b.id, idx, ...s, word_count: words(s.content_ko || s.content_en || ''), audio_key: '' }
        lines.push(`INSERT OR REPLACE INTO book_sections (${SECTION_COLS.join(', ')}) VALUES (${SECTION_COLS.map((c) => sql(row[c])).join(', ')});`)
      })
    } else {
      lines.push(`INSERT OR REPLACE INTO books (${BOOK_COLS.join(', ')}) VALUES (${BOOK_COLS.map((c) => sql(values[c])).join(', ')});`)
    }
    lines.push('')
  }
  return { text: lines.join('\n'), sectionTotal }
}

async function main() {
  console.log('Reading sources…')
  const pd = await buildPdBooks()
  const originals = ORIGINALS.map(originalToBook)
  const kimchi = buildKimchiBook()
  const gsb = await buildGsbBooks()
  const all = [...originals, ...pd, ...gsb, kimchi, ...LINK_ROWS]
  const { text, sectionTotal } = emitSql(all)
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, text + '\n')
  const hosted = all.filter((b) => b.access_mode === 'reader').length
  const links = all.filter((b) => b.access_mode === 'link').length
  console.log(`\nWrote ${OUT} (${(text.length / 1024).toFixed(0)} KB)`)
  console.log(`  books: ${all.length} (hosted ${hosted}, link-only ${links}) · sections: ${sectionTotal}`)
  console.log(`  by kind: originals ${originals.length} · PD ${pd.length} · GSB ${gsb.length} · Kimchi ${kimchi.sections.length} pts · links ${LINK_ROWS.length}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
