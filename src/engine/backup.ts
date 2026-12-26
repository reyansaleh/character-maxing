import { isDay } from './dates'
import { migrate } from './migrate'
import type { Data } from './types'

export const BACKUP_FORMAT = 'character-maxing-backup'
export const BACKUP_VERSION = 2

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  data: Data
  /** Progress photos, only when I choose to include them. */
  photos?: { id: string; [k: string]: unknown }[]
}

export function makeBackup(data: Data, photos: Backup['photos'] | undefined, now: Date): Backup {
  const b: Backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), data }
  if (photos) b.photos = photos
  return b
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isStr = (x: unknown): x is string => typeof x === 'string'
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

/** Returns a plain-words problem, or null when the data looks right. */
export function checkData(d: unknown): string | null {
  if (!isObj(d)) return 'The data part is missing.'
  const p = d.profile
  if (!isObj(p) || !isStr(p.name) || !isDay(p.startDate) || !isNum(p.weight) || !isNum(p.maxPushups) || !isNum(p.booksRead))
    return 'Your profile is missing or damaged.'
  const s = d.settings
  if (
    !isObj(s) ||
    !isStr(s.book) ||
    !isNum(s.booksFinished) ||
    !isObj(s.skill) ||
    !Array.isArray(s.skill.steps) ||
    !isDay(s.skill.startDay) ||
    !isObj(s.talk) ||
    !Array.isArray(s.talk.steps) ||
    !isDay(s.talk.startDay)
  )
    return 'Your settings are missing or damaged.'
  if (d.rewards !== undefined && !isObj(d.rewards)) return 'The rewards part is damaged.'
  if (d.game !== undefined && !isObj(d.game)) return 'The game part is damaged.'
  if (!Array.isArray(d.quests)) return 'The quest list is missing.'
  for (const q of d.quests) {
    if (!isObj(q) || !isStr(q.id) || !Array.isArray(q.versions) || q.versions.length === 0) return 'A quest is damaged.'
    for (const v of q.versions) {
      if (
        !isObj(v) ||
        !isDay(v.from) ||
        !isStr(v.name) ||
        !isNum(v.xp) ||
        !Array.isArray(v.days) ||
        !['look', 'body', 'mind', 'talk', 'code'].includes(v.stat as string) ||
        !isStr(v.kind)
      )
        return `The quest "${q.id}" is damaged.`
    }
  }
  if (!isObj(d.days)) return 'The day log is missing.'
  for (const [k, v] of Object.entries(d.days)) {
    if (!isDay(k) || !isObj(v) || v.day !== k || !isObj(v.done)) return `The log for ${k} is damaged.`
  }
  return null
}

export type ParseResult =
  | { ok: true; backup: Backup; summary: { name: string; days: number; photos: number; exportedAt: string } }
  | { ok: false; error: string }

/** Checks a backup file before anything is replaced. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This is not a backup file. It could not be read.' }
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, error: 'This file is not a Character Maxing backup.' }
  if (!isNum(raw.version) || raw.version > BACKUP_VERSION)
    return { ok: false, error: 'This backup is from a newer version of the app. Update the app first.' }
  const problem = checkData(raw.data)
  if (problem) return { ok: false, error: problem }
  if (raw.photos !== undefined && (!Array.isArray(raw.photos) || raw.photos.some((p) => !isObj(p) || !isStr(p.id))))
    return { ok: false, error: 'The photos in this backup are damaged.' }
  const backup = raw as unknown as Backup
  backup.data = migrate(backup.data)
  return {
    ok: true,
    backup,
    summary: {
      name: backup.data.profile.name,
      days: Object.keys(backup.data.days).length,
      photos: backup.photos?.length ?? 0,
      exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '',
    },
  }
}
