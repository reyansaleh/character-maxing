import { useMemo } from 'react'
import { computeAll } from '../engine/game'
import { FATIGUE_HIGH } from '../engine/compute'
import { levelProgress, xpForLevel } from '../engine/levels'
import { skillText } from '../engine/weekly'
import type { Data, Day } from '../engine/types'
import { IconFlame, IconShield } from './icons'
import { DayExtras, QuestList } from './QuestList'
import type { Go } from './App'

export function Quests({ data, today, go }: { data: Data; today: Day; go: Go }) {
  const full = useMemo(() => computeAll(data, today), [data, today])
  const r = full.today
  if (!r) {
    return (
      <main className="screen">
        <div className="panel">
          <div className="panel-tag">NOT STARTED</div>
          <p>Your start date is {data.profile.startDate}. Come back then.</p>
        </div>
      </main>
    )
  }
  const lvl = full.level
  const start = xpForLevel(lvl)
  const lp = levelProgress(full.totalXp)
  const held = !!full.heldRank && lp.level !== lvl
  const into = held ? Math.min(full.totalXp - start, 1e9) : lp.into
  const pct = held ? 100 : (into / lp.need) * 100
  const goalPct = r.recovery ? (r.requiredCount ? r.requiredDoneCount / r.requiredCount : 0) : Math.min(1, r.base / Math.max(1, r.goal))
  const skill = skillText(data.settings, today)

  // one short line for everything waiting in Challenges
  const waiting: string[] = []
  if (full.gates.some((g) => g.status === 'open')) waiting.push('gate open')
  if (full.jobs.some((j) => j.status === 'held')) waiting.push('job change ready')
  if (!full.currentBoss) waiting.push('pick this month’s boss')
  if (full.candidates.length) waiting.push(`${full.candidates.length} shadow${full.candidates.length > 1 ? 's' : ''} ready`)

  return (
    <main className="screen">
      <header className="topbar">
        <div className="tb-line">
          <span className="rank-chip">{full.rank}</span>
          <span className="tb-lv">LV {lvl}</span>
          <span className="tb-name">{data.profile.name}</span>
          <span className="tb-right">
            <span className="streak">
              <IconFlame /> {full.streak}
              {r.multiplier > 1 ? <em> ×{r.multiplier}</em> : null}
            </span>
            <span className="shields" aria-label={`${full.shields} shields`}>
              {[0, 1, 2].map((i) => (
                <IconShield key={i} on={i < full.shields} />
              ))}
            </span>
          </span>
        </div>
        <div className="bar thin" title={held ? 'Level held: pass the job change quest' : 'XP to next level'}>
          <div style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
        <div className="tb-goal">
          <span>{r.recovery ? 'Recovery day: required five' : 'Daily goal'}</span>
          <b>{r.recovery ? `${r.requiredDoneCount}/${r.requiredCount}` : `${r.base} / ${r.goal} XP`}</b>
        </div>
        <div className={'bar' + (r.goalHit ? ' full' : '')}>
          <div style={{ width: `${goalPct * 100}%` }} />
        </div>
        <div className="tb-fat">
          <span>Fatigue</span>
          <div className={'bar thin fat' + (full.fatigue >= FATIGUE_HIGH ? ' hi' : '')}>
            <div style={{ width: `${full.fatigue}%` }} />
          </div>
          <b>{full.fatigue}</b>
        </div>
        {r.goalHit && r.streakAfter % 7 === 0 && <p className="ok small">Streak {r.streakAfter}: +50 bonus XP and a shield.</p>}
      </header>

      <DayExtras data={data} full={full} day={today} />
      {skill.needsNext && (
        <button className="notice link" onClick={() => go('more', 'steps')}>
          You finished “{skill.name}”. Tap to pick your next skill.
        </button>
      )}
      {waiting.length > 0 && (
        <button className="notice link soft" onClick={() => go('more', 'challenges')}>
          Challenges: {waiting.join(' · ')}
        </button>
      )}

      <QuestList data={data} full={full} day={today} />
    </main>
  )
}
