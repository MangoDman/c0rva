// Corva's own icon set. 24x24 grid, 1.75 stroke, round caps. Every icon is drawn here, so there is
// no icon dependency. Add an icon by adding its path(s) to PATHS.
import type { SVGProps } from 'react'

const PATHS = {
  copy: 'M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5zM5 14.5v-9A1.5 1.5 0 0 1 6.5 4h8',
  thumbup: 'M7 11v8H4v-8zM7 11l4-7a2 2 0 0 1 2 2.2L12.4 10H18a2 2 0 0 1 2 2.3l-1 5.5A2 2 0 0 1 17 19.5H7',
  thumbdown: 'M7 13V5H4v8zM7 13l4 7a2 2 0 0 0 2-2.2L12.4 14H18a2 2 0 0 0 2-2.3l-1-5.5A2 2 0 0 0 17 4.5H7',
  refresh: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5',
  arrowdown: 'M12 5v14M6 13l6 6 6-6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  edit: 'M5 19l1-4L16.5 4.500a1.800 1.800 0 0 1 2.500 2.500L8.500 17.500zM14.500 6.500l3 3',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  command: 'M9 9V6.5A2.5 2.5 0 1 0 6.5 9zm0 0h6m-6 0v6m6-6V6.5A2.5 2.5 0 1 1 17.5 9zm0 0v6m0 0h2.5a2.5 2.5 0 1 1-2.5 2.5zm0 0H9m0 0H6.5A2.5 2.5 0 1 0 9 17.5z',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.2-4.2',
  chat: 'M20.5 11.5a8 8 0 0 1-11.7 7.1L4 19.8l1.3-4.3A8 8 0 1 1 20.5 11.5z',
  agents: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3.2 19.5a5.8 5.8 0 0 1 11.6 0M16.5 10.4a2.7 2.7 0 1 0-.6-5.3M17.5 14.2a5.2 5.2 0 0 1 3.5 5',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  help: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9M12 16.8h.01',
  sidebar: 'M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM9.5 4v16',
  monitor: 'M5.5 4.5h13a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 14V7a2.5 2.5 0 0 1 2.5-2.5zM8.5 20h7M12 16.5V20',
  send: 'M4.2 11.4L19.5 4.5l-6.9 15.3-2.1-6.4z',
  stop: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  down: 'M6 9.5l6 6 6-6',
  right: 'M9.5 6l6 6-6 6',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  trash: 'M4.5 7h15M9.5 7V5h5v2M6.5 7l.9 12.2a1 1 0 0 0 1 .8h7.2a1 1 0 0 0 1-.8L17.5 7',
  shield: 'M12 3.2l7 2.8v5.3c0 4.4-2.9 7.9-7 9.7-4.1-1.8-7-5.3-7-9.7V6zM9 12l2.2 2.2L15.3 10',
  expand: 'M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5L13 11M4.5 19.5L11 13',
  sparkle: 'M12 3.5l1.9 5.4 5.4 1.9-5.4 1.9L12 18.1l-1.9-5.4-5.4-1.9 5.4-1.9zM18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z',
  note: 'M5 19.5l.9-3.8L16.6 5a1.8 1.8 0 0 1 2.5 0l.9.9a1.8 1.8 0 0 1 0 2.5L9.3 19.1zM14.8 6.8l2.9 2.9',
  mail: 'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5zM3.5 8l8.5 6 8.5-6',
  doc: 'M7 3.5h6.5L19 9v10.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM13.5 3.5V9H19M9 13h6M9 16.5h4',
  bulb: 'M9.5 18h5M10.2 21h3.6M12 3.5a5.8 5.8 0 0 0-3.4 10.5c.6.5 1 1.2 1 2h4.8c0-.8.4-1.5 1-2A5.8 5.8 0 0 0 12 3.5z',
  play: 'M8 5.5l10 6.5-10 6.5z',
  mic: 'M12 3.5a3 3 0 0 1 3 3V11a3 3 0 0 1-6 0V6.5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5M9 20.5h6',
  cursor: 'M6 4l12 6.2-5.2 1.6L10.5 17z',
} as const
export type IconName = keyof typeof PATHS
export const ICON_NAMES = Object.keys(PATHS) as IconName[]

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" data-icon={name} {...rest}><path d={PATHS[name]} /></svg>
}
