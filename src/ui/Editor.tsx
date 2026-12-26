import { useState } from 'react'
import { allQuests, type QuestInput } from '../engine/actions'
import { STATS, STAT_LABEL } from '../engine/types'
import type { Data, Day, QuestDef, QuestVersion, Stat } from '../engine/types'
import { addQuest, deleteQuest, reorderQuests, updateQuest } from '../store'

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const AUTO_TEXT = new Set(['hair', 'reading', 'talk', 'skill', 'sleep', 'page2', 'perfume'])

export const blankQuest = (stat: Stat = 'look', xp = 5): QuestInput => ({ name: '', stat, xp, days: [0, 1, 2, 3, 4, 5, 6], required: false, bonus: false, training: false })

/** Add, edit, delete and reorder quests. Changes count from today on. */
export function Editor({ data, today }: { data: Data; today: Day }) {
  const list = allQuests(data, today)
  const [edit, setEdit] = useState<string | 'new' | null>(null)
  const ids = list.map((x) => x.def.id)
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= ids.length) return
    const next = [...ids]
    ;[next[i], next[j]] = [next[j], next[i]]
    reorderQuests(next, today)
  }
  const cur = edit && edit !== 'new' ? list.find((x) => x.def.id === edit) : undefined

  if (edit === 'new' || cur)
    return (
      <QuestForm
        key={edit}
        initial={cur ? toInput(cur.v) : blankQuest()}
        isNew={!cur}
        autoText={cur ? AUTO_TEXT.has(cur.v.kind) : false}
        onCancel={() => setEdit(null)}
        onSave={(q) => {
          if (cur) updateQuest(cur.def.id, q, today)
          else addQuest(q, today)
          setEdit(null)
        }}
        onDelete={cur ? () => {
          deleteQuest(cur.def.id, today)
          setEdit(null)
        } : undefined}
      />
    )

  return (
    <>
      <p className="muted small">Changes start today. Past days never change.</p>
      <button className="btn primary" onClick={() => setEdit('new')}>
        Add a quest
      </button>
      {STATS.map((s) => {
        const items = list.map((x, i) => ({ ...x, i })).filter((x) => x.v.stat === s)
        if (!items.length) return null
        return (
          <section className="panel" key={s}>
            <div className="panel-tag">{STAT_LABEL[s].toUpperCase()}</div>
            {items.map(({ def, v, i }) => (
              <div className="edrow" key={def.id}>
                <button className="edmain" onClick={() => setEdit(def.id)}>
                  <span className="qtitle">{v.name.replace(/^(Bonus|Morning|Night): /, (m) => m)}</span>
                  <span className="qsub">
                    {v.xp} XP · {daysText(v.days)}
                    {v.required ? ' · required' : ''}
                    {v.bonus ? ' · bonus' : ''}
                    {v.training ? ' · training' : ''}
                  </span>
                </button>
                <span className="edmove">
                  <button className="iconbtn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                    ▲
                  </button>
                  <button className="iconbtn" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                    ▼
                  </button>
                </span>
              </div>
            ))}
          </section>
        )
      })}
    </>
  )
}

const toInput = (v: QuestVersion): QuestInput => ({ name: v.name, stat: v.stat, xp: v.xp, days: v.days, required: v.required, bonus: !!v.bonus, training: !!v.training })

function daysText(d: number[]) {
  if (d.length === 7) return 'every day'
  if (d.length === 6 && !d.includes(6)) return 'every day but Saturday'
  return d.map((x) => DAY_NAMES[x].slice(0, 3)).join(' ')
}

export function QuestForm({ initial, isNew, autoText, onSave, onCancel, onDelete, title }: { initial: QuestInput; isNew: boolean; autoText?: boolean; onSave: (q: QuestInput) => void; onCancel: () => void; onDelete?: () => void; title?: string }) {
  const [q, setQ] = useState<QuestInput>(initial)
  const [sure, setSure] = useState(false)
  const ok = q.name.trim() && q.xp > 0 && q.days.length > 0
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) onSave({ ...q, xp: Math.round(q.xp) })
      }}
    >
      <div className="panel-tag">{title ?? (isNew ? 'NEW QUEST' : 'EDIT QUEST')}</div>
      <label>
        Name
        <input value={q.name} onChange={(e) => setQ({ ...q, name: e.target.value })} autoFocus={isNew} />
      </label>
      {autoText && <p className="muted small">This quest’s text changes by itself (day or week). The name here is only a backup.</p>}
      <div>
        <div className="lbl">Group</div>
        <div className="chips">
          {STATS.map((s) => (
            <button type="button" key={s} className={'chip' + (q.stat === s ? ' on' : '')} onClick={() => setQ({ ...q, stat: s })} aria-pressed={q.stat === s}>
              {STAT_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
      <label>
        XP
        <input type="number" inputMode="numeric" min="1" value={q.xp || ''} onChange={(e) => setQ({ ...q, xp: Number(e.target.value) })} />
      </label>
      <div>
        <div className="lbl">Days</div>
        <div className="chips days">
          {DAYS.map((d, i) => (
            <button
              type="button"
              key={i}
              className={'chip' + (q.days.includes(i) ? ' on' : '')}
              aria-label={DAY_NAMES[i]}
              aria-pressed={q.days.includes(i)}
              onClick={() => setQ({ ...q, days: q.days.includes(i) ? q.days.filter((x) => x !== i) : [...q.days, i].sort() })}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={q.required} onChange={(e) => setQ({ ...q, required: e.target.checked })} /> Required (shows a star, counts for recovery days)
      </label>
      <label className="check">
        <input type="checkbox" checked={q.bonus} onChange={(e) => setQ({ ...q, bonus: e.target.checked })} /> Daily bonus (not part of the goal, no streak multiplier)
      </label>
      <label className="check">
        <input type="checkbox" checked={q.training} onChange={(e) => setQ({ ...q, training: e.target.checked })} /> Counts as a training session
      </label>
      <div className="rowbtns">
        <button className="btn primary" disabled={!ok}>
          Save
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        {onDelete &&
          (sure ? (
            <button type="button" className="btn danger" onClick={onDelete}>
              Yes, delete from today
            </button>
          ) : (
            <button type="button" className="btn danger" onClick={() => setSure(true)}>
              Delete
            </button>
          ))}
      </div>
    </form>
  )
}

export type { QuestDef }
