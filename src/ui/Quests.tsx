import { useMemo, useState } from 'react'
import { compute } from '../engine/compute'
import { levelProgress, RANKS } from '../engine/levels'
import { skillText } from '../engine/weekly'
import { STATS, STAT_LABEL } from '../engine/types'
import type { Data, Day, ResolvedQuest } from '../engine/types'
import { patchSettings, setPenaltyDone, setSleep, toggleQuest } from '../store'
import { questLabel } from './labels'

export function Quests({ data, today }: { data: Data; today: Day }) {
  const c = useMemo(() => compute(data, today), [data, today])
  const r = c.today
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

  const lp = levelProgress(c.totalXp)
  const next = RANKS.find((x) => x.startLevel > lp.level)
  const goalPct = r.recovery ? (r.requiredCount ? r.requiredDoneCount / r.requiredCount : 0) : Math.min(1, r.base / Math.max(1, r.goal))
  const log = data.days[today]
  const skill = skillText(data.settings, today)

  return (
    <main className="screen">
      <section className="panel hero">
        <div className="panel-tag">PLAYER</div>
        <div className="hero-top">
          <div>
            <div className="name">{data.profile.name}</div>
            <div className="muted small">{next ? `Next rank: ${next.name} at level ${next.startLevel}` : 'Top rank'}</div>
          </div>
          <div className="rank-chip">{c.rank}</div>
        </div>
        <div className="lvl-row">
          <span className="lvl">LV {lp.level}</span>
          <span className="muted small">
            {lp.into} / {lp.need} XP
          </span>
        </div>
        <div className="bar">
          <div style={{ width: `${(lp.into / lp.need) * 100}%` }} />
        </div>
        <div className="stats-row">
          <div>
            <b>{c.streak}</b>
            <span>day streak{r.multiplier > 1 ? ` ×${r.multiplier}` : ''}</span>
          </div>
          <div>
            <b>{'◆'.repeat(c.shields)}{'◇'.repeat(3 - c.shields)}</b>
            <span>shields</span>
          </div>
          <div>
            <b>{c.totalXp}</b>
            <span>total XP</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-tag">{r.recovery ? 'RECOVERY DAY' : 'DAILY GOAL'}</div>
        {r.recovery ? (
          <p className="small">Two days missed. No penalty. Finish just the required five (★) to count today. {r.requiredDoneCount}/{r.requiredCount} done.</p>
        ) : (
          <div className="lvl-row">
            <span className="lvl">
              {r.base} / {r.goal} XP
            </span>
            <span className={r.goalHit ? 'ok small' : 'muted small'}>{r.goalHit ? 'Goal hit' : `${r.goal - r.base} to go`}</span>
          </div>
        )}
        <div className={'bar' + (r.goalHit ? ' full' : '')}>
          <div style={{ width: `${goalPct * 100}%` }} />
        </div>
        {r.goalHit && (r.streakAfter % 7 === 0) && <p className="ok small">Streak {r.streakAfter}: +50 bonus XP and a shield.</p>}
        {c.lockedXp > 0 && <p className="warn small">{c.lockedXp} XP is locked until the penalty is done.</p>}
      </section>

      {r.penaltyDay && (
        <section className="panel warnpanel">
          <div className="panel-tag">PENALTY QUEST</div>
          <button className={'quest' + (log?.penaltyDone ? ' done' : '')} onClick={() => setPenaltyDone(today, !log?.penaltyDone)}>
            <span className="box" />
            <span className="qtext">
              <span className="qtitle">50 push-ups, split up however you want</span>
              <span className="qsub">You can tick other quests, but their XP stays locked until this is done. If you skip it, it disappears at the end of the day and the XP unlocks anyway.</span>
            </span>
          </button>
        </section>
      )}

      {STATS.map((stat) => {
        const qs = r.quests.filter((q) => q.stat === stat && !q.bonus)
        if (!qs.length) return null
        const got = qs.filter((q) => q.done).reduce((s, q) => s + q.xp, 0)
        const all = qs.reduce((s, q) => s + q.xp, 0)
        return (
          <section className="panel" key={stat}>
            <div className="panel-tag">
              {STAT_LABEL[stat].toUpperCase()} <em>{got}/{all}</em>
            </div>
            {qs.map((q) => (
              <QuestRow key={q.id} q={q} day={today} data={data} locked={r.penaltyLocked} readPages={r.readPages} sleepHours={log?.sleepHours} />
            ))}
            {stat === 'mind' && <BookPanel data={data} />}
            {stat === 'code' && skill.needsNext && <NextSkill data={data} today={today} />}
          </section>
        )
      })}

      {r.quests.some((q) => q.bonus) && (
        <section className="panel">
          <div className="panel-tag">BONUS</div>
          {r.quests.filter((q) => q.bonus).map((q) => (
            <QuestRow key={q.id} q={q} day={today} data={data} locked={r.penaltyLocked} readPages={r.readPages} sleepHours={log?.sleepHours} />
          ))}
        </section>
      )}
      <p className="muted small foot">Required five are marked ★. Both teeth quests count as one.</p>
    </main>
  )
}

function QuestRow({ q, day, data, locked, readPages, sleepHours }: { q: ResolvedQuest; day: Day; data: Data; locked: boolean; readPages: 1 | 3; sleepHours?: number }) {
  const { title, sub } = questLabel(q, data.settings, day, readPages)
  const xp = <span className="qxp">{locked ? 'locked' : `+${q.xp}`}</span>
  if (q.kind === 'sleep') {
    return (
      <div className={'quest' + (q.done ? ' done' : '')}>
        <span className="box" />
        <span className="qtext">
          <span className="qtitle">{title}</span>
          <span className="qsub">
            Hours slept
            <input className="hours" type="number" inputMode="decimal" step="0.5" min="0" max="24" value={sleepHours ?? ''} onChange={(e) => setSleep(day, e.target.value === '' ? undefined : Number(e.target.value))} placeholder="0" />
            <br />8 or more completes it
          </span>
        </span>
        {xp}
      </div>
    )
  }
  return (
    <button className={'quest' + (q.done ? ' done' : '')} onClick={() => toggleQuest(day, q.id)} aria-pressed={q.done}>
      <span className="box" />
      <span className="qtext">
        <span className="qtitle">
          {q.required && <b className="star">★ </b>}
          {title}
        </span>
        {sub && <span className="qsub">{sub}</span>}
      </span>
      {xp}
    </button>
  )
}

function BookPanel({ data }: { data: Data }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  return (
    <div className="inline">
      <div className="small muted">
        Book: <b>{data.settings.book}</b> · finished {data.settings.booksFinished}
      </div>
      {open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            patchSettings((s) => ({ ...s, booksFinished: s.booksFinished + 1, book: title.trim() }))
            setOpen(false)
            setTitle('')
          }}
        >
          <label>
            Next book title
            <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </label>
          <div className="row">
            <button className="btn primary" disabled={!title.trim()}>Save</button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button className="btn" onClick={() => setOpen(true)}>Finished book</button>
      )}
    </div>
  )
}

function NextSkill({ data, today }: { data: Data; today: Day }) {
  const [name, setName] = useState('')
  const [steps, setSteps] = useState(['', '', ''])
  const ok = name.trim() && steps.every((s) => s.trim())
  return (
    <form
      className="inline"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        patchSettings((s) => ({ ...s, skill: { name: name.trim(), steps: steps.map((x) => x.trim()), startDay: today } }))
      }}
    >
      <div className="small ok">You finished “{data.settings.skill.name}”. Enter your next skill and its 3 weekly steps.</div>
      <label>
        Next skill
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {steps.map((s, i) => (
        <label key={i}>
          Week {i + 1}
          <input value={s} onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))} />
        </label>
      ))}
      <button className="btn primary" disabled={!ok}>Start this skill today</button>
    </form>
  )
}
