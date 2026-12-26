import type { Day, QuestDef, QuestKind, Settings, Stat } from './types'

const ALL = [0, 1, 2, 3, 4, 5, 6]
const NOT_SAT = [0, 1, 2, 3, 4, 5]

let order = 0
function q(
  id: string,
  from: Day,
  name: string,
  stat: Stat,
  xp: number,
  opts: { days?: number[]; required?: boolean; group?: string; kind?: QuestKind; bonus?: boolean; training?: boolean; hint?: string } = {},
): QuestDef {
  return {
    id,
    versions: [
      {
        from,
        name,
        stat,
        xp,
        days: opts.days ?? ALL,
        required: opts.required ?? false,
        group: opts.group,
        kind: opts.kind ?? 'check',
        bonus: opts.bonus,
        training: opts.training,
        hint: opts.hint,
        order: order++,
      },
    ],
  }
}

export function defaultQuests(from: Day): QuestDef[] {
  order = 0
  return [
    // Look: 70 XP
    q('brush_am', from, 'Morning: brush teeth 2 minutes, scrape tongue', 'look', 10, { required: true, group: 'teeth' }),
    q('shower_am', from, 'Morning: shower, or wash face with cleanser', 'look', 5),
    q('moist_am', from, 'Morning: moisturizer', 'look', 5),
    q('deo', from, 'Morning: deodorant', 'look', 5),
    q('outfit_wear', from, 'Morning: wear the outfit I laid out', 'look', 10),
    q('floss_pm', from, 'Night: floss, then brush 2 minutes', 'look', 10, { required: true, group: 'teeth' }),
    q('skin_pm', from, 'Night: cleanser, Rogaine, moisturizer', 'look', 10, { hint: 'Rogaine is night only' }),
    q('hair', from, 'Hair routine for the day', 'look', 5, { kind: 'hair' }),
    q('outfit_lay', from, "Night: lay out tomorrow's full outfit, shoes included", 'look', 10, { required: true }),
    // Body: 70 XP (20 on Saturday)
    q('kick', from, 'Kickboxing', 'body', 30, { days: [1, 2, 3, 5], training: true }),
    q('lift', from, 'Lift (Nippard program)', 'body', 30, { days: [4, 0], training: true }),
    q('shower_post', from, 'Shower right after training, before sitting down or touching my phone', 'body', 20, {
      days: NOT_SAT,
      required: true,
    }),
    q('sleep', from, 'Sleep 8 hours', 'body', 20, { kind: 'sleep', hint: 'Type your hours. 8 or more completes it.' }),
    // Mind: 30 XP
    q('read', from, 'Read 1 page', 'mind', 10, { kind: 'reading', required: true }),
    q('retell', from, 'Tell Claude what it said in my own words', 'mind', 10),
    q('write2', from, 'Write two lines: what I learned, how I will use it', 'mind', 10, { hint: 'Just tick it. Write the lines somewhere else.' }),
    // Talk: 10 XP
    q('talk', from, 'Talk quest of the week', 'talk', 10, { kind: 'talk' }),
    // Code: 20 XP
    q('skill10', from, '10 minutes on my current skill', 'code', 10, { kind: 'skill', required: true }),
    q('word', from, 'Kept my word: did what I said I would do, or gave a real time', 'code', 5),
    q('check', from, 'Honest check at night: what I hit, what I missed', 'code', 5),
    // Daily bonuses
    q('page2', from, 'Bonus: read a second page', 'mind', 5, { kind: 'page2', bonus: true }),
    q('perfume', from, 'Bonus: wore perfume when going out', 'look', 5, {
      kind: 'perfume',
      bonus: true,
      hint: '2 sprays going out, 1 light spray before MMA.',
    }),
  ]
}

export function defaultSettings(startDay: Day): Settings {
  return {
    book: 'The Way of the Superior Man',
    booksFinished: 0,
    bookLog: [],
    lastSeen: { level: 1, rank: 'E' },
    theme: null,
    skill: {
      name: 'Learning how to dress',
      startDay,
      steps: [
        'Color matching: build one outfit a day, 3 colors max',
        'Fit: learn where shoulders, sleeves and pants should sit',
        'Put together 5 full outfits with shoes, and take a picture of each',
      ],
    },
    talk: {
      startDay,
      steps: [
        'Say hi first to one person a day',
        'Ask one person a real question and listen to the full answer',
        'Keep a conversation going for 5 minutes',
        "Start a conversation with someone I don't know",
      ],
    },
    mute: false,
  }
}

export const HAIR_BY_WEEKDAY: Record<number, string> = {
  0: 'Deep condition, oil, bonnet',
  1: 'Water rinse only, after kickboxing',
  2: 'Water rinse only, after kickboxing',
  3: 'Water rinse only, after kickboxing',
  4: 'Co-wash, oil, bonnet',
  5: 'Water rinse only, after kickboxing',
  6: 'Bonnet at night',
}

export const emptyRewards = () => ({ claimed: {}, custom: {} })
export const emptyGame = () => ({ title: null, bosses: [], jobs: {}, shadows: [] })
