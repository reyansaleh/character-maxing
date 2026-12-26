import { useEffect, useState, useSyncExternalStore } from 'react'
import { deletePhoto, loadAll, loadPhotos, replaceAll, saveAllMeta, saveDay, savePhoto, type PhotoRecord } from './db'
import * as A from './engine/actions'
import { dayKey } from './engine/dates'
import { defaultQuests, defaultSettings, emptyGame, emptyRewards } from './engine/defaultQuests'
import type { Boss, Data, Day, DayLog, Profile, Settings, Stat } from './engine/types'
import type { QuestInput } from './engine/actions'
import { ding, setMuted } from './sound'

export interface Photo extends PhotoRecord {
  id: string
  /** 'YYYY-MM' */
  month: string
  day: Day
  weight: number
  pushups?: number
  dataUrl: string
}

interface State {
  status: 'loading' | 'ready'
  data: Data | null
  photos: Photo[]
  /** Plain-words problem from the last save, if any. */
  error: string | null
  /** true / false once the browser has answered the "keep my data" request. */
  persisted: boolean | null
}

let state: State = { status: 'loading', data: null, photos: [], error: null, persisted: null }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => {
  state = { ...state, ...p }
  subs.forEach((f) => f())
}

export const useStore = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state,
  )

/** The game day right now. Refreshes itself when 3:00 AM passes. */
export function useToday(): Day {
  const [d, setD] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const tick = () => setD(dayKey(new Date()))
    const id = setInterval(tick, 15000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return d
}

const saveFailed = (e: unknown) => {
  console.error(e)
  set({ error: 'Could not save to this phone. Your last tap may not be kept. Free some space, then try again.' })
}

export async function init() {
  try {
    const data = await loadAll()
    set({ data, status: 'ready', photos: data ? ((await loadPhotos()) as Photo[]) : [] })
    setMuted(!!data?.settings.mute)
    if (data) saveAllMeta(data).catch(saveFailed) // writes migrated fields once
  } catch (e) {
    set({ status: 'ready', error: 'Could not open the saved data on this phone.' })
    console.error(e)
  }
  // Ask the browser not to clear my data.
  try {
    if (navigator.storage?.persist) set({ persisted: (await navigator.storage.persisted()) || (await navigator.storage.persist()) })
  } catch {
    set({ persisted: false })
  }
}

export const clearError = () => set({ error: null })

/** Saves new data. If a day changed, pass it so only that day is written. */
function commit(next: Data, day?: Day, log?: DayLog) {
  set({ data: next, error: null })
  saveAllMeta(next).catch(saveFailed)
  if (day && log) saveDay(log).catch(saveFailed)
}

const cur = () => state.data

export async function awaken(p: Omit<Profile, 'createdAt'>) {
  const data: Data = {
    profile: { ...p, createdAt: new Date().toISOString() },
    settings: defaultSettings(p.startDate),
    quests: defaultQuests(p.startDate),
    days: {},
    rewards: emptyRewards(),
    game: emptyGame(),
  }
  try {
    await replaceAll(data)
    set({ data, error: null, photos: [] })
  } catch (e) {
    saveFailed(e)
  }
}

function patchDay(day: Day, fn: (log: DayLog) => DayLog) {
  const d = cur()
  if (!d) return
  const r = A.patchLog(d, day, fn)
  commit(r.data, day, r.log)
}

export function toggleQuest(day: Day, id: string) {
  patchDay(day, (log) => {
    const done = { ...log.done }
    if (done[id]) delete done[id]
    else {
      done[id] = true
      ding()
    }
    return { ...log, done }
  })
}
export const setSleep = (day: Day, hours: number | undefined) =>
  patchDay(day, (l) => {
    if ((hours ?? 0) >= 8 && (l.sleepHours ?? 0) < 8) ding()
    return { ...l, sleepHours: hours }
  })
export const setPenaltyDone = (day: Day, v: boolean) => patchDay(day, (l) => ({ ...l, penaltyDone: v }))
export const setSwapped = (day: Day, v: boolean) => patchDay(day, (l) => ({ ...l, swapped: v || undefined }))
export const setExtraTraining = (day: Day, v: boolean) => patchDay(day, (l) => ({ ...l, extraTraining: v || undefined }))
export const setNoPhone = (day: Day, v: boolean) => patchDay(day, (l) => ({ ...l, noPhone: v || undefined }))

function edit(fn: (d: Data) => Data) {
  const d = cur()
  if (d) commit(fn(d))
}
export function patchSettings(fn: (s: Settings) => Settings) {
  edit((d) => ({ ...d, settings: fn(d.settings) }))
}
export const addQuest = (input: QuestInput, today: Day) => edit((d) => A.addQuest(d, input, today))
export const updateQuest = (id: string, patch: Partial<QuestInput>, today: Day) => edit((d) => A.updateQuest(d, id, patch, today))
export const deleteQuest = (id: string, today: Day) => edit((d) => A.deleteQuest(d, id, today))
export const reorderQuests = (ids: string[], today: Day) => edit((d) => A.reorderQuests(d, ids, today))
export const extractShadow = (questId: string, name: string, today: Day) => edit((d) => A.extractShadow(d, questId, name, today))
export const returnShadow = (id: string, today: Day) => edit((d) => A.returnShadow(d, id, today))
export const renameShadow = (id: string, name: string) => edit((d) => A.renameShadow(d, id, name))
export const setBoss = (kind: Boss['kind'], title: string, today: Day) => edit((d) => A.setBoss(d, kind, title, today))
export const tickCustomBoss = (month: string, today: Day, done: boolean) => edit((d) => A.tickCustomBoss(d, month, today, done))
export const startJob = (rank: string, today: Day) => edit((d) => A.startJob(d, rank, today))
export const finishBook = (next: string, today: Day) => edit((d) => A.finishBook(d, next, today))
export const setClaimed = (id: string, v: boolean, today: Day) => edit((d) => A.setClaimed(d, id, v, today))
export const setCustomReward = (id: string, text: string) => edit((d) => A.setCustomReward(d, id, text))
export const setTitle = (id: string | null) => edit((d) => ({ ...d, game: { ...d.game, title: id } }))
export const setTheme = (rank: string | null) => patchSettings((s) => ({ ...s, theme: rank }))
export const setMute = (mute: boolean) => {
  setMuted(mute)
  patchSettings((s) => ({ ...s, mute }))
}
export const setLastSeen = (level: number, rank: string) => patchSettings((s) => ({ ...s, lastSeen: { level, rank } }))
export type { Stat }

export async function addPhoto(p: Photo) {
  try {
    // one photo per month: a new one replaces the old one
    const old = state.photos.filter((x) => x.month === p.month)
    await savePhoto(p)
    for (const o of old) if (o.id !== p.id) await deletePhoto(o.id)
    set({ photos: [...state.photos.filter((x) => x.month !== p.month), p].sort((a, b) => a.month.localeCompare(b.month)) })
  } catch (e) {
    saveFailed(e)
  }
}
export async function removePhoto(id: string) {
  try {
    await deletePhoto(id)
    set({ photos: state.photos.filter((x) => x.id !== id) })
  } catch (e) {
    saveFailed(e)
  }
}

export async function replaceEverything(data: Data, photos?: PhotoRecord[]) {
  try {
    await replaceAll(data, photos)
    set({ data, error: null, photos: photos ? (photos as Photo[]) : state.photos })
    return true
  } catch (e) {
    saveFailed(e)
    return false
  }
}
