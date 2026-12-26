import { useMemo } from 'react'
import { computeAll } from '../engine/game'
import { levelProgress } from '../engine/levels'
import { radarPercents, statTotals } from '../engine/stats'
import { STATS, STAT_LABEL } from '../engine/types'
import type { Data, Day } from '../engine/types'
import { Radar } from './charts'
import type { Go } from './App'

/** One clean screen to screenshot. */
export function Status({ data, today, go }: { data: Data; today: Day; go: Go }) {
  const c = useMemo(() => computeAll(data, today), [data, today])
  const lp = levelProgress(c.totalXp)
  const radar = radarPercents(c)
  const totals = statTotals(c)
  const top = Math.max(1, ...STATS.map((s) => totals[s]))
  const title = c.achievements.find((a) => a.id === data.game.title && a.unlocked)
  const held = !!c.heldRank
  return (
    <main className="screen">
      <section className="panel status">
        <div className="panel-tag">STATUS</div>
        <div className="st-head">
          <div>
            <div className="name">{data.profile.name}</div>
            <div className="muted">
              Level {c.level} · {c.rank}-rank
            </div>
            <button className="titlebtn" onClick={() => go('rewards', 'ach')}>
              {title ? title.title : 'No title chosen'}
            </button>
          </div>
          <div className="rank-chip big">{c.rank}</div>
        </div>
        <dl className="facts">
          <div><dt>Streak</dt><dd>{c.streak} days</dd></div>
          <div><dt>Best streak</dt><dd>{c.longestStreak} days</dd></div>
          <div><dt>Total XP</dt><dd>{c.totalXp}</dd></div>
        </dl>
        {held && <p className="warn small">Level held until you pass the {c.heldRank} job change quest. XP keeps banking ({lp.level > c.level ? `earned level ${lp.level}` : ''}).</p>}
        <Radar values={radar} />
        <p className="muted small center-t">Share of the XP you could earn, last 30 days</p>
        <div className="statlist">
          {STATS.map((s) => (
            <div key={s} className="srow">
              <span>{STAT_LABEL[s]}</span>
              <div className="bar thin"><div style={{ width: `${(totals[s] / top) * 100}%` }} /></div>
              <b>{totals[s]}</b>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
