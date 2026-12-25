import type { Day } from './types'

export const DAY_STARTS_AT_HOUR = 3

const pad = (n: number) => String(n).padStart(2, '0')

/** The game day for a moment in time. Before 3:00 AM local time it is still the day before. */
export function dayKey(now: Date): Day {
  const d = new Date(now.getTime() - DAY_STARTS_AT_HOUR * 3600 * 1000)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parse(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12) // noon avoids daylight-saving edge cases
}

function fmt(d: Date): Day {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function addDays(day: Day, n: number): Day {
  const d = parse(day)
  d.setDate(d.getDate() + n)
  return fmt(d)
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(day: Day): number {
  return parse(day).getDay()
}

export function daysBetween(a: Day, b: Day): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000)
}

export function rangeDays(from: Day, to: Day): Day[] {
  const out: Day[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

export const isDay = (s: unknown): s is Day => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
