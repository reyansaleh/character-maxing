import { useRef, useState, type ReactNode } from 'react'
import { loadPhotos } from '../db'
import { makeBackup, parseBackup, type ParseResult } from '../engine/backup'
import { computeAll } from '../engine/game'
import { RANKS } from '../engine/levels'
import { skillText } from '../engine/weekly'
import type { Data, Day } from '../engine/types'
import { finishBook, patchSettings, replaceEverything, setMute, setTheme, useStore } from '../store'
import { Challenges } from './Challenges'
import { Editor } from './Editor'
import { IconChevron } from './icons'
import { Photos } from './Photos'
import { RANK_COLOR, unlockedColors } from './theme'
import { useMemo } from 'react'

export type MoreSub = 'challenges' | 'editor' | 'photos' | 'steps' | 'look' | 'backup' | 'before' | null

export function More({ data, today, sub, setSub }: { data: Data; today: Day; sub: MoreSub; setSub: (s: MoreSub) => void }) {
  const full = useMemo(() => computeAll(data, today), [data, today])
  const needsSkill = skillText(data.settings, today).needsNext
  const badge = full.gates.filter((g) => g.status === 'open').length + full.jobs.filter((j) => j.status === 'held').length + full.candidates.length + (full.currentBoss ? 0 : 1)

  const titles: Record<Exclude<MoreSub, null>, string> = {
    challenges: 'Challenges',
    editor: 'Quest editor',
    photos: 'Progress photos',
    steps: 'Reading and weekly steps',
    look: 'Colour and sound',
    backup: 'Backup and storage',
    before: 'Before and now',
  }

  if (sub) {
    return (
      <main className="screen">
        <header className="ov-head">
          <button className="iconbtn" onClick={() => setSub(null)} aria-label="Back to More">
            <IconChevron dir="left" />
          </button>
          <b>{titles[sub]}</b>
        </header>
        {sub === 'challenges' && <Challenges data={data} today={today} />}
        {sub === 'editor' && <Editor data={data} today={today} />}
        {sub === 'photos' && <Photos data={data} today={today} />}
        {sub === 'steps' && <Steps data={data} today={today} />}
        {sub === 'look' && <Look data={data} rankIndex={full.rankIndex} rank={full.rank} />}
        {sub === 'backup' && (
          <>
            <Backup data={data} />
            <Storage />
          </>
        )}
        {sub === 'before' && <Before data={data} />}
      </main>
    )
  }

  const item = (id: Exclude<MoreSub, null>, label: string, hint: string, extra?: ReactNode) => (
    <button key={id} className="menu" onClick={() => setSub(id)}>
      <span className="qtext">
        <span className="qtitle">{label}</span>
        <span className="qsub">{hint}</span>
      </span>
      {extra}
      <IconChevron dir="right" />
    </button>
  )
  return (
    <main className="screen">
      <section className="panel menulist">
        <div className="panel-tag">MORE</div>
        {item('challenges', 'Challenges', 'Job change, gate, monthly boss, shadow army', badge > 0 ? <span className="badge">{badge}</span> : null)}
        {item('editor', 'Quest editor', 'Add, change, delete and reorder quests')}
        {item('photos', 'Progress photos', 'Monthly photo and weight, compare with a slider')}
        {item('before', 'Before and now', 'Your numbers from the day you started')}
        {item('steps', 'Reading and weekly steps', 'Current book, Talk steps, current skill', needsSkill ? <span className="badge">1</span> : null)}
        {item('look', 'Colour and sound', 'Pick a rank colour, mute the sounds')}
        {item('backup', 'Backup and storage', 'Export, import, keep your data safe')}
      </section>
    </main>
  )
}

function Look({ data, rankIndex, rank }: { data: Data; rankIndex: number; rank: string }) {
  const open = unlockedColors(rankIndex)
  const cur = data.settings.theme && open.includes(data.settings.theme) ? data.settings.theme : null
  return (
    <>
      <section className="panel stack">
        <div className="panel-tag">COLOUR</div>
        <p className="muted small">You can use your rank colour and every colour before it. New ones unlock as you rank up.</p>
        <button className={'btn' + (!cur ? ' primary' : '')} onClick={() => setTheme(null)}>
          Use my rank colour ({rank})
        </button>
        <div className="swatches">
          {RANKS.map((r, i) => {
            const on = i <= rankIndex
            return (
              <button key={r.name} className={'sw' + (cur === r.name ? ' on' : '')} disabled={!on} onClick={() => setTheme(r.name)} aria-pressed={cur === r.name} aria-label={`${r.name} colour${on ? '' : ', locked'}`}>
                <i style={{ background: on ? RANK_COLOR[r.name] : 'transparent' }} />
                <span>{r.name}</span>
              </button>
            )
          })}
        </div>
      </section>
      <section className="panel stack">
        <div className="panel-tag">SOUND</div>
        <label className="check">
          <input type="checkbox" checked={!data.settings.mute} onChange={(e) => setMute(!e.target.checked)} /> Sounds on
        </label>
        <p className="muted small">A ding when you finish a quest, bigger sounds for level ups and rank ups.</p>
      </section>
    </>
  )
}

function Before({ data }: { data: Data }) {
  const { photos } = useStore()
  const p = data.profile
  const last = photos.at(-1)
  const books = p.booksRead + data.settings.booksFinished
  return (
    <section className="panel">
      <div className="panel-tag">BEFORE AND NOW</div>
      <table className="cmp">
        <thead>
          <tr>
            <th></th>
            <th>Before ({p.startDate})</th>
            <th>Now</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Weight</td><td>{p.weight}</td><td>{last ? last.weight : <span className="muted">add in Progress photos</span>}</td></tr>
          <tr><td>Max push-ups</td><td>{p.maxPushups}</td><td>{last?.pushups ?? <span className="muted">add in Progress photos</span>}</td></tr>
          <tr><td>Books read</td><td>{p.booksRead}</td><td>{books}</td></tr>
        </tbody>
      </table>
    </section>
  )
}

function Steps({ data, today }: { data: Data; today: Day }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [talk, setTalk] = useState(data.settings.talk.steps.join('\n'))
  const [skillName, setSkillName] = useState(data.settings.skill.name)
  const [skill, setSkill] = useState(data.settings.skill.steps.join('\n'))
  const [restart, setRestart] = useState(false)
  const needs = skillText(data.settings, today).needsNext
  const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)
  return (
    <>
      <section className="panel stack">
        <div className="panel-tag">READING</div>
        <p>
          Now reading: <b>{data.settings.book}</b>
        </p>
        <p className="muted small">Books finished with this app: {data.settings.booksFinished}</p>
        {open ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (!title.trim()) return
              finishBook(title.trim(), today)
              setOpen(false)
              setTitle('')
            }}
          >
            <label>
              Next book title
              <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            </label>
            <div className="rowbtns">
              <button className="btn primary" disabled={!title.trim()}>Save</button>
              <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <button className="btn" onClick={() => setOpen(true)}>Finished book</button>
        )}
      </section>

      {needs && (
        <section className="panel stack">
          <div className="panel-tag">NEXT SKILL</div>
          <p className="ok">You finished “{data.settings.skill.name}”. Enter your next skill and its 3 weekly steps below, then tick “Start again from step 1 today”.</p>
        </section>
      )}

      <section className="panel stack">
        <div className="panel-tag">TALK STEPS</div>
        <label>
          One per line. It stays on the last line until you edit it.
          <textarea rows={5} value={talk} onChange={(e) => setTalk(e.target.value)} />
        </label>
        <button className="btn" disabled={!lines(talk).length} onClick={() => patchSettings((s) => ({ ...s, talk: { ...s.talk, steps: lines(talk) } }))}>
          Save talk steps
        </button>
      </section>

      <section className="panel stack">
        <div className="panel-tag">CURRENT SKILL</div>
        <label>
          Skill
          <input value={skillName} onChange={(e) => setSkillName(e.target.value)} />
        </label>
        <label>
          Steps (one per line, one per week)
          <textarea rows={5} value={skill} onChange={(e) => setSkill(e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={restart || needs} onChange={(e) => setRestart(e.target.checked)} disabled={needs} /> Start again from step 1 today
        </label>
        <button
          className="btn primary"
          disabled={!lines(skill).length || !skillName.trim()}
          onClick={() => patchSettings((s) => ({ ...s, skill: { name: skillName.trim(), steps: lines(skill), startDay: restart || needs ? today : s.skill.startDay } }))}
        >
          Save skill
        </button>
      </section>
    </>
  )
}

function Backup({ data }: { data: Data }) {
  const [withPhotos, setWithPhotos] = useState(true)
  const [msg, setMsg] = useState<string | null>(null)
  const [parsed, setParsed] = useState<Extract<ParseResult, { ok: true }> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const exportNow = async () => {
    setMsg(null)
    try {
      const photos = withPhotos ? await loadPhotos() : undefined
      const text = JSON.stringify(makeBackup(data, photos, new Date()))
      const name = `character-maxing-${new Date().toISOString().slice(0, 10)}.json`
      const f = new File([text], name, { type: 'application/json' })
      if (navigator.canShare?.({ files: [f] })) {
        try {
          await navigator.share({ files: [f], title: name })
          setMsg('Backup shared. Keep that file somewhere safe.')
          return
        } catch {
          /* cancelled: fall through to download */
        }
      }
      const url = URL.createObjectURL(f)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      setMsg('Backup saved. Keep that file somewhere safe.')
    } catch {
      setMsg('The backup could not be made.')
    }
  }

  const pick = async (f: File | undefined) => {
    setParsed(null)
    setError(null)
    setMsg(null)
    if (!f) return
    const r = parseBackup(await f.text())
    if (r.ok) setParsed(r)
    else setError(r.error)
    if (file.current) file.current.value = ''
  }

  const confirm = async () => {
    if (!parsed) return
    const ok = await replaceEverything(parsed.backup.data, parsed.backup.photos)
    setParsed(null)
    setMsg(ok ? 'Backup loaded. Everything was replaced.' : 'Loading failed. Nothing was changed.')
  }

  return (
    <section className="panel stack">
      <div className="panel-tag">BACKUP</div>
      <label className="check">
        <input type="checkbox" checked={withPhotos} onChange={(e) => setWithPhotos(e.target.checked)} /> Include progress photos
      </label>
      <button className="btn primary" onClick={exportNow}>Export backup</button>
      <button className="btn" onClick={() => file.current?.click()}>Import backup</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {error && <p className="warn small">{error}</p>}
      {msg && <p className="ok small">{msg}</p>}
      {parsed && (
        <div className="confirm">
          <p className="warn">
            This file is for <b>{parsed.summary.name}</b>: {parsed.summary.days} days logged
            {parsed.summary.photos ? `, ${parsed.summary.photos} photos` : ''}. Loading it will <b>replace everything</b> on this phone.
          </p>
          <div className="rowbtns">
            <button className="btn danger" onClick={confirm}>Replace my data</button>
            <button className="btn" onClick={() => setParsed(null)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  )
}

function Storage() {
  const { persisted } = useStore()
  return (
    <section className="panel">
      <div className="panel-tag">STORAGE</div>
      <p className="small">
        Your data stays on this phone. {persisted === true ? 'The browser agreed to keep it.' : persisted === false ? 'The browser did not promise to keep it. Export a backup now and then.' : 'Checking…'}
      </p>
    </section>
  )
}
