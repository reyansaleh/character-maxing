import { useMemo, useState } from 'react'
import { computeAll } from '../engine/game'
import { rewardTitle, rewardView, type Reward } from '../engine/rewards'
import type { Data, Day } from '../engine/types'
import { setClaimed, setCustomReward, setTitle } from '../store'

type Sub = 'rewards' | 'inventory' | 'ach'
const SUBS: { id: Sub; label: string }[] = [
  { id: 'rewards', label: 'Rewards' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'ach', label: 'Titles' },
]

export function Rewards({ data, today, sub, setSub }: { data: Data; today: Day; sub: Sub; setSub: (s: Sub) => void }) {
  const full = useMemo(() => computeAll(data, today), [data, today])
  const view = rewardView(full.level)
  return (
    <main className="screen">
      <nav className="seg small-seg" aria-label="Rewards sections">
        {SUBS.map((s) => (
          <button key={s.id} className={sub === s.id ? 'on' : ''} onClick={() => setSub(s.id)} aria-pressed={sub === s.id}>
            {s.label}
          </button>
        ))}
      </nav>
      {sub === 'rewards' && <RewardList data={data} level={full.level} view={view} today={today} held={full.heldRank} />}
      {sub === 'inventory' && <Inventory data={data} view={view} today={today} />}
      {sub === 'ach' && <Titles data={data} full={full} />}
    </main>
  )
}

function RewardList({ data, level, view, today, held }: { data: Data; level: number; view: ReturnType<typeof rewardView>; today: Day; held?: string }) {
  const next = view.next
  return (
    <>
      <section className="panel">
        <div className="panel-tag">NEXT UNLOCK</div>
        {next ? (
          <>
            <p className="big-line">{rewardTitle(next, data.rewards.custom)}</p>
            <p className="muted">
              Level {next.level}. <b className="text">{view.levelsLeft}</b> level{view.levelsLeft === 1 ? '' : 's'} to go (you are level {level}).
            </p>
          </>
        ) : (
          <p>Everything is unlocked.</p>
        )}
        {held && <p className="warn small">Your level is held at {level} until you pass the {held} job change quest (More, Challenges). XP keeps banking.</p>}
      </section>
      <section className="list panel">
        <div className="panel-tag">ALL REWARDS</div>
        {view.all.map((r) => (
          <RewardRow key={r.id} r={r} data={data} unlocked={r.level <= level} today={today} />
        ))}
      </section>
    </>
  )
}

function RewardRow({ r, data, unlocked, today }: { r: Reward; data: Data; unlocked: boolean; today: Day }) {
  const [edit, setEdit] = useState(false)
  const [text, setText] = useState(data.rewards.custom[r.id] ?? '')
  const claimed = data.rewards.claimed[r.id]
  return (
    <div className={'rw' + (unlocked ? ' on' : '')}>
      <span className="rw-lv">LV {r.level}</span>
      <span className="rw-title">
        {rewardTitle(r, data.rewards.custom)}
        {claimed && <small className="ok"> · claimed</small>}
      </span>
      {r.custom ? (
        <button className="mini" onClick={() => setEdit(!edit)}>
          {edit ? 'Close' : 'Edit'}
        </button>
      ) : (
        <span className="rw-state">{unlocked ? 'Unlocked' : 'Locked'}</span>
      )}
      {edit && (
        <form
          className="rw-edit"
          onSubmit={(e) => {
            e.preventDefault()
            setCustomReward(r.id, text)
            setEdit(false)
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your own reward" aria-label="Your reward" autoFocus />
          <button className="btn primary">Save</button>
        </form>
      )}
      {!unlocked && !claimed && <span hidden>{today}</span>}
    </div>
  )
}

function Inventory({ data, view, today }: { data: Data; view: ReturnType<typeof rewardView>; today: Day }) {
  const items = view.unlocked
  const open = items.filter((r) => !data.rewards.claimed[r.id])
  const done = items.filter((r) => data.rewards.claimed[r.id])
  if (!items.length)
    return (
      <section className="panel">
        <div className="panel-tag">INVENTORY</div>
        <p className="muted">Nothing here yet. Rewards show up here when you reach their level.</p>
      </section>
    )
  const row = (r: Reward) => {
    const c = data.rewards.claimed[r.id]
    return (
      <button key={r.id} className={'row' + (c ? ' done' : '')} onClick={() => setClaimed(r.id, !c, today)} aria-pressed={!!c}>
        <span className="box" />
        <span className="qtext">
          <span className="qtitle">{rewardTitle(r, data.rewards.custom)}</span>
          <span className="qsub">{c ? `Claimed ${c}` : `Unlocked at level ${r.level}. Tap when you have bought it.`}</span>
        </span>
        <span className="qxp lk">{c ? 'claimed' : 'to claim'}</span>
      </button>
    )
  }
  return (
    <>
      <section className="panel">
        <div className="panel-tag">TO CLAIM ({open.length})</div>
        {open.length ? open.map(row) : <p className="muted">All claimed.</p>}
        <p className="muted small">Unclaimed items never expire.</p>
      </section>
      {done.length > 0 && (
        <section className="panel">
          <div className="panel-tag">CLAIMED ({done.length})</div>
          {done.map(row)}
        </section>
      )}
    </>
  )
}

function Titles({ data, full }: { data: Data; full: ReturnType<typeof computeAll> }) {
  const cur = data.game.title
  const got = full.achievements.filter((a) => a.unlocked).length
  return (
    <section className="panel">
      <div className="panel-tag">ACHIEVEMENTS {got}/{full.achievements.length}</div>
      <p className="muted small">Pick the title you want to show on your Status page.</p>
      {full.achievements.map((a) => (
        <button key={a.id} className={'row ach' + (a.unlocked ? '' : ' locked') + (cur === a.id ? ' done' : '')} disabled={!a.unlocked} onClick={() => setTitle(cur === a.id ? null : a.id)}>
          <span className="box" />
          <span className="qtext">
            <span className="qtitle">{a.title}</span>
            <span className="qsub">
              {a.text}
              {!a.unlocked && a.progress ? ` · ${a.progress}` : ''}
            </span>
          </span>
          <span className="qxp lk">{cur === a.id ? 'shown' : a.unlocked ? 'use' : 'locked'}</span>
        </button>
      ))}
    </section>
  )
}
