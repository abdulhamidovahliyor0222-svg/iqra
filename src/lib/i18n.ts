/**
 * The Oʻzbekcha / English interface layer.
 *
 * Iqra was written in Uzbek, screen by screen, so the English interface is produced by one
 * dictionary that maps every Uzbek phrase the app can render to its English text. Two things read it:
 *
 *   1. `t()` / `pick()` for code written with both languages in hand (new screens, AI prompts).
 *   2. `startI18n()` — a renderer-level pass that walks the mounted DOM and swaps text nodes and
 *      `placeholder` / `aria-label` / `title` / `alt` attributes through the same dictionary. Every
 *      screen therefore follows the switch without each of ~30 components being rewritten, and a
 *      string that reaches the screen later (a toast, a modal, an answer from the server) is caught
 *      by the MutationObserver as it appears.
 *
 * The pass never guesses: a string that is not in the dictionary is left exactly as it is, which is
 * what keeps Korean learning content Korean. `scripts/i18n-leaks.py` opens every screen in English
 * and reports whatever is still Uzbek, so the dictionary is checked against the real screens.
 */
import { actions, getState, subscribeState, useApp, type UiLang } from './store'
import { EN_PATTERNS, EN_PHRASES } from '../data/en'

let current: UiLang = getState().uiLang

/** Uzbek is typed with several apostrophes; the dictionary and the DOM must agree on one. */
const norm = (s: string): string =>
  s
    .replace(/[\u2018\u2019\u02BB\u02BC\u0060\u00B4\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

const PHRASES: Record<string, string> = (() => {
  const out: Record<string, string> = {}
  for (const [uz, en] of Object.entries(EN_PHRASES)) out[norm(uz)] = en
  return out
})()

const PATTERNS: [RegExp, string][] = EN_PATTERNS.map(([source, en]) => [new RegExp(source, 'i'), en])

/** The English for one rendered string, or null when the dictionary has nothing to say about it. */
export function translateText(raw: string): string | null {
  const key = norm(raw)
  if (!key) return null
  const hit = PHRASES[key]
  if (hit) return hit
  if (!/[A-Za-z]/.test(key)) return null
  for (const [re, out] of PATTERNS) {
    const m = key.match(re)
    if (m) return out.replace(/\$(\d+)/g, (_, i: string) => m[Number(i)] ?? '').replace(/\s+/g, ' ').trim()
  }
  return null
}

/** The current interface language. */
export const currentLang = (): UiLang => current

/** One phrase in the active interface language. */
export const t = (uz: string): string => (current === 'en' ? translateText(uz) ?? uz : uz)

/** The right one of two strings for a piece of content the code carries in both languages. */
export const pick = (uz: string, en: string): string => (current === 'en' ? en : uz)

/** React hook: re-renders the caller when the interface language changes. */
export function useUiLang(): UiLang {
  return useApp().uiLang
}

/** React hook: `t` bound to the store, so an explicit call re-renders with the switch. */
export function useT(): (uz: string) => string {
  const lang = useApp().uiLang
  return (uz: string) => (lang === 'en' ? translateText(uz) ?? uz : uz)
}

export function setUiLang(lang: UiLang): void {
  actions.setUiLang(lang)
}

/* ── the DOM pass ────────────────────────────────────────────────────────── */

type Rec = { src: string; out: string; lang: UiLang }

const textRecs = new WeakMap<Text, Rec>()
const attrRecs = new WeakMap<Element, Map<string, Rec>>()
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt']

function paintText(node: Text): void {
  const now = node.nodeValue ?? ''
  const rec = textRecs.get(node)
  // `out` is what this pass wrote. A record from the other language tells us nothing about this one,
  // so it is repainted: at load the app records Uzbek for every node, and the switch must not treat
  // that as «already done».
  if (rec && rec.lang === current && now === rec.out) return
  const src = rec && now === rec.out ? rec.src : now
  const trimmed = src.trim()
  if (!trimmed) return
  const out = current === 'en' ? translateText(trimmed) : trimmed
  const next = out === null ? src : src.replace(trimmed, out)
  textRecs.set(node, { src, out: next, lang: current })
  if (next !== now) node.nodeValue = next
}

function paintAttrs(el: Element): void {
  let recs = attrRecs.get(el)
  for (const name of ATTRS) {
    const now = el.getAttribute(name)
    if (!now || !now.trim()) continue
    if (!recs) {
      recs = new Map()
      attrRecs.set(el, recs)
    }
    const rec = recs.get(name)
    if (rec && rec.lang === current && now === rec.out) continue
    const src = rec && now === rec.out ? rec.src : now
    const translated = current === 'en' ? translateText(src.trim()) : src.trim()
    const next = translated === null ? src : translated
    recs.set(name, { src, out: next, lang: current })
    if (next !== now) el.setAttribute(name, next)
  }
}

function walk(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    paintText(root as Text)
    return
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
  if (root.nodeType === Node.ELEMENT_NODE) paintAttrs(root as Element)
  const doc = root.ownerDocument ?? document
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let node = walker.nextNode()
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) paintText(node as Text)
    else paintAttrs(node as Element)
    node = walker.nextNode()
  }
}

/** Put every painted node back to the text React rendered, then repaint for the new language. */
function repaintAll(): void {
  const body = document.body
  if (!body) return
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const text = node as Text
    const rec = textRecs.get(text)
    if (rec && rec.lang !== current && (text.nodeValue ?? '') === rec.out && rec.src !== rec.out) text.nodeValue = rec.src
    node = walker.nextNode()
  }
  walk(body)
  try {
    document.title = translateText(document.title) ?? document.title
  } catch {
    /* no title to translate */
  }
}

let scheduled = 0
let observer: MutationObserver | null = null
/** Records waiting for the next animation frame — never dropped, or a burst of React updates would
 *  leave half a screen untranslated. */
const queue: MutationRecord[] = []

function flush(mutations: MutationRecord[]): void {
  for (const m of mutations) {
    if (m.type === 'characterData') {
      if (m.target.nodeType === Node.TEXT_NODE) paintText(m.target as Text)
    } else if (m.type === 'attributes') {
      if (m.target.nodeType === Node.ELEMENT_NODE) paintAttrs(m.target as Element)
    } else {
      for (const node of Array.from(m.addedNodes)) walk(node)
    }
  }
}

function schedule(mutations: MutationRecord[]): void {
  if (current !== 'en') return
  queue.push(...mutations)
  if (scheduled) return
  scheduled = requestAnimationFrame(() => {
    scheduled = 0
    const batch = queue.splice(0, queue.length)
    flush(batch)
  })
}

/**
 * Start following the interface language: one initial pass, then a MutationObserver for everything
 * that appears afterwards. Safe to call once from `main.tsx`.
 */
export function startI18n(): void {
  current = getState().uiLang
  if (typeof document !== 'undefined') {
    if (!observer) {
      observer = new MutationObserver(schedule)
      observer.observe(document.documentElement, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTRS,
      })
    }
    repaintAll()
  }
  // Screens rendered after this call (React mounts immediately after) are caught by the observer;
  // one late full pass also covers anything the first paint missed.
  window.setTimeout(() => repaintAll(), 60)
  window.setTimeout(() => repaintAll(), 400)
  subscribeState(() => {
    const next = getState().uiLang
    if (next === current) return
    current = next
    repaintAll()
  })
}

