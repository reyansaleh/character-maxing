import { useMemo, useState } from 'react'
import { compute } from '../engine/compute'
import { monthSummary, nextMonth, prevMonth, series, type Range } from '../engine/stats'
import type { Data, Day } from '../engine/types'
import { Heatmap, LineChart } from './charts'
import { IconChevron } from './icons'

const RANGES: { v: Range; label: string }[] = [
  { v: 7, label: '7 days' },
  { v: 30, label: '30 days' },
  { v: 90, label: '90 days' },
  { v: 'all', label: 'All time' },
]

export function Progress({ data, today }: { data: Data; today: Day }) {
  const c = useMemo(() => compute(data, today), [data, today])
  const [range, setRange] = useState<Range>(30)
  const [month, setMonth] = useState(today.slice(0, 7))
  const cur = today.slice(0, 7)
  const a = monthSummary(c, cur)
  const b = monthSummary(c, prevMonth(cur))
  const first = data.profile.startDate.slice(0, 7)
  return (
    <main className="screen">
      <section className="panel">
        <div className="panel-tag">XP PER DAY</div>
        <div className="seg small-seg">
          {RANGES.map((r) => (
            <button key={String(r.v)} className={range === r.v ? 'on' : ''} onClick={() => setRange(r.v)} aria-pressed={range === r.v}>{r.label}</button>
          ))}
        </div>
        <LineChart days={series(c, range)} />
        <p className="legend"><i className="k line" /> XP earned <i className="k goal" /> Daily goal</p>
      </section>

      <section className="panel">
        <div className="panel-tag">CALENDAR</div>
        <div className="monthnav">
          <button className="iconbtn" aria-label="Earlier month" disabled={month <= first} onClick={() => setMonth(prevMonth(month))}><IconChevron dir="left" /></button>
          <b>{new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' })}</b>
          <button className="iconbtn" aria-label="Later month" disabled={month >= cur} onClick={() => setMonth(nextMonth(month))}><IconChevron dir="right" /></button>
        </div>
        <Heatmap month={month} days={c.days} today={today} />
        <p className="muted small center-t">Brighter day = more XP. Outlined = goal hit.</p>
      </section>

      <section className="panel">
        <div className="panel-tag">THIS MONTH VS LAST</div>
        <table className="cmp">
          <thead><tr><th></th><th>Last month</th><th>This month</th></tr></thead>
          <tbody>
            <tr><td>Total XP</td><td>{b.xp}</td><td>{a.xp}</td></tr>
            <tr><td>Goal days</td><td>{b.goalDays}</td><td>{a.goalDays}</td></tr>
            <tr><td>Best day</td><td>{b.best}</td><td>{a.best}</td></tr>
          </tbody>
        </table>
      </section>
    </main>
  )
}
