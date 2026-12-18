// Corva icons: Lucide (ISC licence), mapped to Corva's icon names so screens never import it directly.
import type { SVGProps } from 'react'
import { ChevronLeft, AudioLines, Paperclip, RectangleHorizontal, ArrowDown, Check, ChevronDown, ChevronRight, PanelRight, CircleHelp, Clock, Command, Copy, Ellipsis, FileText, Lightbulb, Mail, Maximize2, MessageSquare, Mic, Monitor, Moon, MousePointer2, PanelLeft, Pin, PinOff, Play, Plus, RotateCw, Search, SendHorizontal, ShieldCheck, SlidersHorizontal, Sparkles, Square, SquarePen, StickyNote, Sun, ThumbsDown, ThumbsUp, Trash2, Users, X } from 'lucide-react'

const ICONS = {
  copy: Copy,
  thumbup: ThumbsUp,
  thumbdown: ThumbsDown,
  refresh: RotateCw,
  arrowdown: ArrowDown,
  sun: Sun,
  more: Ellipsis,
  edit: SquarePen,
  moon: Moon,
  command: Command,
  plus: Plus,
  search: Search,
  chat: MessageSquare,
  agents: Users,
  clock: Clock,
  settings: SlidersHorizontal,
  help: CircleHelp,
  sidebar: PanelLeft,
  monitor: Monitor,
  send: SendHorizontal,
  stop: Square,
  check: Check,
  down: ChevronDown,
  right: ChevronRight,
  left: ChevronLeft,
  close: X,
  trash: Trash2,
  pin: Pin,
  unpin: PinOff,
  shield: ShieldCheck,
  expand: Maximize2,
  sparkle: Sparkles,
  note: StickyNote,
  mail: Mail,
  doc: FileText,
  bulb: Lightbulb,
  play: Play,
  mic: Mic,
  voice: AudioLines,
  clip: Paperclip,
  cursor: MousePointer2,
  dock: PanelRight,
  pill: RectangleHorizontal,
} as const
export type IconName = keyof typeof ICONS
export const ICON_NAMES = Object.keys(ICONS) as IconName[]

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  const C = ICONS[name]
  return <C width={size} height={size} strokeWidth={1.75} aria-hidden {...(rest as object)} />
}
