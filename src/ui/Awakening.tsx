import { useState } from 'react'
import { dayKey } from '../engine/dates'
import { awaken } from '../store'

export function Awakening() {
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState(dayKey(new Date()))
  const [weight, setWeight] = useState('')
  const [pushups, setPushups] = useState('')
  const [books, setBooks] = useState('')
  const [busy, setBusy] = useState(false)

  const ok = name.trim() && weight !== '' && pushups !== '' && books !== '' && startDate
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true)
    await awaken({
      name: name.trim(),
      startDate,
      weight: Number(weight),
      maxPushups: Number(pushups),
      booksRead: Number(books),
    })
    setBusy(false)
  }

  return (
    <main className="screen center">
      <form className="panel awaken" onSubmit={submit}>
        <div className="panel-tag">AWAKENING</div>
        <h1>Player setup</h1>
        <p className="muted">These numbers are saved as your “before”. You can compare them with today later.</p>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </label>
        <label>
          Start date
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label>
          Weight (any unit, use the same one every time)
          <input type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label>
          Max push-ups in one go
          <input type="number" inputMode="numeric" min="0" value={pushups} onChange={(e) => setPushups(e.target.value)} />
        </label>
        <label>
          Books read so far
          <input type="number" inputMode="numeric" min="0" value={books} onChange={(e) => setBooks(e.target.value)} />
        </label>
        <button className="btn primary big" disabled={!ok || busy}>
          Begin
        </button>
      </form>
    </main>
  )
}
