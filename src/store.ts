import { useEffect, useState, useSyncExternalStore } from 'react'
import { loadAll, replaceAll, saveDay, saveMeta, type PhotoRecord } from './db'
import { dayKey } from './engine/dates'
import { defaultQuests, defaultSettings } from './engine/defaultQuests'
import type { Data, Day, DayLog, Profile, Settings } from './engine/types'

interface State {
  status: 'loading' | 'ready'
  data: Data | null
  /** Plain-words problem from the last save, if any. */
  error: string | null
  /** true / false once the browser has answered the "keep my data" request. */
  persisted: boolean | null
}

let state: State = { status: 'loading', data: null, error: null, persisted: null }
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
    set({ data: await loadAll(), status: 'ready' })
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

function mutateData(next: Data) {
  set({ data: next, error: null })
}

export async function awaken(p: Omit<Profile, 'createdAt'>) {
  const data: Data = {
    profile: { ...p, createdAt: new Date().toISOString() },
    settings: defaultSettings(p.startDate),
    quests: defaultQuests(p.startDate),
    days: {},
  }
  try {
    await replaceAll(data)
    mutateData(data)
  } catch (e) {
    saveFailed(e)
  }
}

function patchDay(day: Day, fn: (log: DayLog) => DayLog) {
  const data = state.data
  if (!data) return
  const log = fn(data.days[day] ?? { day, done: {} })
  mutateData({ ...data, days: { ...data.days, [day]: log } })
  saveDay(log).catch(saveFailed)
}

export function toggleQuest(day: Day, id: string) {
  patchDay(day, (log) => {
    const done = { ...log.done }
    if (done[id]) delete done[id]
    else done[id] = true
    return { ...log, done }
  })
}

export function setSleep(day: Day, hours: number | undefined) {
  patchDay(day, (log) => ({ ...log, sleepHours: hours }))
}

export function setPenaltyDone(day: Day, v: boolean) {
  patchDay(day, (log) => ({ ...log, penaltyDone: v }))
}

export function patchSettings(fn: (s: Settings) => Settings) {
  const data = state.data
  if (!data) return
  const settings = fn(data.settings)
  mutateData({ ...data, settings })
  saveMeta('settings', settings).catch(saveFailed)
}

export async function replaceEverything(data: Data, photos?: PhotoRecord[]) {
  try {
    await replaceAll(data, photos)
    mutateData(data)
    return true
  } catch (e) {
    saveFailed(e)
    return false
  }
}
