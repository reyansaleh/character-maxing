import type { ReactNode } from 'react'

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const I = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg {...base} width={size} height={size} aria-hidden="true">{children}</svg>
)

export const IconQuests = () => <I><path d="M9 6h11M9 12h11M9 18h11" /><path d="M3.5 6l1.3 1.3L7 5M3.5 12l1.3 1.3L7 11M3.5 18l1.3 1.3L7 17" /></I>
export const IconStatus = () => <I><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 8l4 2.3v4.4L12 17l-4-2.3v-4.4z" /></I>
export const IconProgress = () => <I><path d="M3 21h18" /><path d="M4 16l5-6 4 3 7-8" /></I>
export const IconRewards = () => <I><rect x="3.5" y="9" width="17" height="11" rx="1" /><path d="M12 9v11M3.5 13h17" /><path d="M12 9C10 9 8 8 8 6.5S9.5 4 11 5s1 4 1 4zM12 9c2 0 4-1 4-2.5S14.5 4 13 5s-1 4-1 4z" /></I>
export const IconMore = () => <I><path d="M4 7h16M4 12h16M4 17h16" /></I>
export const IconStar = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-label="required"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" /></svg>
)
export const IconShield = ({ on }: { on: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></svg>
)
export const IconFlame = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 4.5 6 6 6 11.5a6 6 0 01-12 0c0-2.4 1.2-3.9 2.6-5.2.2 1.7 1 2.7 2 3.2C11 8.8 10.5 5.5 12 2z" /></svg>
)
export const IconChevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <I size={20}><path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></I>
)
