import { useEffect, useState, type ReactElement } from 'react'
import { compute } from '../engine/compute'
import { clearError, init, useStore, useToday } from '../store'
import { Awakening } from './Awakening'
import { IconMore, IconProgress, IconQuests, IconStatus } from './icons'
import { More } from './More'
import { Progress } from './Progress'
import { Quests } from './Quests'
import { Status } from './Status'
import { applyAccent } from './theme'

type Tab = 'quests' | 'status' | 'progress' | 'more'
const TABS: { id: Tab; label: string; icon: () => ReactElement }[] = [
  { id: 'quests', label: 'Quests', icon: IconQuests },
  { id: 'status', label: 'Status', icon: IconStatus },
  { id: 'progress', label: 'Progress', icon: IconProgress },
  { id: 'more', label: 'More', icon: IconMore },
]

export function App() {
  const { status, data, error } = useStore()
  const today = useToday()
  const [tab, setTab] = useState<Tab>('quests')

  useEffect(() => {
    init()
  }, [])

  const rank = data ? compute(data, today).rank : 'E'
  useEffect(() => {
    applyAccent(rank)
  }, [rank])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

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
          {tab === 'quests' && <Quests data={data} today={today} goMore={() => setTab('more')} />}
          {tab === 'status' && <Status data={data} today={today} />}
          {tab === 'progress' && <Progress data={data} today={today} />}
          {tab === 'more' && <More data={data} today={today} />}
          <nav className="tabs" aria-label="Main">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
                <t.icon />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </>
      )}
    </>
  )
}
