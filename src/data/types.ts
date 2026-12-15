// ── Shared content types (schema mirrors BLUEPRINT_v3 §4) ────────────────────

export type UnitId = `c1-${number}` | `c2-${number}`

export interface Video {
  unit: UnitId
  /** unit number as it appears in the textbook, e.g. "초급2 12과" */
  label: string
  title: string
  yt: string
  source: 'official'
}

export interface Word {
  id: string
  ko: string
  ro: string
  /** part of speech, KIIP-style tag */
  pos: string
  uz: string
  /** memory hook in Uzbek */
  mnemonic: string
  ko_ex: string
  uz_ex: string
  unit: UnitId
  /** 1 = easiest; maps to a Rasch difficulty b */
  level: 1 | 2 | 3
}

export interface GrammarDrill {
  id: string
  /** contrast set id — drives the diagnostic feedback */
  tag: ContrastTag
  /** sentence split around the slot */
  pre: string
  post: string
  answer: string
  tiles: string[]
  /** one line of Uzbek, shown on a correct answer */
  gloss_uz: string
  /** diagnostic rule in Uzbek, shown when a wrong tile is tapped */
  rule_uz: string
  unit: UnitId
}

export type ContrastTag =
  | 'loc_action'
  | 'loc_static'
  | 'direction'
  | 'object'
  | 'topic'
  | 'subject'
  | 'dative'
  | 'honorific_dative'
  | 'honorific_subject'
  | 'reason'
  | 'sequence'
  | 'means'
  | 'time'
  | 'range_start'
  | 'copula'

export interface WritingDrill {
  id: string
  /** 주관식 stem with two ___ blanks */
  stem_ko: string
  stem_uz: string
  /** accepted answers per blank (blank 1, blank 2); any variant in the list is correct */
  blanks: [string[], string[]]
  hint_uz: string
  unit: UnitId
}

export interface PassageSentence {
  ko: string
  uz: string
  evidence?: boolean
}

export interface PassageQuestion {
  q_ko: string
  q_uz: string
  options: string[]
  answer: number
}

export interface Passage {
  id: string
  title_ko: string
  title_uz: string
  unit: UnitId
  level: 2 | 3
  sentences: PassageSentence[]
  questions: PassageQuestion[]
  source: string
}

export interface TrapCard {
  id: string
  topic: string
  claim_ko: string
  claim_uz: string
  /** the word that makes the claim a half-truth */
  pivot_ko: string
  is_true: boolean
  rule_uz: string
  contrast_uz: string
  /** the same topic said the other way round — re-queued after a fall */
  inverted_ko: string
  inverted_uz: string
  /** true/false of the inverted claim */
  inverted_is_true: boolean
}

export interface SpeakingPrompt {
  id: string
  kind: 'read' | 'follow'
  label_ko: string
  label_uz: string
  prompt_ko: string
  prompt_uz: string
  /** the read-aloud text, or the follow-up questions */
  lines: string[]
  points: number
}

export type ExamSection = '어휘' | '문법' | '읽기' | '한국사회' | '한국문화' | '법·제도' | '쓰기'

export interface ExamItem {
  id: string
  section: ExamSection
  /** optional reading box above the stem */
  box_ko?: string
  stem_ko: string
  options?: string[]
  answer?: number
  /** for 쓰기 items: accepted answers */
  blanks?: string[][]
  points: number
  /** Rasch difficulty on the θ scale */
  b: number
  explain_uz: string
}

/** One full written paper of the KIIP exam, with the official 75-point split. */
export interface ExamSet {
  id: 'set1' | 'set2'
  /** 1-variant / 2-variant */
  no: 1 | 2
  label_ko: string
  label_uz: string
  /** the stage it prepares for, e.g. «2 → 3» */
  stage: string
  blurb_uz: string
  /** composition line shown on the intro card */
  composition_uz: string
  items: ExamItem[]
}

/** A 구술 interview: 5-point read-aloud + 4 questions × 5 points. */
export interface OralQuestion {
  id: string
  q_ko: string
  q_uz: string
  /** what the examiner listens for, in Uzbek */
  tip_uz: string
  /** a full model answer in Korean */
  model_ko: string
  /** the same model answer explained in one Uzbek line */
  model_uz: string
}

export interface OralSet {
  id: 'oralA' | 'oralB'
  /** which written paper it pairs with */
  pair: 'set1' | 'set2'
  label_ko: string
  label_uz: string
  topic_uz: string
  read_ko: string
  read_uz: string
  /** seconds allowed for the read-aloud */
  readSeconds: number
  questions: OralQuestion[]
}

/** A printed reference sheet: Korean terms on the left, Uzbek on the right. */
export interface MaterialRow {
  ko: string
  uz: string
}

export interface Material {
  id: string
  tag_ko: string
  title_ko: string
  title_uz: string
  intro_uz: string
  rows: MaterialRow[]
  note_uz: string
}
