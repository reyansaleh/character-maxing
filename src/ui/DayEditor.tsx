import { useMemo } from 'react'
import { computeAll } from '../engine/game'
import type { Data, Day } from '../engine/types'
import { IconChevron } from './icons'
import { DayExtras, QuestList } from './QuestList'

export const dayLabel = (day: Day) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

/** Open any past day and correct what I ticked. Everything after it is recalculated. */
export function DayEditor({ data, day, today, onClose }: { data: Data; day: Day; today: Day; onClose: () => void }) {
  const full = useMemo(() => computeAll(data, today), [data, today])
  const r = full.days.find((d) => d.day === day)
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={`Edit ${dayLabel(day)}`}>
      <main className="screen">
        <header className="ov-head">
          <button className="iconbtn" onClick={onClose} aria-label="Back">
            <IconChevron dir="left" />
          </button>
          <div>
            <b>{dayLabel(day)}</b>
            <div className="muted small">{day === today ? 'Today' : 'Fixing a past day. Everything after it is recalculated.'}</div>
          </div>
        </header>
        {r && (
          <section className="panel">
            <div className="panel-tag">THAT DAY</div>
            <div className="tb-goal">
              <span>{r.recovery ? 'Recovery day' : 'Goal'}</span>
              <b>{r.recovery ? `${r.requiredDoneCount}/${r.requiredCount} required` : `${r.base} / ${r.goal} XP`}</b>
            </div>
            <div className={'bar' + (r.goalHit ? ' full' : '')}>
              <div style={{ width: `${Math.min(100, (r.base / Math.max(1, r.goal)) * 100)}%` }} />
            </div>
            <p className="muted small">
              {r.goalHit ? 'Goal hit.' : r.closed ? (r.shieldUsed ? 'Missed. A shield covered it.' : 'Missed.') : 'Still open.'} Earned {r.earned + r.streakBonusXp} XP. Streak after: {r.streakAfter}.
            </p>
          </section>
        )}
        <DayExtras data={data} full={full} day={day} />
        <QuestList data={data} full={full} day={day} />
      </main>
    </div>
  )
}
