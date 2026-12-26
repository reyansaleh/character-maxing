import { dayKey } from '../engine/dates'
import { dayXp } from '../engine/stats'
import { STATS, STAT_LABEL } from '../engine/types'
import type { DayResult, Stat } from '../engine/types'

/** Five-point radar. values are percents 0 to 100. */
export function Radar({ values }: { values: Record<Stat, number> }) {
  const cx = 150, cy = 140, R = 96
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / STATS.length
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const
  }
  const ring = (f: number) => STATS.map((_, i) => pt(i, R * f).join(',')).join(' ')
  const shape = STATS.map((s, i) => pt(i, (R * Math.max(values[s], 2)) / 100).join(',')).join(' ')
  return (
    <svg viewBox="0 0 300 280" className="radar" role="img" aria-label={'Radar: ' + STATS.map((s) => `${STAT_LABEL[s]} ${values[s]} percent`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ring(f)} fill="none" stroke="var(--line)" strokeWidth={f === 1 ? 1.5 : 1} opacity={f === 1 ? 0.9 : 0.45} />
      ))}
      {STATS.map((_, i) => (
        <line key={i} x1={cx} y1={cy} x2={pt(i, R)[0]} y2={pt(i, R)[1]} stroke="var(--line)" opacity="0.45" />
      ))}
      <polygon points={shape} fill="var(--accent)" fillOpacity="0.22" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      {STATS.map((s, i) => {
        const [x, y] = pt(i, (R * Math.max(values[s], 2)) / 100)
        const [lx, ly] = pt(i, R + 26)
        return (
          <g key={s}>
            <circle cx={x} cy={y} r="4" fill="var(--accent)" />
            <text x={lx} y={ly - 3} textAnchor="middle" className="rl">{STAT_LABEL[s]}</text>
            <text x={lx} y={ly + 14} textAnchor="middle" className="rv">{values[s]}%</text>
          </g>
        )
      })}
    </svg>
  )
}

/** XP per day as a line, with the daily goal as a dashed step line. */
export function LineChart({ days }: { days: DayResult[] }) {
  const W = 340, H = 190, L = 34, Rr = 8, T = 10, B = 24
  if (!days.length) return <p className="muted">No days yet.</p>
  const xp = days.map(dayXp)
  const goals = days.map((d) => d.goal)
  const max = Math.max(10, ...xp, ...goals) * 1.1
  const x = (i: number) => L + (days.length === 1 ? (W - L - Rr) / 2 : (i * (W - L - Rr)) / (days.length - 1))
  const y = (v: number) => T + (H - T - B) * (1 - v / max)
  const line = xp.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const area = `${L},${y(0)} ${line} ${x(days.length - 1)},${y(0)}`
  const step = goals.map((g, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(g)}`).join(' ')
  const ticks = [0, Math.round(max / 2 / 10) * 10, Math.round(max / 10) * 10]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="XP per day with the daily goal">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - Rr} y1={y(t)} y2={y(t)} stroke="var(--line)" opacity="0.3" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" className="tick">{t}</text>
        </g>
      ))}
      <polygon points={area} fill="var(--glow)" opacity="0.14" />
      <path d={step} fill="none" stroke="var(--warn)" strokeWidth="2" strokeDasharray="5 4" />
      <polyline points={line} fill="none" stroke="var(--glow)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {days.length <= 31 && xp.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="var(--glow)" />)}
      <text x={L} y={H - 6} className="tick">{days[0].day.slice(5)}</text>
      <text x={W - Rr} y={H - 6} textAnchor="end" className="tick">{days[days.length - 1].day.slice(5)}</text>
    </svg>
  )
}

/** One month as a calendar. Brighter = more XP that day. */
export function Heatmap({ month, days, today, onPick }: { month: string; days: DayResult[]; today: string; onPick?: (day: string) => void }) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1, 12)
  const count = new Date(y, m, 0).getDate()
  const lead = first.getDay()
  const by = new Map(days.map((d) => [d.day, d]))
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)]
  return (
    <div className="heat" role="img" aria-label={`Calendar for ${month}, brighter days earned more XP`}>
      {'SMTWTFS'.split('').map((c, i) => <span key={i} className="hd">{c}</span>)}
      {cells.map((n, i) => {
        if (n === null) return <span key={i} />
        const key = `${month}-${String(n).padStart(2, '0')}`
        const d = by.get(key)
        const ratio = d ? Math.min(1, dayXp(d) / Math.max(1, d.available)) : 0
        const cls = 'hc' + (key === today ? ' today' : '') + (d?.goalHit ? ' hit' : '')
        if (onPick && d)
          return (
            <button key={i} className={cls} style={{ ['--r' as string]: ratio }} onClick={() => onPick(key)} aria-label={`Open ${key}`}>
              {n}
            </button>
          )
        return (
          <span key={i} className={cls} style={{ ['--r' as string]: ratio }}>
            {n}
          </span>
        )
      })}
    </div>
  )
}

export const thisMonth = () => dayKey(new Date()).slice(0, 7)
