import { RANKS } from './levels'

export interface Reward {
  id: string
  level: number
  title: string
  /** What kind of unlock: rank reward, early unlock, or every-10-levels */
  source: 'rank' | 'early' | 'ten'
  /** I type this one myself */
  custom: boolean
}

const EARLY: [number, string][] = [
  [2, 'Mouthguard and case'],
  [3, 'Ice scraper'],
  [4, 'Jump starter'],
  [5, 'First aid kit'],
  [6, 'Small fire extinguisher'],
  [8, 'Fix heavy bag mount'],
]

const TENS: [number, string][] = [
  [20, 'Wallet'],
  [30, 'Trimmer and body groomer'],
  [40, 'Glove dryer and laundry bag for wraps'],
  [50, 'Surge protector and cable tray'],
  [60, 'Bigger pillow and bedside phone cable'],
  [70, 'Trunk organizer and door seal strip'],
  [80, 'Anker earbuds'],
  [90, 'USB-C hub'],
  [100, 'Dual monitor arm'],
  [110, 'Toolkit and PC air duster'],
  [120, 'Backup gloves'],
  [130, 'Smart plugs'],
  [140, 'Backpack'],
  [150, 'Towel set'],
]

/** Every reward up to a level. From 160 on, every 10 levels is a reward I type myself. */
export function rewardList(upToLevel: number): Reward[] {
  const out: Reward[] = []
  for (const [level, title] of EARLY) out.push({ id: `early-${level}`, level, title, source: 'early', custom: false })
  for (const [level, title] of TENS) out.push({ id: `ten-${level}`, level, title, source: 'ten', custom: false })
  for (let level = 160; level <= Math.max(160, upToLevel + 30); level += 10)
    out.push({ id: `ten-${level}`, level, title: 'My own reward', source: 'ten', custom: true })
  for (const r of RANKS) {
    if (r.name === 'E') continue
    out.push({ id: `rank-${r.name}`, level: r.startLevel, title: `${r.name}-rank: ${r.reward}`, source: 'rank', custom: r.name === 'Shadow Monarch' })
  }
  return out.sort((a, b) => a.level - b.level || a.source.localeCompare(b.source))
}

export const rewardTitle = (r: Reward, custom: Record<string, string>) => (r.custom && custom[r.id]?.trim() ? custom[r.id].trim() : r.title)

export interface RewardView {
  unlocked: Reward[]
  next: Reward | undefined
  levelsLeft: number
  all: Reward[]
}

export function rewardView(level: number): RewardView {
  const all = rewardList(level)
  const unlocked = all.filter((r) => r.level <= level)
  const next = all.find((r) => r.level > level)
  return { unlocked, next, levelsLeft: next ? next.level - level : 0, all }
}
