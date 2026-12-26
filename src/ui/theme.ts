import { RANKS } from '../engine/levels'

/** Accent colour for each rank. */
export const RANK_COLOR: Record<string, string> = {
  E: '#8ea6c4',
  D: '#4ade80',
  C: '#2dd4bf',
  B: '#3b9bff',
  A: '#b06cff',
  S: '#ff4d5e',
  SS: '#ff9a3c',
  SSS: '#ffd23f',
  National: '#f4f7fb',
  Ruler: '#cdd5e0',
  Monarch: '#7a3df0',
  'Shadow Monarch': '#9b6bff',
}

/** Colours I may use: my rank and every rank before it. */
export const unlockedColors = (rankIndex: number) => RANKS.slice(0, rankIndex + 1).map((r) => r.name)

export function applyAccent(rank: string) {
  const root = document.documentElement.style
  root.setProperty('--accent', RANK_COLOR[rank] ?? RANK_COLOR.E)
  // Shadow Monarch is black and violet
  root.setProperty('--bg', rank === 'Shadow Monarch' ? '#000000' : '#04070d')
  root.setProperty('--glow', rank === 'Shadow Monarch' ? '#8a5cf0' : rank === 'Monarch' ? '#6b4be8' : '#2f8cff')
}
