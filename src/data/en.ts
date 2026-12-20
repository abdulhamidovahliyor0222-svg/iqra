/**
 * The Oʻzbekcha → English dictionary behind the interface switch.
 *
 * Keys are the Uzbek text exactly as the app renders it (`lib/i18n.ts` normalises the apostrophe
 * family, so ‘ ’ ʻ ʼ all match '). Korean learning content is never a key: it stays Korean in both
 * languages. Everything is grouped by where it appears, so a new string is added next to its screen.
 *
 * `EN_PATTERNS` covers text the app builds at runtime — counters, day numbers, scores — as
 * [regular expression source, replacement with $1…$n].
 */
import { UI_EN } from './en/ui'
import { SCREEN_EN } from './en/screens'
import { SCREEN2_EN } from './en/screens2'
import { LEGAL_EN, EDITORIAL_EN } from './en/legal'
import { CONTENT_EN } from './en/content'
import { VOCAB_EN } from './en/vocab'
import { GRAMMAR_EN } from './en/grammar'
import { EXAM_EN } from './en/exam'
import { ORAL_EN } from './en/oral'
import { PASSAGE_EN } from './en/passages'
import { HERITAGE_EN } from './en/heritage'
import { APP_EN } from './en/app'
import { STUDY_EN } from './en/study'
import { EXAM2_EN } from './en/exam2'
import { SHORT_EN } from './en/short'
import { V14_EN } from './en/v14'
import { READER_EN } from './en/reader'

const ALL: [string, string][] = [
  ...UI_EN,
  ...SCREEN_EN,
  ...SCREEN2_EN,
  ...LEGAL_EN,
  ...EDITORIAL_EN,
  ...SHORT_EN,
  ...CONTENT_EN,
  ...VOCAB_EN,
  ...GRAMMAR_EN,
  ...EXAM_EN,
  ...ORAL_EN,
  ...PASSAGE_EN,
  ...HERITAGE_EN,
  ...APP_EN,
  ...STUDY_EN,
  ...EXAM2_EN,
  ...V14_EN,
  ...READER_EN,
]

export const EN_PHRASES: Record<string, string> = Object.fromEntries(ALL)

export const EN_PATTERNS: [string, string][] = [
  /** day counter on Bugun: «12-kun» */
  ['^(\\d+)-kun$', 'Day $1'],
  ['^(\\d+)-kunlik$', '$1-day'],
  ['^(\\d+) daq\\.$', '$1 min'],
  ['^(\\d+) daqiqa$', '$1 minutes'],
  ['^(\\d+) soniya$', '$1 seconds'],
  ['^(\\d+) ta$', '$1'],
  ['^(\\d+) ta (.+)$', '$1 $2'],
  ['^(\\d+)/(\\d+)$', '$1/$2'],
  ['^(\\d+) — (.+)$', '$1 — $2'],
  ['^(\\d+) kun ketma-ket$', '$1 days in a row'],
  ['^(\\d+) kun ketma-ket!$', '$1 days in a row!'],
  ['^(\\d+) kun$', '$1 days'],
  ['^(\\d+) oy$', '$1 months'],
  ['^(\\d+) yil$', '$1 years'],
  ['^(\\d+) ball$', '$1 points'],
  ['^(\\d+) ballik$', '$1-point'],
  ['^(\\d+)-bosqich$', 'stage $1'],
  ['^ta (.+)$', '$1'],
  ['^· (.+)$', '· $1'],
]
