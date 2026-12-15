const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
]
const WEEK = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']

export const todayLine = (d = new Date()): string =>
  `${d.getDate()}-${MONTHS[d.getMonth()]} · ${WEEK[d.getDay()]}`

export const shortDate = (ts: number): string => {
  const d = new Date(ts)
  return `${d.getDate()}-${MONTHS[d.getMonth()]}`
}

export const clock = (sec: number): string => {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const intervalLabel = (days: number): string => {
  if (days <= 0) return '10 daqiqadan keyin'
  if (days === 1) return 'ertaga'
  return `${days} kundan keyin`
}

export const pct = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))
