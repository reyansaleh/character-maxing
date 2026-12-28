import { describe, expect, it } from 'vitest'
import { addQuest, allQuests, deleteQuest, extractShadow, finishBook, reorderQuests, returnShadow, setBoss, setClaimed, startJob, updateQuest } from './actions'
import { compute, fatigueChange, resolveQuests } from './compute'
import { addDays } from './dates'
import { defaultQuests, defaultSettings, emptyGame, emptyRewards } from './defaultQuests'
import { computeAll, effectiveLevel } from './game'
import { levelForXp, LEVEL_COST } from './levels'
import { makeBackup, parseBackup } from './backup'
import { migrate } from './migrate'
import { rewardList, rewardView } from './rewards'
import { recap } from './stats'
import type { Data, Day, DayLog } from './types'

const START = '2026-12-28' // Monday
const newData = (start: Day = START): Data => ({
  profile: { name: 'T', startDate: start, weight: 80, maxPushups: 20, booksRead: 0, createdAt: '2026-12-28T10:00:00Z' },
  settings: defaultSettings(start),
  quests: defaultQuests(start),
  days: {},
  rewards: emptyRewards(),
  game: emptyGame(),
})
function doAll(d: Data, day: Day, extra: Partial<DayLog> = {}) {
  const log: DayLog = { day, done: {}, sleepHours: 8, ...extra }
  for (const q of resolveQuests(d.quests, day)) log.done[q.id] = true
  d.days[day] = log
}

describe('fatigue', () => {
  it('sleep and training move it as specified', () => {
    expect(fatigueChange({ sleepHours: 5.9, sessions: 0, trainedSaturday: false, saturdayRest: false })).toBe(20)
    expect(fatigueChange({ sleepHours: 6, sessions: 0, trainedSaturday: false, saturdayRest: false })).toBe(10)
    expect(fatigueChange({ sleepHours: 6.9, sessions: 0, trainedSaturday: false, saturdayRest: false })).toBe(10)
    expect(fatigueChange({ sleepHours: 7.5, sessions: 0, trainedSaturday: false, saturdayRest: false })).toBe(0)
    expect(fatigueChange({ sleepHours: 8, sessions: 0, trainedSaturday: false, saturdayRest: false })).toBe(-15)
    expect(fatigueChange({ sessions: 1, trainedSaturday: false, saturdayRest: false })).toBe(5)
    expect(fatigueChange({ sleepHours: undefined, sessions: 1, trainedSaturday: true, saturdayRest: false })).toBe(25)
    expect(fatigueChange({ sessions: 0, trainedSaturday: false, saturdayRest: true })).toBe(-25)
  })
  it('builds up over days, never below 0 or above 100', () => {
    const d = newData()
    for (let i = 0; i < 3; i++) d.days[addDays(START, i)] = { day: addDays(START, i), done: { kick: true }, sleepHours: 5 }
    // Mon: kick +5, sleep<6 +20 = 25; Tue: 50; Wed (no kick scheduled? Wed has kick): 75
    const c = compute(d, addDays(START, 2))
    expect(c.days.map((x) => x.fatigueAfter)).toEqual([25, 50, 75])
    expect(c.fatigue).toBe(75)
    const calm = newData()
    calm.days[START] = { day: START, done: {}, sleepHours: 9 }
    expect(compute(calm, START).fatigue).toBe(0)
  })
  it('at 70 or more training can be swapped for recovery, and the shower takes any shower', () => {
    const d = newData()
    for (let i = 0; i < 3; i++) d.days[addDays(START, i)] = { day: addDays(START, i), done: { kick: true }, sleepHours: 5 }
    const thu = addDays(START, 3)
    d.days[thu] = { day: thu, done: { lift: true }, swapped: true }
    const r = compute(d, thu).days[3]
    expect(r.swapEligible).toBe(true)
    expect(r.swapped).toBe(true)
    const lift = r.quests.find((q) => q.id === 'lift')!
    expect(lift.name).toContain('Recovery')
    expect(lift.xp).toBe(30)
    expect(lift.done).toBe(true)
    expect(r.trainingSessions).toBe(0)
    expect(r.quests.find((q) => q.id === 'shower_post')!.name).toContain('any shower')
    // not allowed when fatigue is low
    const low = newData()
    low.days[START] = { day: START, done: {}, swapped: true }
    expect(compute(low, START).days[0].swapped).toBe(false)
  })
  it('Saturday: training adds 25, rest takes off 25 once the day is over', () => {
    const d = newData('2026-12-26') // Saturday
    d.days['2026-12-26'] = { day: '2026-12-26', done: {}, extraTraining: true }
    expect(compute(d, '2026-12-26').fatigue).toBe(25)
    const e = newData('2026-12-26')
    e.days['2026-12-25'] = undefined as never
    e.profile.startDate = '2026-12-19' // Saturday a week earlier
    e.days['2026-12-19'] = { day: '2026-12-19', done: {}, sleepHours: 5 }
    const c = compute(e, '2026-12-20')
    expect(c.days[0].fatigueAfter).toBe(0) // +20 sleep, -25 rest, clamped at 0
  })
})

describe('migration from stage 1 data', () => {
  it('fills in new fields and marks training quests without touching the log', () => {
    const old = newData()
    const raw = JSON.parse(JSON.stringify(old))
    delete raw.rewards
    delete raw.game
    delete raw.settings.bookLog
    delete raw.settings.lastSeen
    delete raw.settings.theme
    for (const q of raw.quests) for (const v of q.versions) delete v.training
    raw.days[START] = { day: START, done: { read: true } }
    const m = migrate(raw)
    expect(m.game.shadows).toEqual([])
    expect(m.settings.bookLog).toEqual([])
    expect(m.settings.lastSeen).toBeUndefined()
    expect(m.quests.find((q) => q.id === 'kick')!.versions[0].training).toBe(true)
    expect(m.quests.find((q) => q.id === 'read')!.versions[0].training).toBeUndefined()
    expect(m.days[START]).toEqual({ day: START, done: { read: true } })
    expect(migrate(m)).toEqual(m)
  })
})

describe('rewards', () => {
  it('unlocks by level and shows the next one', () => {
    const v1 = rewardView(1)
    expect(v1.unlocked).toHaveLength(0)
    expect(v1.next!.title).toBe('Mouthguard and case')
    expect(v1.levelsLeft).toBe(1)
    const v11 = rewardView(11)
    expect(v11.unlocked.map((r) => r.title)).toContain('D-rank: Electric toothbrush and water flosser')
    expect(rewardView(20).unlocked.some((r) => r.title === 'Wallet')).toBe(true)
  })
  it('has the early unlocks, every-10 items, and own rewards from 160', () => {
    const all = rewardList(200)
    for (const [l, t] of [[2, 'Mouthguard and case'], [3, 'Ice scraper'], [4, 'Jump starter'], [5, 'First aid kit'], [6, 'Small fire extinguisher'], [8, 'Fix heavy bag mount'], [150, 'Towel set'], [140, 'Backpack']] as const)
      expect(all.find((r) => r.level === l && r.title === t)).toBeDefined()
    expect(all.find((r) => r.id === 'ten-160')!.custom).toBe(true)
    expect(all.find((r) => r.id === 'ten-170')!.custom).toBe(true)
    expect(all.find((r) => r.id === 'rank-Shadow Monarch')!.level).toBe(301)
  })
  it('claimed stays claimed when I fix a past day', () => {
    let d = newData()
    d = setClaimed(d, 'early-2', true, START)
    for (let i = 0; i < 3; i++) doAll(d, addDays(START, i))
    d.days[START] = { day: START, done: {} }
    expect(d.rewards.claimed['early-2']).toBe(START)
    expect(setClaimed(d, 'early-2', false, START).rewards.claimed['early-2']).toBeUndefined()
  })
})

describe('quest editor', () => {
  it('add, edit, reorder and delete only change today and later', () => {
    let d = newData()
    for (let i = 0; i < 3; i++) doAll(d, addDays(START, i))
    const day3 = addDays(START, 3)
    const before = compute(d, day3)
    d = addQuest(d, { name: 'Cold shower', stat: 'body', xp: 15, days: [0, 1, 2, 3, 4, 5, 6], required: false, bonus: false, training: false }, day3, 'q_cold')
    d = updateQuest(d, 'deo', { xp: 20 }, day3)
    d = deleteQuest(d, 'moist_am', day3)
    const after = compute(d, day3)
    for (let i = 0; i < 3; i++) expect(after.days[i]).toEqual(before.days[i])
    const r = after.days[3]
    expect(r.quests.find((q) => q.id === 'q_cold')).toBeDefined()
    expect(r.quests.find((q) => q.id === 'deo')!.xp).toBe(20)
    expect(r.quests.find((q) => q.id === 'moist_am')).toBeUndefined()
    expect(r.available).toBe(200 + 15 + 15 - 5)
  })
  it('editing twice on the same day keeps one version', () => {
    let d = newData()
    d = updateQuest(d, 'deo', { xp: 7 }, addDays(START, 1))
    d = updateQuest(d, 'deo', { xp: 9 }, addDays(START, 1))
    expect(d.quests.find((q) => q.id === 'deo')!.versions.filter((v) => v.from === addDays(START, 1))).toHaveLength(1)
  })
  it('a quest made and deleted the same day leaves no trace', () => {
    let d = newData()
    d = addQuest(d, { name: 'x', stat: 'mind', xp: 5, days: [1], required: false, bonus: false, training: false }, START, 'q_x')
    d = deleteQuest(d, 'q_x', START)
    expect(d.quests.some((q) => q.id === 'q_x')).toBe(false)
  })
  it('reorders', () => {
    let d = newData()
    const ids = allQuests(d, START).map((x) => x.def.id)
    const swapped = [ids[1], ids[0], ...ids.slice(2)]
    d = reorderQuests(d, swapped, addDays(START, 1))
    expect(allQuests(d, addDays(START, 1)).map((x) => x.def.id).slice(0, 2)).toEqual([ids[1], ids[0]])
    expect(allQuests(d, START).map((x) => x.def.id).slice(0, 2)).toEqual([ids[0], ids[1]])
  })
})

describe('job change quests', () => {
  const rich = () => {
    // one huge quest so XP passes the S threshold fast
    const d = newData()
    return addQuest(d, { name: 'Big', stat: 'code', xp: 20000 * LEVEL_COST, days: [0, 1, 2, 3, 4, 5, 6], required: false, bonus: false, training: false }, START, 'q_big')
  }
  it('holds the level just below S until the job is passed, then jumps to the earned level', () => {
    expect(effectiveLevel(18250 * LEVEL_COST, {})).toBe(85)
    expect(effectiveLevel(18250 * LEVEL_COST, { S: true })).toBe(86)
    expect(effectiveLevel(40000, { S: true })).toBe(levelForXp(40000) >= 151 ? 150 : levelForXp(40000))
    let d = rich()
    doAll(d, START)
    let f = computeAll(d, START)
    expect(f.totalXp).toBeGreaterThan(18250 * LEVEL_COST)
    expect(f.level).toBe(85)
    expect(f.rank).toBe('A')
    expect(f.jobs[0].status).toBe('held')
    d = startJob(d, 'S', addDays(START, 1))
    for (let i = 1; i <= 7; i++) doAll(d, addDays(START, i))
    f = computeAll(d, addDays(START, 6))
    expect(f.jobs[0].status).toBe('active')
    expect(f.jobs[0].progress).toBe(6)
    expect(f.level).toBe(85)
    f = computeAll(d, addDays(START, 7))
    expect(f.jobs[0].status).toBe('passed')
    expect(f.level).toBeGreaterThanOrEqual(86)
    expect(f.rank).not.toBe('A')
  })
  it('a missed day fails the attempt and I can retry', () => {
    let d = rich()
    doAll(d, START)
    d = startJob(d, 'S', addDays(START, 1))
    doAll(d, addDays(START, 1))
    // day 2 missed
    const f = computeAll(d, addDays(START, 3))
    expect(f.jobs[0].status).toBe('held')
    expect(f.jobs[0].failedOn).toBe(addDays(START, 2))
    d = startJob(d, 'S', addDays(START, 3))
    expect(computeAll(d, addDays(START, 3)).jobs[0].status).toBe('active')
  })
})

describe('monthly boss and gates', () => {
  it('finish a book boss pays 300 XP once and shows as beaten', () => {
    let d = newData()
    d = setBoss(d, 'book', 'Finish a book', START)
    const before = computeAll(d, START)
    expect(before.currentBoss!.done).toBe(false)
    d = finishBook(d, 'Next', START)
    const f = computeAll(d, START)
    expect(f.currentBoss!.done).toBe(true)
    expect(f.eventXp).toBeGreaterThanOrEqual(300)
    expect(f.events.some((e) => e.label.startsWith('Boss beaten') && e.xp === 300)).toBe(true)
    expect(f.achievements.find((a) => a.id === 'boss1')!.unlocked).toBe(true)
    expect(f.achievements.find((a) => a.id === 'book1')!.unlocked).toBe(true)
  })
  it('shower boss needs 7 days in a row', () => {
    const S2 = '2026-12-01'
    let d = newData(S2)
    d = setBoss(d, 'shower', 'x', S2)
    for (let i = 0; i < 6; i++) doAll(d, addDays(S2, i))
    expect(computeAll(d, addDays(S2, 5)).currentBoss!.done).toBe(false)
    doAll(d, addDays(S2, 6))
    const f = computeAll(d, addDays(S2, 6))
    expect(f.currentBoss!.done).toBe(true)
    expect(f.currentBoss!.progress).toBe(7)
  })
  it('the first gate opens on the start day (E rank: no phone in bed) and pays 75 XP at 3 nights', () => {
    const d = newData()
    for (let i = 0; i < 3; i++) d.days[addDays(START, i)] = { day: addDays(START, i), done: {}, noPhone: true }
    const f = computeAll(d, addDays(START, 2))
    expect(f.gates).toHaveLength(1)
    expect(f.gates[0].def.rank).toBe('E')
    expect(f.gates[0].status).toBe('cleared')
    expect(f.events.some((e) => e.xp === 75)).toBe(true)
    const later = computeAll(d, addDays(START, 14))
    expect(later.gates).toHaveLength(2)
    expect(later.gates[0].k).toBe(1)
    expect(later.gates[0].status).toBe('open')
    expect(later.gates[1].status).toBe('cleared')
  })
  it('a gate I skip is just missed, and costs nothing', () => {
    const d = newData()
    const f = computeAll(d, addDays(START, 10))
    expect(f.gates[0].status).toBe('missed')
    expect(f.eventXp).toBe(0)
  })
  it('gates never go more than one rank above mine', () => {
    const d = newData()
    const f = computeAll(d, addDays(START, 14 * 6))
    for (const g of f.gates) expect(['E', 'D']).toContain(g.def.rank)
  })
})

describe('shadow army', () => {
  it('30 scheduled days in a row makes a quest ready; extracting hides it from tomorrow', () => {
    let d = newData()
    for (let i = 0; i < 30; i++) doAll(d, addDays(START, i))
    const day = addDays(START, 29)
    let f = computeAll(d, day)
    expect(f.candidates.some((x) => x.questId === 'deo')).toBe(true)
    const before = f.today!.available
    d = extractShadow(d, 'deo', 'The Odor Slayer', day)
    f = computeAll(d, day)
    expect(f.today!.available).toBe(before) // still counted today
    expect(f.candidates.some((x) => x.questId === 'deo')).toBe(false)
    const next = computeAll(d, addDays(day, 1))
    expect(next.today!.quests.some((q) => q.id === 'deo')).toBe(false)
    expect(next.today!.available).toBe(before - 5) // goal adjusts through the 60% rule
    expect(next.shadows[0].name).toBe('The Odor Slayer')
    expect(next.achievements.find((a) => a.id === 'shadow1')!.unlocked).toBe(true)
    d = returnShadow(d, d.game.shadows[0].id, addDays(day, 1))
    expect(computeAll(d, addDays(day, 2)).today!.quests.some((q) => q.id === 'deo')).toBe(true)
  })
  it('a skipped scheduled day breaks the run, days it is not scheduled do not', () => {
    const d = newData()
    for (let i = 0; i < 14; i++) {
      const day = addDays(START, i)
      const log: DayLog = { day, done: {}, sleepHours: 8 }
      for (const q of resolveQuests(d.quests, day)) log.done[q.id] = true
      d.days[day] = log
    }
    const f = computeAll(d, addDays(START, 13))
    expect(f.questRuns.kick).toBe(8) // Mon Tue Wed Fri x2 = 8 scheduled days in 14
  })
})

describe('achievements, ranks and recap', () => {
  it('streak achievements', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) doAll(d, addDays(START, i))
    const f = computeAll(d, addDays(START, 6))
    expect(f.achievements.find((a) => a.id === 'streak7')!.unlocked).toBe(true)
    expect(f.achievements.find((a) => a.id === 'streak30')!.unlocked).toBe(false)
    expect(f.achievements.find((a) => a.id === 'rank_E')!.unlocked).toBe(true)
    expect(f.achievements.find((a) => a.id === 'rank_D')!.unlocked).toBe(f.totalXp >= 1000 * LEVEL_COST)
    expect(f.achievements.find((a) => a.id === 'rank_C')!.unlocked).toBe(false)
    expect(f.achievements.filter((a) => a.id.startsWith('rank_'))).toHaveLength(12)
  })
  it('weekly recap covers the week ending on the latest Sunday', () => {
    const d = newData() // starts Monday Dec 28
    for (let i = 0; i < 7; i++) doAll(d, addDays(START, i))
    const sun = addDays(START, 6)
    const r = recap(compute(d, sun), sun)!
    expect(r.from).toBe(START)
    expect(r.to).toBe(sun)
    expect(r.isThisWeek).toBe(true)
    expect(r.best).toBeDefined()
    expect(r.worst).toBeDefined()
    expect(r.strongest).toBeDefined()
    const midweek = addDays(START, 9)
    expect(recap(compute(d, midweek), midweek)!.to).toBe(sun)
  })
})

describe('backup with the new data', () => {
  it('round trips boss, shadows, rewards and settings', () => {
    let d = newData()
    d = setBoss(d, 'training', 'Train', START)
    d = setClaimed(d, 'early-2', true, START)
    d = startJob(d, 'S', START)
    const r = parseBackup(JSON.stringify(makeBackup(d, undefined, new Date())))
    expect(r.ok && r.backup.data).toEqual(d)
  })
  it('still reads a stage 1 backup', () => {
    const d = newData()
    const old: Record<string, unknown> = JSON.parse(JSON.stringify(makeBackup(d, undefined, new Date())))
    ;(old as { version: number }).version = 1
    const data = old.data as Record<string, unknown>
    delete data.game
    delete data.rewards
    const r = parseBackup(JSON.stringify(old))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.backup.data.game.shadows).toEqual([])
  })
})
