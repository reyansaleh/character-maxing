import { emptyGame, emptyRewards } from './defaultQuests'
import type { Data } from './types'

/**
 * Brings older saved data (stage 1) up to date. Safe to run on current data.
 * It only fills in what is missing. It never changes what I logged.
 */
export function migrate(raw: Partial<Data> & Pick<Data, 'profile' | 'settings' | 'quests' | 'days'>): Data {
  const s = raw.settings
  const settings = {
    ...s,
    bookLog: s.bookLog ?? [],
    lastSeen: s.lastSeen,
    theme: s.theme ?? null,
  }
  const quests = raw.quests.map((q) => ({
    ...q,
    versions: q.versions.map((v) => ({
      ...v,
      training: v.training ?? (q.id === 'kick' || q.id === 'lift' ? true : undefined),
    })),
  }))
  const game = { ...emptyGame(), ...(raw.game ?? {}) }
  const rewards = { ...emptyRewards(), ...(raw.rewards ?? {}) }
  return { ...raw, settings, quests, game, rewards } as Data
}
