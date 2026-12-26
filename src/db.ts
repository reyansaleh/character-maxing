import { migrate } from './engine/migrate'
import type { Data, DayLog, Game, Profile, QuestDef, Rewards, Settings } from './engine/types'

// All data lives in IndexedDB on this phone. Three stores:
//  meta   = profile, settings, quests (one record each)
//  days   = one record per game day
//  photos = progress photos (used from stage 3)
const NAME = 'character-maxing'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('meta')
      db.createObjectStore('days', { keyPath: 'day' })
      db.createObjectStore('photos', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

const get = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })

export async function loadAll(): Promise<Data | null> {
  const db = await open()
  try {
    const tx = db.transaction(['meta', 'days'], 'readonly')
    const meta = tx.objectStore('meta')
    const [profile, settings, quests, rewards, game, days] = await Promise.all([
      get(meta.get('profile')) as Promise<Profile | undefined>,
      get(meta.get('settings')) as Promise<Settings | undefined>,
      get(meta.get('quests')) as Promise<QuestDef[] | undefined>,
      get(meta.get('rewards')) as Promise<Rewards | undefined>,
      get(meta.get('game')) as Promise<Game | undefined>,
      get(tx.objectStore('days').getAll()) as Promise<DayLog[]>,
    ])
    if (!profile || !settings || !quests) return null
    // older saves (stage 1) get the new fields filled in here
    return migrate({ profile, settings, quests, rewards, game, days: Object.fromEntries(days.map((d) => [d.day, d])) })
  } finally {
    db.close()
  }
}

export async function saveMeta(key: 'profile' | 'settings' | 'quests' | 'rewards' | 'game', value: unknown): Promise<void> {
  const db = await open()
  try {
    const tx = db.transaction('meta', 'readwrite')
    tx.objectStore('meta').put(value, key)
    await done(tx)
  } finally {
    db.close()
  }
}

export async function saveDay(log: DayLog): Promise<void> {
  const db = await open()
  try {
    const tx = db.transaction('days', 'readwrite')
    tx.objectStore('days').put(log)
    await done(tx)
  } finally {
    db.close()
  }
}

export type PhotoRecord = { id: string; [k: string]: unknown }

/** Saves settings, quests, rewards and game in one go (all small). */
export async function saveAllMeta(data: Data): Promise<void> {
  const db = await open()
  try {
    const tx = db.transaction('meta', 'readwrite')
    const m = tx.objectStore('meta')
    m.put(data.profile, 'profile')
    m.put(data.settings, 'settings')
    m.put(data.quests, 'quests')
    m.put(data.rewards, 'rewards')
    m.put(data.game, 'game')
    await done(tx)
  } finally {
    db.close()
  }
}

export async function savePhoto(p: PhotoRecord): Promise<void> {
  const db = await open()
  try {
    const tx = db.transaction('photos', 'readwrite')
    tx.objectStore('photos').put(p)
    await done(tx)
  } finally {
    db.close()
  }
}

export async function deletePhoto(id: string): Promise<void> {
  const db = await open()
  try {
    const tx = db.transaction('photos', 'readwrite')
    tx.objectStore('photos').delete(id)
    await done(tx)
  } finally {
    db.close()
  }
}

export async function loadPhotos(): Promise<PhotoRecord[]> {
  const db = await open()
  try {
    return await get(db.transaction('photos', 'readonly').objectStore('photos').getAll())
  } finally {
    db.close()
  }
}

/** Replaces everything in one transaction. If it fails, nothing changes. Photos are replaced only when given. */
export async function replaceAll(data: Data, photos?: PhotoRecord[]): Promise<void> {
  const db = await open()
  try {
    const tx = db.transaction(['meta', 'days', 'photos'], 'readwrite')
    const meta = tx.objectStore('meta')
    meta.put(data.profile, 'profile')
    meta.put(data.settings, 'settings')
    meta.put(data.quests, 'quests')
    meta.put(data.rewards, 'rewards')
    meta.put(data.game, 'game')
    const days = tx.objectStore('days')
    days.clear()
    for (const d of Object.values(data.days)) days.put(d)
    if (photos) {
      const p = tx.objectStore('photos')
      p.clear()
      for (const x of photos) p.put(x)
    }
    await done(tx)
  } finally {
    db.close()
  }
}
