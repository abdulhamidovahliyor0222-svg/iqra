/**
 * The Reader's language law (blueprint §5).
 *
 *   - `pickLang(lang, ko, uz, en)` resolves content prose: English mode takes `en`, Uzbek mode takes
 *     `uz`; if that translation is missing it falls back to the KOREAN target text — never to the
 *     other interface language's prose.
 *   - `pickUi(lang, uz, en)` resolves chrome strings the code carries in both UI languages.
 *   - `hasUzbekProse` / `hasEnglishProse` are the leak guards used by the Library/Reader screens and
 *     by tests/v21-reader-check.mjs.
 */
import type { UiLang } from './store'

export const pickLang = (lang: UiLang, ko: string, uz: string, en: string): string =>
  lang === 'en' ? en || ko : uz || ko

export const pickUi = (lang: UiLang, uz: string, en: string): string => (lang === 'en' ? en : uz)

const UZ_DIACRITIC = /[ʻʼ]/
const UZ_PAIR = /\b(o|g)['‘ʻʼ]/i
const UZ_STRONG = /(uchun|kerak|kerakmi|bilan|emas|mumkin|yo['‘’ʻʼ]q|bo['‘’ʻʼ]ladi|qilish|yoki)\b/i
const UZ_WEAK = /\b(va|ham|juda|yana|deb|ekan|lekin|ammo|shu|men|sen|biz|siz|ular|bir|katta|kichik)(?!['‘’ʻʼ])\b/gi
const EN_STRONG = /\b(the|and|of|to|is|are|was|were|you|your|this|that|these|those|with|for|from|which|what|how|they|their|there|have|has|had|would|should|cannot)(?!['‘’ʻʼ])\b/gi

/** True when a string meant for English mode contains no Uzbek prose markers. */
export function hasUzbekProse(raw: string): boolean {
  const t = String(raw || '')
  if (!t.trim()) return false
  if (UZ_DIACRITIC.test(t) || UZ_PAIR.test(t)) return true
  if (UZ_STRONG.test(t)) return true
  return (t.match(UZ_WEAK) || []).length >= 2
}

/** True when a string meant for Uzbek mode reads as an English sentence rather than Uzbek. */
export function hasEnglishProse(raw: string): boolean {
  const t = String(raw || '')
  if (!t.trim()) return false
  if ((t.match(EN_STRONG) || []).length >= 1) return true
  return (t.match(/\b(it|its|be|been|can|will|or|but|not|as|by|on|at|in)(?!['‘’ʻʼ])\b/gi) || []).length >= 2
}

export type ReaderPaper = 'day' | 'sepia' | 'night'

/** Paper palettes for the Kindle-style reader (foreground, secondary, hairline, card). */
export const READER_PAPER: Record<ReaderPaper, { bg: string; ink: string; ink2: string; hairline: string; card: string; mark: number }> = {
  day: { bg: '#FAF8F5', ink: '#1C1B18', ink2: '#5C5750', hairline: 'rgba(28,27,24,0.10)', card: '#FFFEFB', mark: 1 },
  sepia: { bg: '#F4EBDD', ink: '#2A241B', ink2: '#5E5040', hairline: 'rgba(42,36,27,0.14)', card: '#FBF5EA', mark: 1 },
  night: { bg: '#12161F', ink: '#F1F4F8', ink2: '#A8B3C2', hairline: 'rgba(241,244,248,0.12)', card: '#1A202B', mark: 1.45 },
}

/** Four highlight colours (sage, gold, rose, sky) — rgba alpha raised in Night mode. */
export const HIGHLIGHT_COLORS: { key: 'sage' | 'gold' | 'rose' | 'sky'; rgb: string; uz: string; en: string }[] = [
  { key: 'sage', rgb: '30,111,115', uz: 'Yashil', en: 'Sage' },
  { key: 'gold', rgb: '201,162,39', uz: 'Oltin', en: 'Gold' },
  { key: 'rose', rgb: '182,54,48', uz: 'Pushti', en: 'Rose' },
  { key: 'sky', rgb: '47,111,176', uz: 'Havorang', en: 'Sky' },
]

export function highlightBackground(color: string, night: boolean): string {
  const c = HIGHLIGHT_COLORS.find((x) => x.key === color) ?? HIGHLIGHT_COLORS[0]
  const alpha = night ? 0.4 : c.key === 'sage' ? 0.26 : c.key === 'gold' ? 0.32 : 0.22
  return `rgba(${c.rgb},${alpha})`
}
