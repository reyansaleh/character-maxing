import { compute } from './compute'
import { addDays, daysBetween } from './dates'
import { levelForXp, RANKS, rankForLevel } from './levels'
import type { Boss, Computed, Data, Day, DayResult, Shadow } from './types'

export const BOSS_XP = 300
export const SHADOW_RUN = 30

/** ---------- Gates ---------- */
export interface GateDef {
  rank: string
  title: string
  text: string
  xp: number
  target: number
}
export const GATES: GateDef[] = [
  { rank: 'E', title: 'No phone in bed', text: 'No phone in bed for 3 nights. Tick each night here.', xp: 75, target: 3 },
  { rank: 'D', title: 'Talk five days', text: 'Do the Talk quest on 5 days.', xp: 100, target: 5 },
  { rank: 'C', title: 'Shower after every session', text: 'Shower right after every training session this week.', xp: 150, target: 1 },
  { rank: 'B', title: 'Sleep 8 hours', text: 'Sleep 8 hours on 5 nights.', xp: 200, target: 5 },
  { rank: 'A', title: 'Seven goals, no shield', text: 'Hit the daily goal 7 days in a row, no shields.', xp: 300, target: 7 },
  { rank: 'S', title: 'Big days', text: 'Earn 170 base XP on 6 days.', xp: 500, target: 6 },
]
export const GATE_EVERY = 14
export const GATE_OPEN = 7

export interface GateState {
  k: number
  def: GateDef
  openDay: Day
  endDay: Day
  status: 'open' | 'cleared' | 'missed'
  progress: number
  target: number
  doneDay?: Day
  daysLeft: number
}

function evalGate(type: number, days: DayResult[], data: Data, windowEnded: boolean): { progress: number; target: number; doneDay?: Day; failed: boolean } {
  const def = GATES[type]
  let progress = 0
  let doneDay: Day | undefined
  let failed = false
  const hit = (d: DayResult) => {
    progress += 1
    if (progress >= def.target && !doneDay) doneDay = d.day
  }
  let target = def.target
  if (type === 0) for (const d of days) data.days[d.day]?.noPhone && hit(d)
  else if (type === 1) for (const d of days) d.quests.find((q) => q.kind === 'talk')?.done && hit(d)
  else if (type === 3) for (const d of days) (data.days[d.day]?.sleepHours ?? 0) >= 8 && hit(d)
  else if (type === 5) for (const d of days) d.base >= 170 && hit(d)
  else if (type === 4) {
    target = GATE_OPEN
    for (const d of days) {
      if (d.goalHit) hit(d)
      else if (d.closed) failed = true
    }
  } else if (type === 2) {
    // every session needs its shower
    const sess = days.filter((d) => d.trainingSessions > 0)
    const okSess = sess.filter((d) => d.quests.find((q) => q.id === 'shower_post')?.done)
    progress = okSess.length
    target = Math.max(1, sess.length)
    if (sess.some((d) => d.closed && !d.quests.find((q) => q.id === 'shower_post')?.done)) failed = true
    if (windowEnded && !failed && sess.length > 0) doneDay = days[days.length - 1]?.day
  }
  if (type !== 2 && windowEnded && !doneDay) failed = true
  if (type === 2 && windowEnded && !doneDay) failed = true
  return { progress, target, doneDay, failed }
}

function gatesFor(data: Data, c: Computed, today: Day): GateState[] {
  const out: GateState[] = []
  const start = data.profile.startDate
  for (let k = 0; ; k++) {
    const openDay = addDays(start, k * GATE_EVERY)
    if (openDay > today) break
    const endDay = addDays(openDay, GATE_OPEN - 1)
    const idx = c.days.findIndex((d) => d.day === openDay)
    const xpBefore = idx > 0 ? c.days[idx - 1].totalAfter : 0
    const myRank = RANKS.findIndex((r) => r.name === rankForLevel(levelForXp(xpBefore)).name)
    const eligible = GATES.map((_, i) => i).filter((i) => i <= Math.min(myRank + 1, GATES.length - 1))
    const type = eligible[k % eligible.length]
    const days = c.days.filter((d) => d.day >= openDay && d.day <= endDay)
    const windowEnded = today > endDay
    const e = evalGate(type, days, data, windowEnded)
    out.push({
      k,
      def: GATES[type],
      openDay,
      endDay,
      status: e.doneDay ? 'cleared' : windowEnded || e.failed ? 'missed' : 'open',
      progress: e.progress,
      target: e.target,
      doneDay: e.doneDay,
      daysLeft: Math.max(0, daysBetween(today, endDay) + 1),
    })
  }
  return out.reverse()
}

/** ---------- Job change quests ---------- */
export const JOBS: { rank: string; need: number }[] = [
  { rank: 'S', need: 7 },
  { rank: 'National', need: 14 },
  { rank: 'Shadow Monarch', need: 30 },
]

export interface JobState {
  rank: string
  need: number
  status: 'locked' | 'held' | 'active' | 'passed'
  progress: number
  startedOn?: Day
  passedOn?: Day
  failedOn?: Day
}

function runAttempt(start: Day, need: number, c: Computed): { passedOn?: Day; failedOn?: Day; progress: number } {
  let n = 0
  for (const d of c.days) {
    if (d.day < start) continue
    if (d.goalHit) {
      n += 1
      if (n >= need) return { passedOn: d.day, progress: n }
    } else if (d.closed) return { failedOn: d.day, progress: n }
    else break
  }
  return { progress: n }
}

/** The level my XP has earned, held just below a rank until its job change quest is passed. */
export function effectiveLevel(totalXp: number, passed: Record<string, boolean>): number {
  const level = levelForXp(totalXp)
  for (const j of JOBS) {
    const r = RANKS.find((x) => x.name === j.rank)!
    if (level >= r.startLevel && !passed[j.rank]) return r.startLevel - 1
  }
  return level
}

function jobsFor(data: Data, c: Computed, total: number): { jobs: JobState[]; passed: Record<string, boolean> } {
  const passed: Record<string, boolean> = {}
  const jobs: JobState[] = []
  const rawLevel = levelForXp(total)
  let heldFound = false
  for (const j of JOBS) {
    const r = RANKS.find((x) => x.name === j.rank)!
    const attempts = [...(data.game.jobs[j.rank] ?? [])].sort()
    let passedOn: Day | undefined
    let last: ReturnType<typeof runAttempt> | undefined
    let lastStart: Day | undefined
    for (const a of attempts) {
      const res = runAttempt(a, j.need, c)
      last = res
      lastStart = a
      if (res.passedOn && (!passedOn || res.passedOn < passedOn)) passedOn = res.passedOn
    }
    if (passedOn) passed[j.rank] = true
    let status: JobState['status']
    if (passedOn) status = 'passed'
    else if (rawLevel >= r.startLevel && !heldFound) {
      heldFound = true
      status = last && !last.failedOn && !last.passedOn ? 'active' : 'held'
    } else status = 'locked'
    jobs.push({
      rank: j.rank,
      need: j.need,
      status,
      progress: status === 'active' || status === 'held' ? (last?.progress ?? 0) : passedOn ? j.need : 0,
      startedOn: lastStart,
      passedOn,
      failedOn: status === 'held' ? last?.failedOn : undefined,
    })
  }
  return { jobs, passed }
}

/** ---------- Monthly boss ---------- */
export interface BossState {
  boss: Boss
  done: boolean
  doneDay?: Day
  progress: number
  target: number
  text: string
}

export const BOSS_KINDS: { kind: Boss['kind']; title: string; text: string }[] = [
  { kind: 'book', title: 'Finish a book', text: 'Mark a book finished this month.' },
  { kind: 'shower', title: '7 days, no missed after-training showers', text: 'Seven days in a row with every after-training shower done.' },
  { kind: 'training', title: 'All training for 2 weeks', text: 'Do every scheduled training session for 14 days in a row.' },
]

export const monthEnd = (month: string): Day => {
  const [y, m] = month.split('-').map(Number)
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
}

function bossState(boss: Boss, c: Computed, data: Data): BossState {
  const end = monthEnd(boss.month)
  const days = c.days.filter((d) => d.day >= boss.startDay && d.day <= end)
  let progress = 0
  let target = 1
  let doneDay: Day | undefined
  if (boss.kind === 'book') {
    doneDay = data.settings.bookLog.find((d) => d >= boss.startDay && d <= end)
    progress = doneDay ? 1 : 0
  } else if (boss.kind === 'custom') {
    doneDay = boss.doneOn
    progress = doneDay ? 1 : 0
  } else {
    target = boss.kind === 'shower' ? 7 : 14
    let run = 0
    for (const d of days) {
      const ok =
        boss.kind === 'shower'
          ? (() => {
              const q = d.quests.find((x) => x.id === 'shower_post')
              return !q || q.done
            })()
          : d.quests.filter((x) => x.training).every((x) => x.done)
      if (ok) run += 1
      else if (d.closed) run = 0
      progress = Math.min(run, target)
      if (run >= target) {
        doneDay = d.day
        break
      }
    }
  }
  const def = BOSS_KINDS.find((x) => x.kind === boss.kind)
  return { boss, done: !!doneDay, doneDay, progress, target, text: def?.text ?? boss.title }
}

/** ---------- Shadow army ---------- */
export interface ShadowCandidate {
  questId: string
  name: string
  run: number
}

/** ---------- Achievements ---------- */
export interface Achievement {
  id: string
  title: string
  text: string
  unlocked: boolean
  progress?: string
}

export interface GameEvent {
  day: Day
  xp: number
  label: string
}

export interface Full extends Computed {
  /** XP from the days alone */
  dayXp: number
  /** XP from gates and bosses */
  eventXp: number
  events: GameEvent[]
  gates: GateState[]
  jobs: JobState[]
  bosses: BossState[]
  currentBoss?: BossState
  shadows: Shadow[]
  candidates: ShadowCandidate[]
  achievements: Achievement[]
  /** Rank I may use colours for, as indexes into RANKS */
  rankIndex: number
  heldRank?: string
  sessions: number
}

export function computeAll(data: Data, today: Day): Full {
  const c = compute(data, today)
  const gates = gatesFor(data, c, today)
  const bosses = data.game.bosses.map((b) => bossState(b, c, data))
  const events: GameEvent[] = []
  for (const g of gates) if (g.doneDay) events.push({ day: g.doneDay, xp: g.def.xp, label: `Gate cleared: ${g.def.title}` })
  for (const b of bosses) if (b.doneDay) events.push({ day: b.doneDay, xp: BOSS_XP, label: `Boss beaten: ${b.boss.title}` })
  events.sort((a, b) => a.day.localeCompare(b.day))
  const eventXp = events.filter((e) => e.day <= today).reduce((s, e) => s + e.xp, 0)
  const totalXp = c.totalXp + eventXp

  const { jobs, passed } = jobsFor(data, c, totalXp)
  const level = effectiveLevel(totalXp, passed)
  const rank = rankForLevel(level).name
  const rankIndex = RANKS.findIndex((r) => r.name === rank)
  const held = jobs.find((j) => j.status === 'held' || j.status === 'active')

  // Shadow candidates: 30 scheduled days in a row, still on the daily list, not already extracted
  const todayQuests = c.today?.quests ?? []
  const extracted = new Set(data.game.shadows.filter((s) => !s.returnedOn).map((s) => s.questId))
  const candidates: ShadowCandidate[] = todayQuests
    .filter((q) => !q.bonus && (c.questRuns[q.id] ?? 0) >= SHADOW_RUN && !extracted.has(q.id))
    .map((q) => ({ questId: q.id, name: q.name, run: c.questRuns[q.id] }))

  const sessions = c.days.reduce((s, d) => s + d.trainingSessions, 0)
  const showers = c.days.filter((d) => d.quests.find((q) => q.id === 'shower_post')?.done).length
  const ach = (id: string, title: string, text: string, unlocked: boolean, progress?: string): Achievement => ({ id, title, text, unlocked, progress })
  const achievements: Achievement[] = [
    ach('streak7', 'Seven Strong', 'A 7-day streak', c.longestStreak >= 7, `${Math.min(c.longestStreak, 7)}/7`),
    ach('streak30', 'Thirty Strong', 'A 30-day streak', c.longestStreak >= 30, `${Math.min(c.longestStreak, 30)}/30`),
    ach('streak100', 'Centurion', 'A 100-day streak', c.longestStreak >= 100, `${Math.min(c.longestStreak, 100)}/100`),
    ach('book1', 'Page Turner', 'Finish a book', data.settings.booksFinished >= 1, `${Math.min(data.settings.booksFinished, 1)}/1`),
    ach('book5', 'Bookworm', 'Finish 5 books', data.settings.booksFinished >= 5, `${Math.min(data.settings.booksFinished, 5)}/5`),
    ach('showers30', 'Fresh Start', '30 showers right after training', showers >= 30, `${Math.min(showers, 30)}/30`),
    ach('train50', 'Iron Habit', '50 training sessions', sessions >= 50, `${Math.min(sessions, 50)}/50`),
    ach('shadow1', 'First Shadow', 'Extract your first shadow', data.game.shadows.length >= 1),
    ach('gate1', 'Gate Breaker', 'Clear your first gate', gates.some((g) => g.status === 'cleared')),
    ach('boss1', 'Boss Slayer', 'Beat your first monthly boss', bosses.some((b) => b.done)),
    ...RANKS.map((r, i) => ach(`rank_${r.name}`, `${r.name}-Rank`, `Reach ${r.name} rank`, rankIndex >= i)),
  ]

  return {
    ...c,
    totalXp,
    level,
    rank,
    dayXp: c.totalXp,
    eventXp,
    events,
    gates,
    jobs,
    bosses,
    currentBoss: bosses.find((b) => b.boss.month === today.slice(0, 7)),
    shadows: data.game.shadows,
    candidates,
    achievements,
    rankIndex,
    heldRank: held?.rank,
    sessions,
  }
}
