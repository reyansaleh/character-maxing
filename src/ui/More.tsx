import { useRef, useState } from 'react'
import { loadPhotos } from '../db'
import { makeBackup, parseBackup, type ParseResult } from '../engine/backup'
import type { Data, Day } from '../engine/types'
import { skillText } from '../engine/weekly'
import { patchSettings, replaceEverything, useStore } from '../store'

export function More({ data, today }: { data: Data; today: Day }) {
  return (
    <main className="screen">
      <Before data={data} />
      <Reading data={data} />
      {skillText(data.settings, today).needsNext && <NextSkill data={data} today={today} />}
      <WeeklySteps data={data} today={today} />
      <Backup data={data} />
      <Storage />
    </main>
  )
}

function Before({ data }: { data: Data }) {
  const p = data.profile
  const books = p.booksRead + data.settings.booksFinished
  return (
    <section className="panel">
      <div className="panel-tag">BEFORE AND NOW</div>
      <table className="cmp">
        <thead>
          <tr><th></th><th>Before ({p.startDate})</th><th>Now</th></tr>
        </thead>
        <tbody>
          <tr><td>Weight</td><td>{p.weight}</td><td className="muted">added with photos</td></tr>
          <tr><td>Max push-ups</td><td>{p.maxPushups}</td><td className="muted">added with photos</td></tr>
          <tr><td>Books read</td><td>{p.booksRead}</td><td>{books}</td></tr>
        </tbody>
      </table>
    </section>
  )
}

function WeeklySteps({ data, today }: { data: Data; today: Day }) {
  const [talk, setTalk] = useState(data.settings.talk.steps.join('\n'))
  const [skillName, setSkillName] = useState(data.settings.skill.name)
  const [skill, setSkill] = useState(data.settings.skill.steps.join('\n'))
  const [restart, setRestart] = useState(false)
  const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)
  return (
    <section className="panel">
      <div className="panel-tag">WEEKLY STEPS</div>
      <label>
        Talk steps (one per line). It stays on the last line until you edit it.
        <textarea rows={5} value={talk} onChange={(e) => setTalk(e.target.value)} />
      </label>
      <button
        className="btn"
        disabled={!lines(talk).length}
        onClick={() => patchSettings((s) => ({ ...s, talk: { ...s.talk, steps: lines(talk) } }))}
      >
        Save talk steps
      </button>
      <label>
        Current skill
        <input value={skillName} onChange={(e) => setSkillName(e.target.value)} />
      </label>
      <label>
        Skill steps (one per line, one per week)
        <textarea rows={5} value={skill} onChange={(e) => setSkill(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={restart} onChange={(e) => setRestart(e.target.checked)} /> Start again from step 1 today
      </label>
      <button
        className="btn"
        disabled={!lines(skill).length || !skillName.trim()}
        onClick={() =>
          patchSettings((s) => ({ ...s, skill: { name: skillName.trim(), steps: lines(skill), startDay: restart ? today : s.skill.startDay } }))
        }
      >
        Save skill
      </button>
    </section>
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
    <section className="panel">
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

function Reading({ data }: { data: Data }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  return (
    <section className="panel">
      <div className="panel-tag">READING</div>
      <p>Now reading: <b>{data.settings.book}</b></p>
      <p className="muted small">Books finished with this app: {data.settings.booksFinished}</p>
      {open ? (
        <form
          className="stack"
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
          <div className="rowbtns">
            <button className="btn primary" disabled={!title.trim()}>Save</button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button className="btn" onClick={() => setOpen(true)}>Finished book</button>
      )}
    </section>
  )
}

function NextSkill({ data, today }: { data: Data; today: Day }) {
  const [name, setName] = useState('')
  const [steps, setSteps] = useState(['', '', ''])
  const ok = name.trim() && steps.every((x) => x.trim())
  return (
    <section className="panel">
      <div className="panel-tag">NEXT SKILL</div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ok) return
          patchSettings((s) => ({ ...s, skill: { name: name.trim(), steps: steps.map((x) => x.trim()), startDay: today } }))
        }}
      >
        <p className="ok">You finished “{data.settings.skill.name}”. Enter your next skill and its 3 weekly steps.</p>
        <label>
          Next skill
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {steps.map((x, i) => (
          <label key={i}>
            Week {i + 1}
            <input value={x} onChange={(e) => setSteps(steps.map((y, j) => (j === i ? e.target.value : y)))} />
          </label>
        ))}
        <button className="btn primary" disabled={!ok}>Start this skill today</button>
      </form>
    </section>
  )
}
