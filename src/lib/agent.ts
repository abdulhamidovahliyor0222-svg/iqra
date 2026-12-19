import { actions, dayNumber, dueCards, getState, streakDays, today } from './store'
import { planOf } from './plans'
import { forecast } from './score'
import { UNIT_LABEL, videoFor } from '../data/videos'
import { WORDS } from '../data/vocab'
import type { AgentAction, GuideQuizItem } from './api'

/**
 * The agent's eyes: a compact, honest picture of what the learner is looking at
 * and what the app really holds right now. Nothing that is not in the app.
 */
export function buildAppContext(screen: string, active?: { unit?: string; videoTitle?: string }) {
  const s = getState()
  const plan = planOf(s.tier, s.track)
  const rec = today(s)
  const fc = forecast(s.responses)
  const lastExam = s.exams[s.exams.length - 1]
  const lastOral = s.orals[s.orals.length - 1]
  const unit = active?.unit ?? 'c2-9'
  const video = videoFor(unit as never)

  return {
    screen,
    day: dayNumber(s),
    streak: streakDays(s),
    tier: s.tier,
    tierMinutes: plan.minutes,
    checklist: {
      done: rec.done,
      total: plan.steps.length,
      steps: plan.steps.map((st) => st.id),
    },
    srs: {
      due: dueCards(s).length,
      total: Object.keys(s.srs).length,
      deck: WORDS.length + Object.keys(s.custom).length,
      customCards: Object.keys(s.custom).length,
    },
    mistakes: s.mistakes.slice(0, 6).map((m) => ({
      title_ko: m.title_ko,
      answer_ko: m.answer_ko,
      note_uz: m.note_uz,
      count: m.count,
      kind: m.kind,
    })),
    exams: { count: s.exams.length, last: lastExam ? lastExam.score : null, lastSet: lastExam?.setId ?? null },
    orals: { count: s.orals.length, last: lastOral ? lastOral.total : null },
    forecast: { center: fc.center, lo: fc.lo, hi: fc.hi, answers: fc.n },
    activeUnit: { id: unit, label: UNIT_LABEL[unit as never] ?? '', title: active?.videoTitle ?? video?.title ?? '' },
    script: s.script,
  }
}

export interface AppliedAction {
  label: string
  kind: AgentAction['type']
}

/** Apply what the agent asked for, at once, in the same store the screens read. */
export function applyAgentActions(list: AgentAction[] | undefined): { applied: AppliedAction[]; quiz?: GuideQuizItem[] } {
  const applied: AppliedAction[] = []
  let quiz: GuideQuizItem[] | undefined
  const s = getState()
  const plan = planOf(s.tier, s.track)

  for (const action of list ?? []) {
    switch (action.type) {
      case 'create_flashcard': {
        if (!action.ko || !action.uz) break
        const id = actions.addCustomWord({
          ko: action.ko,
          ro: action.ro,
          uz: action.uz,
          example_ko: action.example_ko,
          example_uz: action.example_uz,
          unit: s.custom ? undefined : undefined,
        })
        if (id) applied.push({ kind: action.type, label: `Kartochka: ${action.ko}` })
        break
      }
      case 'add_to_mistakes': {
        if (!action.title_ko) break
        actions.addMistake({
          id: `ai-${action.title_ko}`,
          kind: (['grammar', 'exam', 'culture', 'word'].includes(String(action.kind)) ? action.kind : 'grammar') as
            | 'grammar'
            | 'exam'
            | 'culture'
            | 'word',
          title_ko: action.title_ko,
          answer_ko: action.answer_ko ?? '',
          note_uz: action.note_uz ?? '',
        })
        applied.push({ kind: action.type, label: `Xatolarga: ${action.title_ko}` })
        break
      }
      case 'toggle_checklist': {
        const step = plan.steps.find((st) => st.id === action.step_id)
        if (!step) break
        actions.setChecklist(step.id, action.done !== false, plan.minutes)
        applied.push({
          kind: action.type,
          label: action.done !== false ? `Bajarildi: ${step.title}` : `Ochirildi: ${step.title}`,
        })
        break
      }
      case 'set_tier': {
        const tier = action.tier as 'core' | 'standard' | 'full'
        if (!['core', 'standard', 'full'].includes(tier)) break
        actions.setTier(tier)
        const label = tier === 'core' ? 'Asosiy' : tier === 'standard' ? 'Standart' : "To'liq"
        applied.push({ kind: action.type, label: `Reja: ${label}` })
        break
      }
      case 'create_mini_quiz': {
        if (action.questions && action.questions.length > 0) {
          quiz = action.questions
          applied.push({ kind: action.type, label: `Mini test: ${action.questions.length} savol` })
        }
        break
      }
      default:
        break
    }
  }
  return { applied, quiz }
}

/**
 * When Workers AI cannot answer, the sheet still says something true about the
 * learner's own numbers instead of pretending to be the model.
 */
export function localAnswer(): string {
  const s = getState()
  const plan = planOf(s.tier, s.track)
  const rec = today(s)
  const due = dueCards(s).length
  const worst = [...s.mistakes].sort((a, b) => b.count - a.count)[0]
  const fc = forecast(s.responses)
  const lines = [
    `Hozir bulut AI javob bermayapti, shuning uchun ilovadagi raqamlarni o‘zim aytaman.`,
    `Bugun ${rec.done.length}/${plan.steps.length} qadam bajarilgan, ${due} karta takrorlashni kutmoqda.`,
    worst
      ? `Eng ko‘p qaytgan xato: ${worst.title_ko} (${worst.count} marta) — Xatolar bo‘limidan boshlang.`
      : `Xatolar daftari hozircha bo‘sh — Mashq bo‘limidan yangi mashq boshlang.`,
    `Prognoz: ${fc.center} ball (${fc.lo}–${fc.hi}), ${fc.n} javob asosida.`,
  ]
  return lines.join('\n')
}
