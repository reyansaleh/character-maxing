import { useMemo } from 'react'
import { compute } from '../engine/compute'
import { levelProgress } from '../engine/levels'
import { radarPercents, statTotals } from '../engine/stats'
import { STATS, STAT_LABEL } from '../engine/types'
import type { Data, Day } from '../engine/types'
import { Radar } from './charts'

/** One clean screen to screenshot. */
export function Status({ data, today }: { data: Data; today: Day }) {
  const c = useMemo(() => compute(data, today), [data, today])
  const lp = levelProgress(c.totalXp)
  const radar = radarPercents(c)
  const totals = statTotals(c)
  const top = Math.max(1, ...STATS.map((s) => totals[s]))
  return (
    <main className="screen">
      <section className="panel status">
        <div className="panel-tag">STATUS</div>
        <div className="st-head">
          <div>
            <div className="name">{data.profile.name}</div>
            <div className="muted">Level {lp.level} · {c.rank}-rank</div>
          </div>
          <div className="rank-chip big">{c.rank}</div>
        </div>
        <dl className="facts">
          <div><dt>Streak</dt><dd>{c.streak} days</dd></div>
          <div><dt>Best streak</dt><dd>{c.longestStreak} days</dd></div>
          <div><dt>Total XP</dt><dd>{c.totalXp}</dd></div>
        </dl>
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
