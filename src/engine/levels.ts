export interface Rank {
  name: string
  startLevel: number
  xpPerLevel: number
  /** Total XP needed to reach startLevel */
  totalXp: number
  reward: string
}

/** How hard levelling is. 1 = original. 2 = every level costs twice the XP. */
export const LEVEL_COST = 2

const BASE_RANKS: Rank[] = [
  { name: 'E', startLevel: 1, xpPerLevel: 100, totalXp: 0, reward: 'None' },
  { name: 'D', startLevel: 11, xpPerLevel: 150, totalXp: 1000, reward: 'Electric toothbrush and water flosser' },
  { name: 'C', startLevel: 26, xpPerLevel: 200, totalXp: 3250, reward: 'MMA shorts and hand wraps' },
  { name: 'B', startLevel: 46, xpPerLevel: 250, totalXp: 7250, reward: '2 or 3 clothing pieces' },
  { name: 'A', startLevel: 66, xpPerLevel: 300, totalXp: 12250, reward: 'Gaming chair' },
  { name: 'S', startLevel: 86, xpPerLevel: 350, totalXp: 18250, reward: 'Perfume' },
  { name: 'SS', startLevel: 101, xpPerLevel: 400, totalXp: 23500, reward: 'Over-ear headphones' },
  { name: 'SSS', startLevel: 126, xpPerLevel: 450, totalXp: 33500, reward: 'Katana' },
  { name: 'National', startLevel: 151, xpPerLevel: 500, totalXp: 44750, reward: 'RAM upgrade' },
  { name: 'Ruler', startLevel: 201, xpPerLevel: 500, totalXp: 69750, reward: 'GPU' },
  { name: 'Monarch', startLevel: 251, xpPerLevel: 500, totalXp: 94750, reward: 'Queen bed' },
  { name: 'Shadow Monarch', startLevel: 301, xpPerLevel: 500, totalXp: 119750, reward: 'Anything I want' },
]

export const RANKS: Rank[] = BASE_RANKS.map((r) => ({ ...r, xpPerLevel: r.xpPerLevel * LEVEL_COST, totalXp: r.totalXp * LEVEL_COST }))

export function rankForXp(totalXp: number): Rank {
  let r = RANKS[0]
  for (const x of RANKS) if (totalXp >= x.totalXp) r = x
  return r
}

export function levelForXp(totalXp: number): number {
  const xp = Math.max(0, totalXp)
  const r = rankForXp(xp)
  return r.startLevel + Math.floor((xp - r.totalXp) / r.xpPerLevel)
}

export function rankForLevel(level: number): Rank {
  let r = RANKS[0]
  for (const x of RANKS) if (level >= x.startLevel) r = x
  return r
}

/** Total XP needed to reach a level. */
export function xpForLevel(level: number): number {
  const r = rankForLevel(level)
  return r.totalXp + (level - r.startLevel) * r.xpPerLevel
}

export function levelProgress(totalXp: number) {
  const level = levelForXp(totalXp)
  const start = xpForLevel(level)
  const need = rankForLevel(level).xpPerLevel
  return { level, into: Math.max(0, totalXp) - start, need }
}
