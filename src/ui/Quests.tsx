import { useMemo, useState } from 'react'
import { compute } from '../engine/compute'
import { levelProgress } from '../engine/levels'
import { skillText } from '../engine/weekly'
import { STATS, STAT_LABEL } from '../engine/types'
import type { Data, Day, ResolvedQuest, Stat } from '../engine/types'
import { setPenaltyDone, setSleep, toggleQuest } from '../store'
import { IconFlame, IconShield, IconStar } from './icons'
import { questLabel } from './labels'

let lastStat: Stat | null = null

export function Quests({ data, today, goMore }: { data: Data; today: Day; goMore: () => void }) {
  const c = useMemo(() => compute(data, today), [data, today])
  const r = c.today
  const [picked, setPicked] = useState<Stat | null>(lastStat)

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
  const log = data.days[today]
  const skill = skillText(data.settings, today)
  const statsWithQuests = STATS.filter((s) => r.quests.some((q) => q.stat === s))
  // Open the first stat that still has something left, unless I picked one.
  const auto = statsWithQuests.find((s) => r.quests.some((q) => q.stat === s && !q.bonus && !q.done)) ?? statsWithQuests[0]
  const stat = picked && statsWithQuests.includes(picked) ? picked : auto
  const choose = (s: Stat) => {
    lastStat = s
    setPicked(s)
  }
  const goalPct = r.recovery ? (r.requiredCount ? r.requiredDoneCount / r.requiredCount : 0) : Math.min(1, r.base / Math.max(1, r.goal))
  const qs = r.quests.filter((q) => q.stat === stat)

  return (
    <main className="screen">
      <header className="topbar">
        <div className="tb-line">
          <span className="rank-chip">{c.rank}</span>
          <span className="tb-lv">LV {lp.level}</span>
          <span className="tb-name">{data.profile.name}</span>
          <span className="tb-right">
            <span className="streak"><IconFlame /> {c.streak}{r.multiplier > 1 ? <em> ×{r.multiplier}</em> : null}</span>
            <span className="shields" aria-label={`${c.shields} shields`}>
              {[0, 1, 2].map((i) => <IconShield key={i} on={i < c.shields} />)}
            </span>
          </span>
        </div>
        <div className="bar thin" title="XP to next level"><div style={{ width: `${(lp.into / lp.need) * 100}%` }} /></div>
        <div className="tb-goal">
          <span>{r.recovery ? 'Recovery day: required five' : 'Daily goal'}</span>
          <b>{r.recovery ? `${r.requiredDoneCount}/${r.requiredCount}` : `${r.base} / ${r.goal} XP`}</b>
        </div>
        <div className={'bar' + (r.goalHit ? ' full' : '')}><div style={{ width: `${goalPct * 100}%` }} /></div>
        {r.goalHit && r.streakAfter % 7 === 0 && <p className="ok small">Streak {r.streakAfter}: +50 bonus XP and a shield.</p>}
      </header>

      {r.penaltyDay && (
        <section className="notice warn-box">
          <button className={'row' + (log?.penaltyDone ? ' done' : '')} onClick={() => setPenaltyDone(today, !log?.penaltyDone)}>
            <span className="box" />
            <span className="qtext">
              <span className="qtitle">Penalty: 50 push-ups, split up however you want</span>
              <span className="qsub">Other XP stays locked until this is done. {c.lockedXp > 0 ? `${c.lockedXp} XP locked now. ` : ''}Skip it and it disappears tonight, and the XP unlocks anyway.</span>
            </span>
          </button>
        </section>
      )}
      {r.recovery && <p className="notice">Two days missed, so no penalty. Finish the required five (<IconStar size={13} />) and today counts.</p>}
      {skill.needsNext && (
        <button className="notice link" onClick={goMore}>You finished “{skill.name}”. Tap to pick your next skill.</button>
      )}

      <nav className="seg" aria-label="Quest groups">
        {statsWithQuests.map((s) => {
          const list = r.quests.filter((q) => q.stat === s && !q.bonus)
          const n = list.filter((q) => q.done).length
          return (
            <button key={s} className={s === stat ? 'on' : ''} onClick={() => choose(s)} aria-pressed={s === stat}>
              <span>{STAT_LABEL[s]}</span>
              <small className={n === list.length && list.length ? 'ok' : ''}>{n}/{list.length}</small>
            </button>
          )
        })}
      </nav>

      <section className="list">
        <Groups qs={qs} day={today} data={data} locked={r.penaltyLocked} readPages={r.readPages} sleepHours={log?.sleepHours} />
      </section>
    </main>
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
          {q.required && <span className="star"><IconStar /></span>}
          {title}
        </span>
        {sub && <span className="qsub">{sub}</span>}
      </span>
      {xp}
    </button>
  )
}
