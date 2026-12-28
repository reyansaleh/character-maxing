import { describe, expect, it } from 'vitest'
import { compute, goalFor, multiplierFor, resolveQuests } from './compute'
import { addDays, dayKey, weekday } from './dates'
import { defaultQuests, defaultSettings, emptyGame, emptyRewards } from './defaultQuests'
import { levelForXp, LEVEL_COST, RANKS, rankForXp, xpForLevel } from './levels'
import { makeBackup, parseBackup } from './backup'
import type { Data, Day, DayLog } from './types'

// 2026-12-28 is a Monday, 2026-12-26 a Saturday, 2026-12-27 a Sunday.
const START = '2026-12-28'

function newData(start: Day = START): Data {
  return {
    profile: { name: 'Test', startDate: start, weight: 80, maxPushups: 20, booksRead: 3, createdAt: '2026-12-28T10:00:00Z' },
    settings: defaultSettings(start),
    quests: defaultQuests(start),
    days: {},
    rewards: emptyRewards(),
    game: emptyGame(),
  }
}

/** Do every quest on a day (sleep 8 hours). */
function doAll(d: Data, day: Day, skip: string[] = []) {
  const log: DayLog = { day, done: {}, sleepHours: 8 }
  for (const q of resolveQuests(d.quests, day)) if (!skip.includes(q.id)) log.done[q.id] = true
  d.days[day] = log
}

/** Do just enough quests to reach the goal. */
function doGoal(d: Data, day: Day) {
  const log: DayLog = { day, done: {}, sleepHours: 8 }
  let base = 0
  const goal = goalFor(resolveQuests(d.quests, day).filter((q) => !q.bonus).reduce((s, q) => s + q.xp, 0))
  for (const q of resolveQuests(d.quests, day)) {
    if (q.bonus || base >= goal) continue
    log.done[q.id] = true
    base += q.xp
  }
  d.days[day] = log
}

describe('levels (section 4 totals)', () => {
  it('each rank starts at its level and total XP', () => {
    for (const r of RANKS) {
      expect(levelForXp(r.totalXp)).toBe(r.startLevel)
      expect(xpForLevel(r.startLevel)).toBe(r.totalXp)
      expect(rankForXp(r.totalXp).name).toBe(r.name)
      if (r.totalXp > 0) {
        expect(levelForXp(r.totalXp - 1)).toBe(r.startLevel - 1)
        expect(rankForXp(r.totalXp - 1).name).not.toBe(r.name)
      }
    }
  })
  it('matches the table values', () => {
    const totals = [0, 1000, 3250, 7250, 12250, 18250, 23500, 33500, 44750, 69750, 94750, 119750].map((x) => x * LEVEL_COST)
    expect(RANKS.map((r) => r.totalXp)).toEqual(totals)
    expect(levelForXp(0)).toBe(1)
    expect(levelForXp(100 * LEVEL_COST - 1)).toBe(1)
    expect(levelForXp(100 * LEVEL_COST)).toBe(2)
    expect(levelForXp(1150 * LEVEL_COST)).toBe(12)
    expect(levelForXp(200000 * LEVEL_COST)).toBe(301 + Math.floor((200000 - 119750) / 500))
  })
})

describe('daily goal', () => {
  it('is 120 of 200 on a normal day and 90 of 150 on Saturday', () => {
    const d = newData('2026-12-26')
    const sat = compute(d, '2026-12-26').days[0]
    expect(weekday('2026-12-26')).toBe(6)
    expect([sat.available, sat.goal]).toEqual([150, 90])
    for (const day of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']) {
      const r = compute(d, day).days.find((x) => x.day === day)!
      if (weekday(day) !== 6) expect([r.available, r.goal]).toEqual([200, 120])
    }
  })
  it('rounds to the nearest 10', () => {
    expect(goalFor(200)).toBe(120)
    expect(goalFor(150)).toBe(90)
    expect(goalFor(175)).toBe(110)
    expect(goalFor(0)).toBe(0)
  })
  it('bonuses count for the goal check but not for the goal size', () => {
    const d = newData()
    // 110 base from quests + 5 + 5 bonuses = 120
    d.days[START] = { day: START, done: { brush_am: true, floss_pm: true, outfit_lay: true, kick: true, shower_post: true, sleep: true, read: true, page2: true, perfume: true }, sleepHours: 8 }
    const r = compute(d, START).days[0]
    expect(r.goal).toBe(120)
    expect(r.questBase).toBe(10 + 10 + 10 + 30 + 20 + 20 + 10)
    expect(r.bonusBase).toBe(10)
    expect(r.base).toBe(120)
    expect(r.goalHit).toBe(true)
  })
})

describe('multiplier', () => {
  it('uses the streak going into the day', () => {
    expect([0, 6, 7, 13, 14, 29, 30, 99].map(multiplierFor)).toEqual([1, 1, 1.1, 1.1, 1.25, 1.25, 1.5, 1.5])
  })
  it('applies to quests only, not bonuses', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) doAll(d, addDays(START, i))
    const day8 = addDays(START, 7)
    doAll(d, day8)
    const r = compute(d, day8).days[7]
    expect(r.streakBefore).toBe(7)
    expect(r.multiplier).toBe(1.1)
    expect(r.earned).toBe(Math.round(r.questBase * 1.1) + r.bonusBase)
  })
  it('rounds earned XP', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) doAll(d, addDays(START, i))
    const day8 = addDays(START, 7) // Monday
    d.days[day8] = { day: day8, done: { read: true, brush_am: true, floss_pm: true }, sleepHours: 0 }
    expect(compute(d, day8).days[7].earned).toBe(Math.round(30 * 1.1))
  })
})

describe('streak, shields, penalty and recovery', () => {
  it('hitting the goal for 7 days gives +50 XP and 1 shield', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) doGoal(d, addDays(START, i))
    const c = compute(d, addDays(START, 6))
    expect(c.streak).toBe(7)
    expect(c.shields).toBe(1)
    expect(c.days[6].streakBonusXp).toBe(50)
  })
  it('holds at most 3 shields', () => {
    const d = newData()
    for (let i = 0; i < 35; i++) doGoal(d, addDays(START, i))
    const c = compute(d, addDays(START, 34))
    expect(c.shields).toBe(3)
    expect(c.streak).toBe(35)
  })
  it('a shield covers a missed day: streak stays, no penalty next day', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) doGoal(d, addDays(START, i))
    const missDay = addDays(START, 7)
    const next = addDays(START, 8)
    const c = compute(d, next)
    const miss = c.days.find((x) => x.day === missDay)!
    expect(miss.shieldUsed).toBe(true)
    expect(miss.streakAfter).toBe(7)
    expect(c.shields).toBe(0)
    expect(c.days.find((x) => x.day === next)!.penaltyDay).toBe(false)
  })
  it('with no shield the streak resets and the next day has a penalty', () => {
    const d = newData()
    for (let i = 0; i < 3; i++) doGoal(d, addDays(START, i))
    const next = addDays(START, 4) // day 3 missed
    const c = compute(d, next)
    expect(c.days[3].missed).toBe(true)
    expect(c.days[3].streakAfter).toBe(0)
    expect(c.days[4].penaltyDay).toBe(true)
    expect(c.days[4].recovery).toBe(false)
  })
  it('penalty locks today XP until done, never old days', () => {
    const d = newData()
    for (let i = 0; i < 3; i++) doGoal(d, addDays(START, i))
    const pen = addDays(START, 4)
    doAll(d, pen)
    const locked = compute(d, pen)
    expect(locked.days[4].penaltyLocked).toBe(true)
    expect(locked.lockedXp).toBe(locked.days[4].earned)
    d.days[pen].penaltyDone = true
    const open = compute(d, pen)
    expect(open.lockedXp).toBe(0)
    expect(open.totalXp).toBe(locked.totalXp + locked.lockedXp)
    // skipped penalty: next day the XP counts anyway
    delete d.days[pen].penaltyDone
    const later = compute(d, addDays(pen, 1))
    expect(later.lockedXp).toBe(0)
    expect(later.totalXp).toBe(open.totalXp)
  })
  it('two missed days in a row make the next day a recovery day (required five is enough)', () => {
    const d = newData()
    doGoal(d, START)
    // days 1 and 2 missed, no shield
    const rec = addDays(START, 3)
    const before = compute(d, rec)
    expect(before.days[3].recovery).toBe(true)
    expect(before.days[3].penaltyDay).toBe(false)
    expect(before.days[3].goalHit).toBe(false)
    d.days[rec] = { day: rec, done: { brush_am: true, floss_pm: true, outfit_lay: true, shower_post: true, read: true, skill10: true } }
    const after = compute(d, rec)
    expect(after.days[3].requiredCount).toBe(5)
    expect(after.days[3].goalHit).toBe(true)
    expect(after.streak).toBe(1)
  })
  it('never loses XP or levels for a missed day', () => {
    const d = newData()
    for (let i = 0; i < 5; i++) doAll(d, addDays(START, i))
    const a = compute(d, addDays(START, 4))
    const b = compute(d, addDays(START, 20))
    expect(b.totalXp).toBe(a.totalXp)
    expect(b.level).toBe(a.level)
  })
})

describe('Saturday and required five', () => {
  it('Saturday has 4 required items, no after-training shower', () => {
    const d = newData('2026-12-26')
    const r = compute(d, '2026-12-26').days[0]
    expect(r.requiredCount).toBe(4)
    expect(r.quests.find((q) => q.id === 'shower_post')).toBeUndefined()
    expect(r.quests.find((q) => q.id === 'kick' || q.id === 'lift')).toBeUndefined()
  })
  it('both teeth quests count as one required item', () => {
    const d = newData()
    d.days[START] = { day: START, done: { brush_am: true }, sleepHours: 0 }
    expect(compute(d, START).days[0].requiredDoneCount).toBe(0)
    d.days[START].done.floss_pm = true
    expect(compute(d, START).days[0].requiredDoneCount).toBe(1)
  })
  it('sleep completes at 8 hours or more', () => {
    const d = newData()
    d.days[START] = { day: START, done: {}, sleepHours: 7.9 }
    expect(compute(d, START).days[0].quests.find((q) => q.id === 'sleep')!.done).toBe(false)
    d.days[START].sleepHours = 8
    expect(compute(d, START).days[0].quests.find((q) => q.id === 'sleep')!.done).toBe(true)
  })
})

describe('reading', () => {
  it('becomes 3 pages after 7 days in a row and hides the second page bonus', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) d.days[addDays(START, i)] = { day: addDays(START, i), done: { read: true } }
    const c = compute(d, addDays(START, 7))
    expect(c.days[6].readPages).toBe(1)
    expect(c.days[7].readPages).toBe(3)
    expect(c.days[7].quests.find((q) => q.id === 'page2')).toBeUndefined()
    expect(c.days[6].quests.find((q) => q.id === 'page2')).toBeDefined()
  })
  it('stays at 1 page if a day is skipped', () => {
    const d = newData()
    for (let i = 0; i < 7; i++) if (i !== 3) d.days[addDays(START, i)] = { day: addDays(START, i), done: { read: true } }
    expect(compute(d, addDays(START, 7)).days[7].readPages).toBe(1)
  })
})

describe('the day ends at 3:00 AM', () => {
  it('2:59 AM is still yesterday, 3:00 AM is today', () => {
    expect(dayKey(new Date(2026, 11, 29, 2, 59))).toBe('2026-12-28')
    expect(dayKey(new Date(2026, 11, 29, 3, 0))).toBe('2026-12-29')
    expect(dayKey(new Date(2026, 11, 29, 0, 5))).toBe('2026-12-28')
    expect(dayKey(new Date(2026, 11, 28, 23, 59))).toBe('2026-12-28')
    expect(dayKey(new Date(2027, 0, 1, 1, 0))).toBe('2026-12-31')
  })
})

describe('fixing past days and editing quests', () => {
  it('fixing a past day recalculates everything after it', () => {
    const d = newData()
    for (let i = 0; i < 10; i++) doGoal(d, addDays(START, i))
    const today = addDays(START, 9)
    const a = compute(d, today)
    expect(a.streak).toBe(10)
    // I forgot to tick day 3: remove it
    d.days[addDays(START, 3)] = { day: addDays(START, 3), done: {} }
    const b = compute(d, today)
    expect(b.days[3].goalHit).toBe(false)
    expect(b.streak).toBe(6) // day 3 missed (no shield yet), then days 4..9
    expect(b.totalXp).toBeLessThan(a.totalXp)
    // fix it again: back to exactly the first answer
    doGoal(d, addDays(START, 3))
    expect(compute(d, today)).toEqual(a)
  })
  it('a quest edit only changes today and later', () => {
    const d = newData()
    for (let i = 0; i < 4; i++) doAll(d, addDays(START, i))
    const today = addDays(START, 5)
    const before = compute(d, today)
    const edit = addDays(START, 4)
    const read = d.quests.find((x) => x.id === 'retell')!
    read.versions.push({ ...read.versions[0], from: edit, xp: 40 })
    const after = compute(d, today)
    for (let i = 0; i < 4; i++) expect(after.days[i]).toEqual(before.days[i])
    expect(after.days[4].available).toBe(before.days[4].available + 30)
  })
  it('a deleted quest is gone from that day on, not before', () => {
    const d = newData()
    const deo = d.quests.find((x) => x.id === 'deo')!
    deo.versions.push({ ...deo.versions[0], from: addDays(START, 2), deleted: true })
    const c = compute(d, addDays(START, 3))
    expect(c.days[1].quests.some((q) => q.id === 'deo')).toBe(true)
    expect(c.days[2].quests.some((q) => q.id === 'deo')).toBe(false)
  })
})

describe('backup', () => {
  it('export then import returns the same data', () => {
    const d = newData()
    for (let i = 0; i < 5; i++) doAll(d, addDays(START, i))
    const text = JSON.stringify(makeBackup(d, undefined, new Date('2027-01-05T12:00:00Z')))
    const r = parseBackup(text)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.backup.data).toEqual(d)
      expect(r.summary.days).toBe(5)
      expect(compute(r.backup.data, addDays(START, 4))).toEqual(compute(d, addDays(START, 4)))
    }
  })
  it('keeps photos only when included', () => {
    const d = newData()
    const withPhotos = parseBackup(JSON.stringify(makeBackup(d, [{ id: 'p1', month: '2027-01' }], new Date())))
    expect(withPhotos.ok && withPhotos.summary.photos).toBe(1)
    const without = parseBackup(JSON.stringify(makeBackup(d, undefined, new Date())))
    expect(without.ok && without.summary.photos).toBe(0)
  })
  it('refuses broken or foreign files with a plain message', () => {
    expect(parseBackup('hello').ok).toBe(false)
    expect(parseBackup('{"format":"other"}').ok).toBe(false)
    const d = newData()
    const bad = JSON.parse(JSON.stringify(makeBackup(d, undefined, new Date())))
    bad.data.profile.startDate = 'yesterday'
    const r = parseBackup(JSON.stringify(bad))
    expect(r.ok).toBe(false)
    const newer = { ...makeBackup(d, undefined, new Date()), version: 99 }
    expect(parseBackup(JSON.stringify(newer)).ok).toBe(false)
  })
})

import { monthSummary, radarPercents, statTotals, series, prevMonth, nextMonth } from './stats'

describe('stats for the Status and Progress tabs', () => {
  it('radar is percent of available XP per stat over finished days', () => {
    const d = newData()
    doAll(d, START)
    d.days[addDays(START, 1)] = { day: addDays(START, 1), done: {}, sleepHours: 0 } // empty day
    const c = compute(d, addDays(START, 2))
    const r = radarPercents(c)
    expect(r.look).toBe(50)
    expect(r.talk).toBe(50)
    expect(r.code).toBe(50)
  })
  it('stat totals add up quest XP and bonuses per stat', () => {
    const d = newData()
    doAll(d, START)
    const t = statTotals(compute(d, START))
    expect(t.look).toBe(70 + 5)
    expect(t.body).toBe(70)
    expect(t.mind).toBe(30 + 5)
    expect(t.talk).toBe(10)
    expect(t.code).toBe(20)
  })
  it('series returns the last N days or all', () => {
    const d = newData()
    const c = compute(d, addDays(START, 40))
    expect(series(c, 7)).toHaveLength(7)
    expect(series(c, 30)).toHaveLength(30)
    expect(series(c, 'all')).toHaveLength(41)
  })
  it('month summary and month navigation', () => {
    const d = newData()
    for (let i = 0; i < 5; i++) doGoal(d, addDays(START, i))
    const m = monthSummary(compute(d, addDays(START, 4)), '2026-12')
    expect(m.goalDays).toBe(4) // Dec 28, 29, 30, 31
    expect(m.daysLogged).toBe(4)
    expect(prevMonth('2026-01')).toBe('2025-12')
    expect(nextMonth('2026-12')).toBe('2027-01')
  })
})
