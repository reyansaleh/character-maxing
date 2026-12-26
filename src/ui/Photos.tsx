import { useRef, useState } from 'react'
import type { Data, Day } from '../engine/types'
import { addPhoto, removePhoto, useStore, type Photo } from '../store'

/** Shrinks a photo so it stays small on the phone. Photos never leave the device. */
async function toDataUrl(file: File, max = 1280): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return c.toDataURL('image/jpeg', 0.85)
}

const monthName = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' })

export function Photos({ data, today }: { data: Data; today: Day }) {
  const { photos } = useStore()
  const month = today.slice(0, 7)
  const mine = photos.find((p) => p.month === month)
  const [url, setUrl] = useState<string | null>(null)
  const [weight, setWeight] = useState(mine ? String(mine.weight) : '')
  const [pushups, setPushups] = useState(mine?.pushups !== undefined ? String(mine.pushups) : '')
  const [err, setErr] = useState<string | null>(null)
  const cam = useRef<HTMLInputElement>(null)
  const lib = useRef<HTMLInputElement>(null)

  const pick = async (f: File | undefined) => {
    setErr(null)
    if (!f) return
    try {
      setUrl(await toDataUrl(f))
    } catch {
      setErr('That picture could not be opened. Try another one.')
    }
  }
  const shown = url ?? mine?.dataUrl
  const ok = !!shown && weight !== '' && Number(weight) > 0
  const save = async () => {
    if (!ok || !shown) return
    const p: Photo = { id: mine?.id ?? `ph_${Date.now().toString(36)}`, month, day: today, weight: Number(weight), pushups: pushups === '' ? undefined : Number(pushups), dataUrl: shown }
    await addPhoto(p)
    setUrl(null)
  }

  return (
    <>
      <section className="panel stack">
        <div className="panel-tag">THIS MONTH: {monthName(month).toUpperCase()}</div>
        <p className="muted small">Once a month: take or choose a photo and log your weight. Photos stay on this phone.</p>
        {shown && <img className="shot" src={shown} alt="Progress photo for this month" />}
        <div className="rowbtns">
          <button className="btn" onClick={() => cam.current?.click()}>
            Take photo
          </button>
          <button className="btn" onClick={() => lib.current?.click()}>
            Choose photo
          </button>
        </div>
        <input ref={cam} type="file" accept="image/*" capture="user" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <input ref={lib} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <label>
          Weight (same unit as before)
          <input type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label>
          Max push-ups now (optional)
          <input type="number" inputMode="numeric" value={pushups} onChange={(e) => setPushups(e.target.value)} />
        </label>
        {err && <p className="warn small">{err}</p>}
        <button className="btn primary" disabled={!ok} onClick={save}>
          {mine ? 'Update this month' : 'Save this month'}
        </button>
      </section>

      <Compare photos={photos} data={data} />

      {photos.length > 0 && (
        <section className="panel">
          <div className="panel-tag">ALL MONTHS</div>
          <div className="thumbs">
            {[...photos].reverse().map((p) => (
              <figure key={p.id}>
                <img src={p.dataUrl} alt={`Photo from ${monthName(p.month)}`} />
                <figcaption>
                  {monthName(p.month)}
                  <br />
                  {p.weight}
                  <button className="mini" onClick={() => window.confirm('Delete this photo?') && removePhoto(p.id)}>
                    Delete
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function Compare({ photos, data }: { photos: Photo[]; data: Data }) {
  const [a, setA] = useState(photos[0]?.id ?? '')
  const [b, setB] = useState(photos.at(-1)?.id ?? '')
  const [pos, setPos] = useState(50)
  const pa = photos.find((p) => p.id === a) ?? photos[0]
  const pb = photos.find((p) => p.id === b) ?? photos.at(-1)
  if (photos.length < 2)
    return (
      <section className="panel">
        <div className="panel-tag">COMPARE</div>
        <p className="muted">Save photos in two different months to compare them with a slider.</p>
      </section>
    )
  const opts = photos.map((p) => (
    <option key={p.id} value={p.id}>
      {monthName(p.month)}
    </option>
  ))
  return (
    <section className="panel stack">
      <div className="panel-tag">COMPARE</div>
      <div className="rowbtns two">
        <label>
          Left
          <select value={pa?.id} onChange={(e) => setA(e.target.value)}>{opts}</select>
        </label>
        <label>
          Right
          <select value={pb?.id} onChange={(e) => setB(e.target.value)}>{opts}</select>
        </label>
      </div>
      {pa && pb && (
        <>
          <div className="cmpwrap">
            <img src={pb.dataUrl} alt={`Right: ${monthName(pb.month)}`} />
            <img className="top" src={pa.dataUrl} alt={`Left: ${monthName(pa.month)}`} style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
            <div className="cmpline" style={{ left: `${pos}%` }} />
          </div>
          <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Slide between the two photos" />
          <table className="cmp">
            <thead>
              <tr><th></th><th>{monthName(pa.month)}</th><th>{monthName(pb.month)}</th></tr>
            </thead>
            <tbody>
              <tr><td>Weight</td><td>{pa.weight}</td><td>{pb.weight}</td></tr>
              {(pa.pushups !== undefined || pb.pushups !== undefined) && <tr><td>Push-ups</td><td>{pa.pushups ?? '-'}</td><td>{pb.pushups ?? '-'}</td></tr>}
            </tbody>
          </table>
        </>
      )}
      <span hidden>{data.profile.name}</span>
    </section>
  )
}
