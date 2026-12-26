import type { Computed, DayResult, Stat } from './types'
import { STATS } from './types'

const zero = (): Record<Stat, number> => ({ look: 0, body: 0, mind: 0, talk: 0, code: 0 })

/** Percent of the available XP I earned per stat over the last 30 finished days (today only if nothing has finished yet). */
export function radarPercents(c: Computed): Record<Stat, number> {
  const closed = c.days.filter((d) => d.closed).slice(-30)
  const used = closed.length ? closed : c.days.slice(-1)
  const got = zero()
  const avail = zero()
  for (const d of used)
    for (const s of STATS) {
      got[s] += d.byStatQuest[s]
      avail[s] += d.byStatAvailable[s]
    }
  const out = zero()
  for (const s of STATS) out[s] = avail[s] ? Math.round((got[s] / avail[s]) * 100) : 0
  return out
}

/** Total XP per stat over all days (quest XP with the multiplier, plus bonuses). */
export function statTotals(c: Computed): Record<Stat, number> {
  const out = zero()
  for (const d of c.days) for (const s of STATS) out[s] += d.byStatEarned[s]
  return out
}

export type Range = 7 | 30 | 90 | 'all'

export function series(c: Computed, range: Range): DayResult[] {
  return range === 'all' ? c.days : c.days.slice(-range)
}

export const dayXp = (d: DayResult) => d.earned + d.streakBonusXp

export interface MonthSummary {
  month: string
  xp: number
  goalDays: number
  daysLogged: number
  best: number
}

/** month is 'YYYY-MM' */
export function monthSummary(c: Computed, month: string): MonthSummary {
  const ds = c.days.filter((d) => d.day.startsWith(month))
  return {
    month,
    xp: ds.reduce((s, d) => s + dayXp(d), 0),
    goalDays: ds.filter((d) => d.goalHit).length,
    daysLogged: ds.length,
    best: ds.reduce((m, d) => Math.max(m, dayXp(d)), 0),
  }
}

export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}
export function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}
