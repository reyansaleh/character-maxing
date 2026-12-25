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

export function applyAccent(rank: string) {
  document.documentElement.style.setProperty('--accent', RANK_COLOR[rank] ?? RANK_COLOR.E)
}
