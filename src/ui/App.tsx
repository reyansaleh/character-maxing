import { useEffect, useState } from 'react'
import { compute } from '../engine/compute'
import { clearError, init, useStore, useToday } from '../store'
import { Awakening } from './Awakening'
import { More } from './More'
import { Quests } from './Quests'
import { applyAccent } from './theme'

type Tab = 'quests' | 'more'

export function App() {
  const { status, data, error } = useStore()
  const today = useToday()
  const [tab, setTab] = useState<Tab>('quests')

  useEffect(() => {
    init()
  }, [])

  const rank = data ? compute(data, today).rank : 'E'
  useEffect(() => applyAccent(rank), [rank])

  if (status === 'loading') return <main className="screen center"><div className="muted">Loading…</div></main>
  return (
    <>
      {error && (
        <div className="toast" role="alert" onClick={clearError}>
          {error} <u>OK</u>
        </div>
      )}
      {!data ? (
        <Awakening />
      ) : (
        <>
          {tab === 'quests' ? <Quests data={data} today={today} /> : <More data={data} today={today} />}
          <nav className="tabs">
            <button className={tab === 'quests' ? 'on' : ''} onClick={() => setTab('quests')}>Quests</button>
            <button className={tab === 'more' ? 'on' : ''} onClick={() => setTab('more')}>More</button>
          </nav>
        </>
      )}
    </>
  )
}
