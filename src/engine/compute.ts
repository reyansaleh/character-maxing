import { rangeDays, weekday } from './dates'
import { levelForXp, rankForXp } from './levels'
import { STATS } from './types'
import type { Computed, Data, Day, DayLog, DayResult, QuestDef, ResolvedQuest, Stat } from './types'

export const MAX_SHIELDS = 3
export const STREAK_BONUS_XP = 50
export const GOAL_PERCENT = 60
export const FATIGUE_HIGH = 70

export function multiplierFor(streak: number): number {
  if (streak >= 30) return 1.5
  if (streak >= 14) return 1.25
  if (streak >= 7) return 1.1
  return 1
}

/** Daily goal: 60% of the base XP available that day, rounded to the nearest 10. */
export function goalFor(available: number): number {
  return Math.round((available * GOAL_PERCENT) / 100 / 10) * 10
}

/** The quests that exist on a given day. Edits only count from their own start day on. */
export function resolveQuests(defs: QuestDef[], day: Day): Omit<ResolvedQuest, 'done'>[] {
  const wd = weekday(day)
  const out: Omit<ResolvedQuest, 'done'>[] = []
  for (const def of defs) {
    let v
    for (const x of def.versions) if (x.from <= day && (!v || x.from >= v.from)) v = x
    if (!v || v.deleted || !v.days.includes(wd)) continue
    out.push({
      id: def.id,
      name: v.name,
      stat: v.stat,
      xp: v.xp,
      required: v.required,
      group: v.group,
      kind: v.kind,
      bonus: !!v.bonus,
      training: !!v.training,
      hint: v.hint,
      order: v.order,
    })
  }
  return out.sort((a, b) => a.order - b.order)
}

function isDone(q: Omit<ResolvedQuest, 'done'>, log: DayLog | undefined): boolean {
  if (!log) return false
  if (q.kind === 'sleep') return (log.sleepHours ?? 0) >= 8
  return log.done[q.id] === true
}

const zeroStats = (): Record<Stat, number> => ({ look: 0, body: 0, mind: 0, talk: 0, code: 0 })

/** How one day moves the fatigue bar. */
export function fatigueChange(args: { sleepHours?: number; sessions: number; trainedSaturday: boolean; saturdayRest: boolean }): number {
  let f = 0
  const h = args.sleepHours
  if (h !== undefined) {
    if (h < 6) f += 20
    else if (h < 7) f += 10
    else if (h >= 8) f -= 15
  }
  f += 5 * args.sessions
  if (args.trainedSaturday) f += 20
  if (args.saturdayRest) f -= 25
  return f
}

/** Everything is calculated from the log. Nothing here is stored. */
export function compute(data: Pick<Data, 'profile' | 'quests' | 'days'>, today: Day): Computed {
  const results: DayResult[] = []
  let streak = 0
  let shields = 0
  let longest = 0
  let missStreak = 0 // misses in a row that no shield covered
  let readRun = 0
  let read3 = false
  let total = 0
  let locked = 0
  let fatigue = 0
  const questRuns: Record<string, number> = {}

  for (const day of rangeDays(data.profile.startDate, today)) {
    const closed = day < today
    const log = data.days[day]
    const readPages: 1 | 3 = read3 ? 3 : 1
    const fatigueBefore = fatigue
    const hasTraining = resolveQuests(data.quests, day).some((q) => q.training)
    const swapEligible = fatigueBefore >= FATIGUE_HIGH
    const swapped = !!log?.swapped && swapEligible && hasTraining

    const quests: ResolvedQuest[] = resolveQuests(data.quests, day)
      .filter((q) => !(q.kind === 'page2' && readPages === 3))
      .map((q) => {
        if (swapped && q.training) return { ...q, name: 'Recovery: stretch 10 minutes', training: false, hint: 'Swapped in because fatigue is high' }
        if (swapped && q.id === 'shower_post') return { ...q, name: 'Shower (any shower today)', hint: undefined }
        return q
      })
      .map((q) => ({ ...q, done: isDone(q, log) }))

    const byStatBase = zeroStats()
    const byStatQuest = zeroStats()
    const byStatBonus = zeroStats()
    const byStatAvailable = zeroStats()
    let available = 0
    let questBase = 0
    let bonusBase = 0
    for (const q of quests) {
      if (q.bonus) {
        if (q.done) {
          bonusBase += q.xp
          byStatBonus[q.stat] += q.xp
        }
      } else {
        available += q.xp
        if (q.done) {
          questBase += q.xp
          byStatQuest[q.stat] += q.xp
        }
        byStatAvailable[q.stat] += q.xp
      }
      if (q.done) byStatBase[q.stat] += q.xp
    }
    const base = questBase + bonusBase
    const goal = goalFor(available)

    // The required five: quests that share a group count as one.
    const groups = new Map<string, boolean>()
    for (const q of quests) {
      if (!q.required) continue
      const key = q.group ?? q.id
      groups.set(key, (groups.get(key) ?? true) && q.done)
    }
    const requiredCount = groups.size
    const requiredDoneCount = [...groups.values()].filter(Boolean).length
    const requiredDone = requiredCount > 0 && requiredDoneCount === requiredCount

    const recovery = missStreak >= 2
    const penaltyDay = missStreak === 1
    const penaltyStretch = penaltyDay && fatigueBefore >= FATIGUE_HIGH
    const goalHit = recovery ? requiredDone || (goal > 0 && base >= goal) : goal > 0 && base >= goal

    const streakBefore = streak
    const multiplier = multiplierFor(streakBefore)
    const earned = Math.round(questBase * multiplier) + bonusBase
    const byStatEarned = zeroStats()
    for (const st of STATS) byStatEarned[st] = Math.round(byStatQuest[st] * multiplier) + byStatBonus[st]

    let streakBonusXp = 0
    let shieldUsed = false
    let missed = false
    if (goalHit) {
      streak += 1
      longest = Math.max(longest, streak)
      missStreak = 0
      if (streak % 7 === 0) {
        streakBonusXp = STREAK_BONUS_XP
        shields = Math.min(MAX_SHIELDS, shields + 1)
      }
    } else if (closed) {
      missed = true
      if (shields > 0) {
        shields -= 1
        shieldUsed = true
        missStreak = 0
      } else {
        streak = 0
        missStreak += 1
      }
    }

    // Reading goes to 3 pages after 7 days in a row, from the next day on.
    const readQuests = quests.filter((q) => q.kind === 'reading')
    if (readQuests.length && readQuests.every((q) => q.done)) readRun += 1
    else if (closed) readRun = 0
    if (readRun >= 7) read3 = true

    // Days in a row for each quest, counting only days it was scheduled.
    for (const q of quests) {
      if (q.done) questRuns[q.id] = (questRuns[q.id] ?? 0) + 1
      else if (closed) questRuns[q.id] = 0
    }

    // Fatigue
    const sessions = quests.filter((q) => q.training && q.done).length + (log?.extraTraining ? 1 : 0)
    const sat = weekday(day) === 6
    fatigue = Math.max(
      0,
      Math.min(
        100,
        fatigueBefore +
          fatigueChange({
            sleepHours: log?.sleepHours,
            sessions,
            trainedSaturday: sat && sessions > 0,
            saturdayRest: sat && closed && sessions === 0,
          }),
      ),
    )

    // Today's XP stays locked while the penalty is not done. Old days always count.
    const penaltyLocked = penaltyDay && !closed && !log?.penaltyDone
    const dayXp = earned + streakBonusXp
    if (penaltyLocked) locked += dayXp
    else total += dayXp

    results.push({
      day,
      closed,
      quests,
      available,
      goal,
      base,
      questBase,
      bonusBase,
      multiplier,
      earned,
      streakBonusXp,
      goalHit,
      requiredDone,
      requiredCount,
      requiredDoneCount,
      recovery,
      penaltyDay,
      penaltyLocked,
      missed,
      shieldUsed,
      readPages,
      fatigueBefore,
      fatigueAfter: fatigue,
      swapEligible,
      swapped,
      penaltyStretch,
      trainingSessions: sessions,
      totalAfter: total,
      streakBefore,
      streakAfter: streak,
      shieldsAfter: shields,
      byStatBase,
      byStatQuest,
      byStatEarned,
      byStatAvailable,
    })
  }

  return {
    days: results,
    today: results.find((r) => r.day === today),
    totalXp: total,
    lockedXp: locked,
    streak,
    shields,
    longestStreak: longest,
    fatigue,
    level: levelForXp(total),
    rank: rankForXp(total).name,
    questRuns,
  }
}
