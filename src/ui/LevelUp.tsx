import { useEffect } from 'react'
import { RANK_COLOR } from './theme'
import { levelUpSound, rankUpSound } from '../sound'

export interface Celebration {
  level: number
  rank: string
  rankUp: boolean
  unlocked: string[]
}

/** Full screen. A rank up is bigger than a level up. Tap to close. */
export function LevelUp({ c, onClose }: { c: Celebration; onClose: () => void }) {
  useEffect(() => {
    if (c.rankUp) rankUpSound()
    else levelUpSound()
  }, [c.rankUp])
  const color = RANK_COLOR[c.rank] ?? '#fff'
  return (
    <div className={'celebrate' + (c.rankUp ? ' rank' : '')} style={{ ['--ac' as string]: color }} role="dialog" aria-modal="true" aria-label={c.rankUp ? 'Rank up' : 'Level up'} onClick={onClose}>
      <div className="rays" aria-hidden="true" />
      <div className="ring r1" aria-hidden="true" />
      <div className="ring r2" aria-hidden="true" />
      <div className="cel-body">
        <div className="cel-kicker">{c.rankUp ? 'RANK UP' : 'LEVEL UP'}</div>
        {c.rankUp ? <div className="cel-rank">{c.rank}</div> : null}
        <div className="cel-level">LEVEL {c.level}</div>
        {c.rankUp && <div className="cel-sub">You are now {c.rank}-rank</div>}
        {c.unlocked.length > 0 && (
          <div className="cel-unlock">
            <b>Unlocked</b>
            {c.unlocked.map((u) => (
              <span key={u}>{u}</span>
            ))}
          </div>
        )}
        <div className="cel-tap">Tap to continue</div>
      </div>
    </div>
  )
}
