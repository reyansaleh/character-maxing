import { HAIR_BY_WEEKDAY } from '../engine/defaultQuests'
import { weekday } from '../engine/dates'
import { skillText, talkText } from '../engine/weekly'
import type { Day, ResolvedQuest, Settings } from '../engine/types'

/** The words shown for a quest. Some quests change with the day or the week. */
export function questLabel(q: ResolvedQuest, s: Settings, day: Day, readPages: 1 | 3): { title: string; sub?: string } {
  switch (q.kind) {
    case 'hair':
      return { title: 'Hair routine for the day', sub: HAIR_BY_WEEKDAY[weekday(day)] }
    case 'reading':
      return { title: `Read ${readPages} page${readPages === 1 ? '' : 's'}`, sub: s.book }
    case 'talk': {
      const t = talkText(s, day)
      return { title: 'Talk quest of the week', sub: `Step ${t.step}: ${t.text}` }
    }
    case 'skill': {
      const t = skillText(s, day)
      return { title: `10 minutes on my skill: ${t.name}`, sub: t.needsNext ? 'Pick your next skill below' : `Step ${t.step} of ${t.total}: ${t.text}` }
    }
    default:
      const t = q.name.replace(/^(Bonus|Morning|Night): /, '')
      return { title: t[0].toUpperCase() + t.slice(1), sub: q.hint }
  }
}
