import { daysBetween } from './dates'
import type { Day, Settings } from './types'

/** Weeks since a start day, counted from 0. */
export const weekIndex = (start: Day, day: Day) => Math.max(0, Math.floor(daysBetween(start, day) / 7))

/** Talk: one step per week, and it stays on the last step until I edit it. */
export function talkText(s: Settings, day: Day): { step: number; text: string } {
  const steps = s.talk.steps
  const i = Math.min(weekIndex(s.talk.startDay, day), steps.length - 1)
  return { step: i + 1, text: steps[i] }
}

/** Skill: one step per week. After the last step it asks for my next skill. */
export function skillText(s: Settings, day: Day): { step: number; total: number; text: string; needsNext: boolean; name: string } {
  const steps = s.skill.steps
  const w = weekIndex(s.skill.startDay, day)
  const needsNext = w >= steps.length
  const i = Math.min(w, steps.length - 1)
  return { step: i + 1, total: steps.length, text: steps[i], needsNext, name: s.skill.name }
}
