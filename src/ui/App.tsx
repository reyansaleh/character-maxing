import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { computeAll } from '../engine/game'
import { RANKS } from '../engine/levels'
import { rewardList } from '../engine/rewards'
import { clearError, init, setLastSeen, useStore, useToday } from '../store'
import { Awakening } from './Awakening'
import { DayEditor } from './DayEditor'
import { IconMore, IconProgress, IconQuests, IconRewards, IconStatus } from './icons'
import { LevelUp, type Celebration } from './LevelUp'
import { More, type MoreSub } from './More'
import { Progress } from './Progress'
import { Quests } from './Quests'
import { Rewards } from './Rewards'
import { Status } from './Status'
import { applyAccent, unlockedColors } from './theme'

export type Tab = 'quests' | 'status' | 'progress' | 'rewards' | 'more'
export type Go = (tab: Tab, sub?: string) => void
type RewardsSub = 'rewards' | 'inventory' | 'ach'

const TABS: { id: Tab; label: string; icon: () => ReactElement }[] = [
  { id: 'quests', label: 'Quests', icon: IconQuests },
  { id: 'status', label: 'Status', icon: IconStatus },
  { id: 'progress', label: 'Progress', icon: IconProgress },
  { id: 'rewards', label: 'Rewards', icon: IconRewards },
  { id: 'more', label: 'More', icon: IconMore },
]

export function App() {
  const { status, data, error } = useStore()
  const today = useToday()
  const [tab, setTab] = useState<Tab>('quests')
  const [moreSub, setMoreSub] = useState<MoreSub>(null)
  const [rewardsSub, setRewardsSub] = useState<RewardsSub>('rewards')
  const [editDay, setEditDay] = useState<string | null>(null)
  const [cel, setCel] = useState<Celebration | null>(null)

  useEffect(() => {
    init()
  }, [])

  const full = useMemo(() => (data ? computeAll(data, today) : null), [data, today])

  // accent colour: my pick if I unlocked it, otherwise my rank
  const accent = useMemo(() => {
    if (!full || !data) return 'E'
    const pick = data.settings.theme
    return pick && unlockedColors(full.rankIndex).includes(pick) ? pick : full.rank
  }, [full, data])
  useEffect(() => {
    applyAccent(accent)
  }, [accent])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, moreSub, rewardsSub])

  // level up / rank up celebration
  const seen = data?.settings.lastSeen
  useEffect(() => {
    if (!full || !data || cel) return
    if (!seen) {
      setLastSeen(full.level, full.rank) // first time on the new version: no party for old levels
      return
    }
    if (full.level > seen.level) {
      const rankUp = RANKS.findIndex((r) => r.name === full.rank) > RANKS.findIndex((r) => r.name === seen.rank)
      const unlocked = rewardList(full.level)
        .filter((r) => r.level > seen.level && r.level <= full.level)
        .map((r) => (r.custom ? 'Your own reward' : r.title))
      setCel({ level: full.level, rank: full.rank, rankUp, unlocked })
    } else if (full.level < seen.level) {
      setLastSeen(full.level, full.rank) // a fix moved me down: no party
    }
  }, [full, seen, data, cel])

  const go: Go = (t, sub) => {
    setTab(t)
    if (t === 'more') setMoreSub((sub as MoreSub) ?? null)
    if (t === 'rewards' && sub) setRewardsSub(sub as RewardsSub)
  }

  if (status === 'loading') return <main className="screen center"><div className="muted">Loading…</div></main>
  return (
    <>
      {error && (
        <div className="toast" role="alert" onClick={clearError}>
          {error} <u>OK</u>
        </div>
      )}
      {!data ? (
        <Awakening />
      ) : (
        <>
          {tab === 'quests' && <Quests data={data} today={today} go={go} />}
          {tab === 'status' && <Status data={data} today={today} go={go} />}
          {tab === 'progress' && <Progress data={data} today={today} openDay={setEditDay} />}
          {tab === 'rewards' && <Rewards data={data} today={today} sub={rewardsSub} setSub={setRewardsSub} />}
          {tab === 'more' && <More data={data} today={today} sub={moreSub} setSub={setMoreSub} />}
          <nav className="tabs" aria-label="Main">
            {TABS.map((t) => (
              <button
                key={t.id}
                className={tab === t.id ? 'on' : ''}
                onClick={() => {
                  if (t.id === 'more' && tab === 'more') setMoreSub(null)
                  setTab(t.id)
                }}
                aria-current={tab === t.id ? 'page' : undefined}
              >
                <t.icon />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
          {editDay && <DayEditor data={data} day={editDay} today={today} onClose={() => setEditDay(null)} />}
          {cel && (
            <LevelUp
              c={cel}
              onClose={() => {
                setLastSeen(cel.level, cel.rank)
                setCel(null)
              }}
            />
          )}
        </>
      )}
    </>
  )
}
