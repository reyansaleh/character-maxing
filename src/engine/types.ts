export type Stat = 'look' | 'body' | 'mind' | 'talk' | 'code'
export const STATS: Stat[] = ['look', 'body', 'mind', 'talk', 'code']
export const STAT_LABEL: Record<Stat, string> = { look: 'Look', body: 'Body', mind: 'Mind', talk: 'Talk', code: 'Code' }

/** A day as 'YYYY-MM-DD'. A day runs 3:00 AM to 2:59 AM. */
export type Day = string

export type QuestKind =
  | 'check' // plain tick
  | 'sleep' // I type hours; 8 or more completes it
  | 'hair' // shows that day's hair instruction
  | 'reading' // 1 page, then 3 pages after 7 days in a row
  | 'talk' // changes each week
  | 'skill' // my current skill, changes each week
  | 'page2' // bonus: read a second page
  | 'perfume' // bonus

/** One saved version of a quest. A new version only applies from `from` on, so past days never change. */
export interface QuestVersion {
  from: Day
  name: string
  stat: Stat
  xp: number
  /** 0 = Sunday ... 6 = Saturday */
  days: number[]
  required: boolean
  /** Quests with the same group count as ONE required item (both teeth quests). */
  group?: string
  kind: QuestKind
  bonus?: boolean
  /** Counts as a training session (kickboxing, lift). Used by fatigue, bosses, gates and achievements. */
  training?: boolean
  hint?: string
  order: number
  /** true = the quest was deleted from this day on */
  deleted?: boolean
}

export interface QuestDef {
  id: string
  versions: QuestVersion[]
}

export interface DayLog {
  day: Day
  done: Record<string, boolean>
  sleepHours?: number
  penaltyDone?: boolean
  /** I trained on a day with no training quest (counts for fatigue and achievements, no XP). */
  extraTraining?: boolean
  /** I swapped today's training for a recovery quest (only allowed when fatigue is 70 or more). */
  swapped?: boolean
  /** E gate: no phone in bed tonight. */
  noPhone?: boolean
}

export interface Profile {
  name: string
  startDate: Day
  weight: number
  maxPushups: number
  booksRead: number
  createdAt: string
}

export interface Settings {
  book: string
  booksFinished: number
  /** The day each finished book was marked. */
  bookLog: Day[]
  /** Last level and rank I saw celebrated. */
  lastSeen?: { level: number; rank: string }
  /** Accent colour I picked: a rank name, or null for my current rank. */
  theme: string | null
  skill: { name: string; steps: string[]; startDay: Day }
  talk: { steps: string[]; startDay: Day }
  mute: boolean
}

export interface Boss {
  id: string
  /** 'YYYY-MM' */
  month: string
  kind: 'book' | 'shower' | 'training' | 'custom'
  title: string
  startDay: Day
  /** Custom bosses are ticked by hand. */
  doneOn?: Day
}

export interface Shadow {
  id: string
  questId: string
  name: string
  extractedOn: Day
  /** Set when I sent it back to the daily list. */
  returnedOn?: Day
}

export interface Game {
  /** Achievement id shown as my title */
  title: string | null
  bosses: Boss[]
  /** Job change attempts: rank name -> days I started an attempt */
  jobs: Record<string, Day[]>
  shadows: Shadow[]
}

export interface Rewards {
  /** reward id -> day I marked it claimed */
  claimed: Record<string, Day>
  /** reward id -> my own text (levels 160 and up, and "anything I want") */
  custom: Record<string, string>
}

export interface Data {
  profile: Profile
  settings: Settings
  quests: QuestDef[]
  days: Record<Day, DayLog>
  rewards: Rewards
  game: Game
}

/** A quest as it looks on one particular day. */
export interface ResolvedQuest {
  id: string
  name: string
  stat: Stat
  xp: number
  required: boolean
  group?: string
  kind: QuestKind
  bonus: boolean
  training: boolean
  hint?: string
  order: number
  done: boolean
}

export interface DayResult {
  day: Day
  closed: boolean
  quests: ResolvedQuest[]
  /** Base XP of all quests that were on the list (no bonuses). */
  available: number
  goal: number
  /** Base XP I did, bonuses included (this is what the goal is checked against). */
  base: number
  questBase: number
  bonusBase: number
  multiplier: number
  earned: number
  streakBonusXp: number
  goalHit: boolean
  requiredDone: boolean
  requiredCount: number
  requiredDoneCount: number
  recovery: boolean
  penaltyDay: boolean
  penaltyLocked: boolean
  missed: boolean
  shieldUsed: boolean
  readPages: 1 | 3
  fatigueBefore: number
  fatigueAfter: number
  /** Fatigue was 70 or more going into the day: I may swap training for recovery. */
  swapEligible: boolean
  swapped: boolean
  /** Penalty is stretching instead of push-ups. */
  penaltyStretch: boolean
  trainingSessions: number
  /** Total XP right after this day (before game events). */
  totalAfter: number
  streakBefore: number
  streakAfter: number
  shieldsAfter: number
  byStatBase: Record<Stat, number>
  /** Base XP done from the normal (non-bonus) quests, per stat. */
  byStatQuest: Record<Stat, number>
  /** XP earned per stat (quests times the multiplier, plus bonuses). */
  byStatEarned: Record<Stat, number>
  byStatAvailable: Record<Stat, number>
}

export interface Computed {
  days: DayResult[]
  today: DayResult | undefined
  totalXp: number
  lockedXp: number
  streak: number
  shields: number
  longestStreak: number
  fatigue: number
  level: number
  rank: string
  /** Quest id -> days in a row I did it (only days it was scheduled). */
  questRuns: Record<string, number>
}
