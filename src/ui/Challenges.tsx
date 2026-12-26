import { useMemo, useState } from 'react'
import { BOSS_KINDS, BOSS_XP, computeAll, JOBS } from '../engine/game'
import type { Data, Day } from '../engine/types'
import { extractShadow, renameShadow, returnShadow, setBoss, setNoPhone, startJob, tickCustomBoss, addQuest } from '../store'
import { blankQuest, QuestForm } from './Editor'
import { dayLabel } from './DayEditor'

export function Challenges({ data, today }: { data: Data; today: Day }) {
  const full = useMemo(() => computeAll(data, today), [data, today])
  return (
    <>
      <Jobs data={data} full={full} today={today} />
      <Gate data={data} full={full} today={today} />
      <Boss data={data} full={full} today={today} />
      <Army data={data} full={full} today={today} />
    </>
  )
}
type F = ReturnType<typeof computeAll>

function Jobs({ full, today }: { data: Data; full: F; today: Day }) {
  const shown = full.jobs.filter((j) => j.status !== 'locked')
  if (!shown.length)
    return (
      <section className="panel">
        <div className="panel-tag">JOB CHANGE</div>
        <p className="muted">A job change quest stands in front of ranks S, National and Shadow Monarch. Your level holds just below the rank until you pass it. None is waiting yet.</p>
      </section>
    )
  return (
    <>
      {shown.map((j) => {
        const d = JOBS.find((x) => x.rank === j.rank)!
        return (
          <section className="panel" key={j.rank}>
            <div className="panel-tag">JOB CHANGE: {j.rank.toUpperCase()}</div>
            <p>Hit the daily goal {d.need} days in a row without using a shield.</p>
            {j.status === 'passed' && <p className="ok">Passed on {j.passedOn}.</p>}
            {j.status === 'held' && (
              <>
                <p className="warn small">Your level is held until you pass. XP keeps banking, and you jump to the level you earned when you pass.{j.failedOn ? ` Last try ended ${j.failedOn}.` : ''}</p>
                <button className="btn primary" onClick={() => startJob(j.rank, today)}>
                  {j.failedOn ? 'Try again today' : 'Start today'}
                </button>
              </>
            )}
            {j.status === 'active' && (
              <>
                <div className="tb-goal">
                  <span>In progress since {j.startedOn}</span>
                  <b>
                    {j.progress} / {d.need} days
                  </b>
                </div>
                <div className="bar">
                  <div style={{ width: `${(j.progress / d.need) * 100}%` }} />
                </div>
                <p className="muted small">A missed day ends the try. You can start again right away.</p>
              </>
            )}
          </section>
        )
      })}
    </>
  )
}

function Gate({ data, full, today }: { data: Data; full: F; today: Day }) {
  const open = full.gates.find((g) => g.status === 'open')
  const past = full.gates.filter((g) => g.status !== 'open').slice(0, 5)
  return (
    <section className="panel">
      <div className="panel-tag">GATE</div>
      {open ? (
        <>
          <p className="big-line">
            {open.def.rank}-rank gate: {open.def.title}
          </p>
          <p>{open.def.text}</p>
          <div className="tb-goal">
            <span>
              {open.daysLeft} day{open.daysLeft === 1 ? '' : 's'} left · {open.def.xp} XP
            </span>
            <b>
              {open.progress} / {open.target}
            </b>
          </div>
          <div className="bar">
            <div style={{ width: `${Math.min(100, (open.progress / open.target) * 100)}%` }} />
          </div>
          {open.def.rank === 'E' && (
            <button className={'row' + (data.days[today]?.noPhone ? ' done' : '')} onClick={() => setNoPhone(today, !data.days[today]?.noPhone)} aria-pressed={!!data.days[today]?.noPhone}>
              <span className="box" />
              <span className="qtext">
                <span className="qtitle">No phone in bed tonight</span>
                <span className="qsub">Tick it once you are in bed without your phone.</span>
              </span>
            </button>
          )}
          <p className="muted small">Optional. Skipping or failing costs nothing.</p>
        </>
      ) : (
        <p className="muted">No gate is open. A new one opens every two weeks and stays open for 7 days.</p>
      )}
      {past.length > 0 && (
        <div className="hist">
          {past.map((g) => (
            <div key={g.k}>
              <span>
                {g.def.rank}: {g.def.title}
              </span>
              <b className={g.status === 'cleared' ? 'ok' : 'muted'}>{g.status === 'cleared' ? `cleared +${g.def.xp}` : 'missed'}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function Boss({ full, today }: { data: Data; full: F; today: Day }) {
  const b = full.currentBoss
  const [custom, setCustom] = useState('')
  return (
    <section className="panel">
      <div className="panel-tag">MONTHLY BOSS · {BOSS_XP} XP</div>
      {b ? (
        <>
          <p className="big-line">{b.boss.title}</p>
          <p className="muted">{b.text}</p>
          {b.done ? (
            <p className="ok">Beaten on {b.doneDay}. +{BOSS_XP} XP</p>
          ) : b.boss.kind === 'custom' ? (
            <button className="btn primary" onClick={() => tickCustomBoss(b.boss.month, today, true)}>
              Mark it done
            </button>
          ) : (
            <>
              <div className="tb-goal">
                <span>Started {b.boss.startDay}</span>
                <b>
                  {b.progress} / {b.target}
                </b>
              </div>
              <div className="bar">
                <div style={{ width: `${(b.progress / b.target) * 100}%` }} />
              </div>
            </>
          )}
          {b.done && b.boss.kind === 'custom' && (
            <button className="btn" onClick={() => tickCustomBoss(b.boss.month, today, false)}>
              Undo
            </button>
          )}
        </>
      ) : (
        <>
          <p>Pick one big challenge for this month.</p>
          {BOSS_KINDS.map((k) => (
            <button key={k.kind} className="btn" onClick={() => setBoss(k.kind, k.title, today)}>
              {k.title}
            </button>
          ))}
          <label>
            Or write your own
            <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="My own boss" />
          </label>
          <button className="btn" disabled={!custom.trim()} onClick={() => setBoss('custom', custom.trim(), today)}>
            Use my own
          </button>
        </>
      )}
      {full.bosses.filter((x) => x.boss.month !== today.slice(0, 7)).length > 0 && (
        <div className="hist">
          {full.bosses
            .filter((x) => x.boss.month !== today.slice(0, 7))
            .map((x) => (
              <div key={x.boss.id}>
                <span>
                  {x.boss.month}: {x.boss.title}
                </span>
                <b className={x.done ? 'ok' : 'muted'}>{x.done ? 'beaten' : 'not beaten'}</b>
              </div>
            ))}
        </div>
      )}
    </section>
  )
}

function Army({ data, full, today }: { data: Data; full: F; today: Day }) {
  const [naming, setNaming] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [harder, setHarder] = useState<{ stat: Parameters<typeof blankQuest>[0]; xp: number } | null>(null)
  const active = full.shadows.filter((s) => !s.returnedOn)
  const gone = full.shadows.filter((s) => s.returnedOn)
  const questName = (id: string) => data.quests.find((q) => q.id === id)?.versions.at(-1)?.name ?? id
  return (
    <section className="panel">
      <div className="panel-tag">SHADOW ARMY ({active.length})</div>
      {harder && (
        <QuestForm
          title="A HARDER QUEST, SAME XP"
          initial={blankQuest(harder.stat, harder.xp)}
          isNew
          onCancel={() => setHarder(null)}
          onSave={(q) => {
            addQuest(q, today)
            setHarder(null)
          }}
        />
      )}
      {!harder && full.candidates.length > 0 && (
        <>
          <p className="ok">These quests are done 30 days in a row. Extract them to your army.</p>
          {full.candidates.map((c) => (
            <div key={c.questId} className="cand">
              <b>{c.name.replace(/^(Morning|Night): /, '')}</b>
              <span className="muted small">{c.run} days in a row</span>
              {naming === c.questId ? (
                <form
                  className="rw-edit"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const def = data.quests.find((q) => q.id === c.questId)
                    const v = def?.versions.at(-1)
                    extractShadow(c.questId, name, today)
                    setNaming(null)
                    setName('')
                    if (v) setHarder({ stat: v.stat, xp: v.xp })
                  }}
                >
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name your shadow" aria-label="Shadow name" autoFocus />
                  <button className="btn primary">Extract</button>
                </form>
              ) : (
                <button className="btn" onClick={() => setNaming(c.questId)}>
                  Extract
                </button>
              )}
            </div>
          ))}
          <p className="muted small">It leaves your daily list from tomorrow. Then you can add a harder quest worth the same XP, or skip that and the goal adjusts by itself.</p>
        </>
      )}
      {!harder && !full.candidates.length && !active.length && <p className="muted">When you finish the same quest 30 scheduled days in a row, you can extract it here as a shadow.</p>}
      {active.map((s) => (
        <div key={s.id} className="cand">
          <b>{s.name}</b>
          <span className="muted small">
            from “{questName(s.questId).replace(/^(Morning|Night): /, '')}” · {dayLabel(s.extractedOn)}
          </span>
          <div className="rowbtns">
            <button
              className="btn"
              onClick={() => {
                const n = window.prompt('New name for this shadow', s.name)
                if (n) renameShadow(s.id, n)
              }}
            >
              Rename
            </button>
            <button className="btn" onClick={() => returnShadow(s.id, today)}>
              Send back to daily list
            </button>
          </div>
        </div>
      ))}
      {gone.length > 0 && <p className="muted small">Sent back: {gone.map((s) => s.name).join(', ')}</p>}
    </section>
  )
}
