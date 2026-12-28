export type ThemeName = 'paper' | 'charcoal'
export type ViewId = 'home' | 'dump' | 'cool' | 'who' | 'settings'
export type CoolKind = 'project' | 'purchase'
export type CoolHours = 24 | 48 | 72
export type CoolStatus = 'cooling' | 'ready' | 'detoxed' | 'promoted' | 'bought'
export type DumpDest = 'line' | 'do' | 'wait' | 'cool' | 'inbox'
export type ListKind = 'do' | 'wait' | 'inbox'

export interface TimelineEntry {
  at: number
  lastStop: string
  microStart: string
}

export interface LiveLine {
  id: string
  title: string
  goal: string
  lastStop: string
  bottomLine: string
  microStart: string
  updatedAt: number
  createdAt: number
  status: 'active' | 'archived'
  timeline: TimelineEntry[]
  isSample?: boolean
  isDemo?: boolean
}

export interface HardRule {
  id: string
  text: string
  fromLineTitle?: string
  createdAt: number
}

export interface DumpPoint {
  id: string
  text: string
  dest: DumpDest
  lineId?: string
  done: boolean
}

export interface DumpRecord {
  id: string
  raw: string
  createdAt: number
  points: DumpPoint[]
}

export interface CoolItem {
  id: string
  kind: CoolKind
  title: string
  costHours: number
  costYuan: number
  hours: CoolHours
  reason: string
  createdAt: number
  endsAt: number
  status: CoolStatus
}

export interface CoolStats {
  detoxCount: number
  hoursSaved: number
  yuanSaved: number
}

export interface RoleDef {
  id: string
  name: string
  blurb: string
  keywords: string[]
  reason: string
}

export interface ListItem {
  id: string
  text: string
  kind: ListKind
  createdAt: number
  done: boolean
}

export interface AppState {
  version: 1
  theme: ThemeName
  lines: LiveLine[]
  rules: HardRule[]
  dumps: DumpRecord[]
  coolItems: CoolItem[]
  coolStats: CoolStats
  roles: RoleDef[]
  lists: ListItem[]
  samplesCleared: boolean
}

export interface ToastItem {
  id: string
  text: string
}
