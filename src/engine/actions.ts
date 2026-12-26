import { addDays } from './dates'
import { monthEnd } from './game'
import type { Boss, Data, Day, DayLog, QuestDef, QuestVersion, Stat } from './types'

/** Pure edits. Each takes the data and returns new data. Nothing here touches the phone's storage. */

export function latestVersion(def: QuestDef, day: Day): QuestVersion | undefined {
  let v: QuestVersion | undefined
  for (const x of def.versions) if (x.from <= day && (!v || x.from >= v.from)) v = x
  return v
}

function withVersion(def: QuestDef, v: QuestVersion): QuestDef {
  const rest = def.versions.filter((x) => x.from !== v.from)
  return { ...def, versions: [...rest, v].sort((a, b) => a.from.localeCompare(b.from)) }
}

/** All quests that are on my list as of a day (any weekday), in order. For the editor. */
export function allQuests(data: Data, day: Day): { def: QuestDef; v: QuestVersion }[] {
  const out: { def: QuestDef; v: QuestVersion }[] = []
  for (const def of data.quests) {
    const v = latestVersion(def, day)
    if (v && !v.deleted) out.push({ def, v })
  }
  return out.sort((a, b) => a.v.order - b.v.order)
}

export interface QuestInput {
  name: string
  stat: Stat
  xp: number
  days: number[]
  required: boolean
  bonus: boolean
  training: boolean
}

export function addQuest(data: Data, input: QuestInput, today: Day, id = `q_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`): Data {
  const order = data.quests.reduce((m, d) => Math.max(m, ...d.versions.map((v) => v.order)), 0) + 1
  const def: QuestDef = {
    id,
    versions: [{ from: today, name: input.name.trim(), stat: input.stat, xp: input.xp, days: input.days, required: input.required, kind: 'check', bonus: input.bonus || undefined, training: input.training || undefined, order }],
  }
  return { ...data, quests: [...data.quests, def] }
}

export function updateQuest(data: Data, id: string, patch: Partial<QuestInput>, today: Day): Data {
  return {
    ...data,
    quests: data.quests.map((def) => {
      if (def.id !== id) return def
      const cur = latestVersion(def, today) ?? def.versions[def.versions.length - 1]
      const next: QuestVersion = { ...cur, from: today, deleted: false }
      if (patch.name !== undefined) next.name = patch.name.trim()
      if (patch.stat !== undefined) next.stat = patch.stat
      if (patch.xp !== undefined) next.xp = patch.xp
      if (patch.days !== undefined) next.days = patch.days
      if (patch.required !== undefined) next.required = patch.required
      if (patch.bonus !== undefined) next.bonus = patch.bonus || undefined
      if (patch.training !== undefined) next.training = patch.training || undefined
      return withVersion(def, next)
    }),
  }
}

/** Deleting only affects today and later. A quest made today and deleted today just disappears. */
export function deleteQuest(data: Data, id: string, today: Day): Data {
  const def = data.quests.find((d) => d.id === id)
  if (!def) return data
  if (def.versions.every((v) => v.from >= today)) return { ...data, quests: data.quests.filter((d) => d.id !== id) }
  const cur = latestVersion(def, today) ?? def.versions[def.versions.length - 1]
  return { ...data, quests: data.quests.map((d) => (d.id === id ? withVersion(d, { ...cur, from: today, deleted: true }) : d)) }
}

/** Sets a new order from today on. ids is the full list in the order I want. */
export function reorderQuests(data: Data, ids: string[], today: Day): Data {
  let out = data
  ids.forEach((id, i) => {
    const def = out.quests.find((d) => d.id === id)
    const cur = def && latestVersion(def, today)
    if (!def || !cur || cur.order === i) return
    out = { ...out, quests: out.quests.map((d) => (d.id === id ? withVersion(d, { ...cur, from: today, order: i }) : d)) }
  })
  return out
}

/* ---------- shadows ---------- */
export function extractShadow(data: Data, questId: string, name: string, today: Day): Data {
  const def = data.quests.find((d) => d.id === questId)
  const cur = def && latestVersion(def, today)
  if (!def || !cur) return data
  const tomorrow = addDays(today, 1)
  const shadow = { id: `sh_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`, questId, name: name.trim() || cur.name, extractedOn: today }
  return {
    ...data,
    quests: data.quests.map((d) => (d.id === questId ? withVersion(d, { ...cur, from: tomorrow, deleted: true }) : d)),
    game: { ...data.game, shadows: [...data.game.shadows, shadow] },
  }
}

export function returnShadow(data: Data, shadowId: string, today: Day): Data {
  const sh = data.game.shadows.find((s) => s.id === shadowId)
  const def = sh && data.quests.find((d) => d.id === sh.questId)
  if (!sh || !def) return data
  const live = [...def.versions].reverse().find((v) => !v.deleted)
  if (!live) return data
  const tomorrow = addDays(today, 1)
  return {
    ...data,
    quests: data.quests.map((d) => (d.id === sh.questId ? withVersion(d, { ...live, from: tomorrow, deleted: false }) : d)),
    game: { ...data.game, shadows: data.game.shadows.map((s) => (s.id === shadowId ? { ...s, returnedOn: today } : s)) },
  }
}

export function renameShadow(data: Data, shadowId: string, name: string): Data {
  return { ...data, game: { ...data.game, shadows: data.game.shadows.map((s) => (s.id === shadowId ? { ...s, name: name.trim() || s.name } : s)) } }
}

/* ---------- boss, job, book, rewards ---------- */
export function setBoss(data: Data, kind: Boss['kind'], title: string, today: Day): Data {
  const month = today.slice(0, 7)
  const boss: Boss = { id: `boss-${month}`, month, kind, title, startDay: today }
  if (today > monthEnd(month)) return data
  return { ...data, game: { ...data.game, bosses: [...data.game.bosses.filter((b) => b.month !== month), boss] } }
}

export function tickCustomBoss(data: Data, month: string, today: Day, done: boolean): Data {
  return {
    ...data,
    game: { ...data.game, bosses: data.game.bosses.map((b) => (b.month === month && b.kind === 'custom' ? { ...b, doneOn: done ? today : undefined } : b)) },
  }
}

export function startJob(data: Data, rank: string, today: Day): Data {
  const list = data.game.jobs[rank] ?? []
  if (list.includes(today)) return data
  return { ...data, game: { ...data.game, jobs: { ...data.game.jobs, [rank]: [...list, today] } } }
}

export function finishBook(data: Data, nextTitle: string, today: Day): Data {
  return { ...data, settings: { ...data.settings, booksFinished: data.settings.booksFinished + 1, bookLog: [...data.settings.bookLog, today], book: nextTitle.trim() } }
}

export function setClaimed(data: Data, rewardId: string, claimed: boolean, today: Day): Data {
  const c = { ...data.rewards.claimed }
  if (claimed) c[rewardId] = today
  else delete c[rewardId]
  return { ...data, rewards: { ...data.rewards, claimed: c } }
}

export function setCustomReward(data: Data, rewardId: string, text: string): Data {
  return { ...data, rewards: { ...data.rewards, custom: { ...data.rewards.custom, [rewardId]: text } } }
}

export function patchLog(data: Data, day: Day, fn: (l: DayLog) => DayLog): { data: Data; log: DayLog } {
  const log = fn(data.days[day] ?? { day, done: {} })
  return { data: { ...data, days: { ...data.days, [day]: log } }, log }
}
