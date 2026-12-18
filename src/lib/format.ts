import { currentLang } from './i18n'

const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
]
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const WEEK = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']
const WEEK_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const todayLine = (d = new Date()): string =>
  currentLang() === 'en'
    ? `${d.getDate()} ${MONTHS_EN[d.getMonth()]} · ${WEEK_EN[d.getDay()]}`
    : `${d.getDate()}-${MONTHS[d.getMonth()]} · ${WEEK[d.getDay()]}`

export const shortDate = (ts: number): string => {
  const d = new Date(ts)
  return currentLang() === 'en'
    ? `${d.getDate()} ${MONTHS_EN[d.getMonth()].slice(0, 3)}`
    : `${d.getDate()}-${MONTHS[d.getMonth()]}`
}

export const clock = (sec: number): string => {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const intervalLabel = (days: number): string => {
  const en = currentLang() === 'en'
  if (days <= 0) return en ? 'in 10 minutes' : '10 daqiqadan keyin'
  if (days === 1) return en ? 'tomorrow' : 'ertaga'
  return en ? `in ${days} days` : `${days} kundan keyin`
}

export const pct = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))
