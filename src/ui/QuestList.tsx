import { useState } from 'react'
import { STATS, STAT_LABEL } from '../engine/types'
import type { Data, Day, ResolvedQuest, Stat } from '../engine/types'
import type { Full } from '../engine/game'
import { setExtraTraining, setPenaltyDone, setSleep, setSwapped, toggleQuest } from '../store'
import { IconStar } from './icons'
import { questLabel } from './labels'
import { FATIGUE_HIGH } from '../engine/compute'

let lastStat: Stat | null = null

/** The stat buttons and the list for one day. Used by the Quests tab and by the past-day editor. */
export function QuestList({ data, full, day }: { data: Data; full: Full; day: Day }) {
  const r = full.days.find((d) => d.day === day)
  const [picked, setPicked] = useState<Stat | null>(lastStat)
  if (!r) return null
  const log = data.days[day]
  const stats = STATS.filter((s) => r.quests.some((q) => q.stat === s))
  const auto = stats.find((s) => r.quests.some((q) => q.stat === s && !q.bonus && !q.done)) ?? stats[0]
  const stat = picked && stats.includes(picked) ? picked : auto
  const choose = (s: Stat) => {
    lastStat = s
    setPicked(s)
  }
  const qs = r.quests.filter((q) => q.stat === stat)
  const restDay = !r.quests.some((q) => q.training) && !r.swapped && !r.quests.some((q) => q.name.startsWith('Recovery'))
  return (
    <>
      <nav className="seg" aria-label="Quest groups">
        {stats.map((s) => {
          const list = r.quests.filter((q) => q.stat === s && !q.bonus)
          const n = list.filter((q) => q.done).length
          return (
            <button key={s} className={s === stat ? 'on' : ''} onClick={() => choose(s)} aria-pressed={s === stat}>
              <span>{STAT_LABEL[s]}</span>
              <small className={n === list.length && list.length ? 'ok' : ''}>
                {n}/{list.length}
              </small>
            </button>
          )
        })}
      </nav>
      <section className="list">
        <Groups qs={qs} day={day} data={data} locked={r.penaltyLocked} readPages={r.readPages} sleepHours={log?.sleepHours} />
        {stat === 'body' && restDay && (
          <div className="grp">
            <h2>Extra</h2>
            <button className={'row' + (log?.extraTraining ? ' done' : '')} onClick={() => setExtraTraining(day, !log?.extraTraining)} aria-pressed={!!log?.extraTraining}>
              <span className="box" />
              <span className="qtext">
                <span className="qtitle">I trained anyway today</span>
                <span className="qsub">No XP. It counts for fatigue and your training total. On Saturday it adds extra fatigue.</span>
              </span>
              <span className="qxp lk">no XP</span>
            </button>
          </div>
        )}
      </section>
    </>
  )
}

/** Look quests start with "Morning:" or "Night:". Show them under their own small headings. */
function Groups(p: { qs: ResolvedQuest[]; day: Day; data: Data; locked: boolean; readPages: 1 | 3; sleepHours?: number }) {
  const when = (q: ResolvedQuest) => (q.bonus ? 'Bonus' : /^Morning:/.test(q.name) ? 'Morning' : /^Night:/.test(q.name) ? 'Night' : 'Anytime')
  const order = ['Morning', 'Anytime', 'Night', 'Bonus']
  const groups = order.map((g) => ({ g, items: p.qs.filter((q) => when(q) === g) })).filter((x) => x.items.length)
  const showHeads = groups.length > 1 || groups[0]?.g === 'Bonus'
  return (
    <>
      {groups.map(({ g, items }) => (
        <div key={g} className="grp">
          {showHeads && <h2>{g}</h2>}
          {items.map((q) => (
            <Row key={q.id} q={q} {...p} />
          ))}
        </div>
      ))}
    </>
  )
}

function Row({ q, day, data, locked, readPages, sleepHours }: { q: ResolvedQuest; day: Day; data: Data; locked: boolean; readPages: 1 | 3; sleepHours?: number }) {
  const { title, sub } = questLabel(q, data.settings, day, readPages)
  const xp = <span className={'qxp' + (locked ? ' lk' : '')}>{locked ? 'locked' : `+${q.xp}`}</span>
  if (q.kind === 'sleep') {
    return (
      <div className={'row sleep' + (q.done ? ' done' : '')}>
        <span className="box" />
        <span className="qtext">
          <span className="qtitle">{title}</span>
          <span className="qsub">Type your hours. 8 or more completes it.</span>
        </span>
        <input className="hours" type="number" inputMode="decimal" step="0.5" min="0" max="24" aria-label="Hours slept" value={sleepHours ?? ''} onChange={(e) => setSleep(day, e.target.value === '' ? undefined : Number(e.target.value))} placeholder="hrs" />
        {xp}
      </div>
    )
  }
  return (
    <button className={'row' + (q.done ? ' done' : '')} onClick={() => toggleQuest(day, q.id)} aria-pressed={q.done}>
      <span className="box" />
      <span className="qtext">
        <span className="qtitle">
          {q.required && (
            <span className="star">
              <IconStar />
            </span>
          )}
          {title}
        </span>
        {sub && <span className="qsub">{sub}</span>}
      </span>
      {xp}
    </button>
  )
}

/** Notices for one day: penalty, recovery day, high fatigue and the swap. */
export function DayExtras({ data, full, day }: { data: Data; full: Full; day: Day }) {
  const r = full.days.find((d) => d.day === day)
  if (!r) return null
  const log = data.days[day]
  const hasTraining = r.quests.some((q) => q.training) || r.swapped
  const high = r.fatigueBefore >= FATIGUE_HIGH
  return (
    <>
      {r.penaltyDay && (
        <section className="notice warn-box">
          <button className={'row' + (log?.penaltyDone ? ' done' : '')} onClick={() => setPenaltyDone(day, !log?.penaltyDone)}>
            <span className="box" />
            <span className="qtext">
              <span className="qtitle">{r.penaltyStretch ? 'Penalty: 10 minutes of stretching' : 'Penalty: 50 push-ups, split up however you want'}</span>
              <span className="qsub">
                {r.penaltyStretch ? 'Fatigue is high, so it is stretching today. ' : ''}Other XP stays locked until this is done.
                {full.lockedXp > 0 && day === full.today?.day ? ` ${full.lockedXp} XP locked now.` : ''} Skip it and it disappears tonight, and the XP unlocks anyway.
              </span>
            </span>
          </button>
        </section>
      )}
      {r.recovery && <p className="notice">Two days missed, so no penalty. Finish the required five and the day counts.</p>}
      {high && (
        <section className="notice warn-box">
          <p className="small">Fatigue is {r.fatigueBefore}. Take it easy today.</p>
          {hasTraining && (
            <button className="btn" onClick={() => setSwapped(day, !r.swapped)}>
              {r.swapped ? 'Undo: back to training' : 'Swap training for recovery (stretch 10 min)'}
            </button>
          )}
        </section>
      )}
    </>
  )
}
