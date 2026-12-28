import type { AppState, LiveLine } from '../types'
import { createSeed, defaultRoles } from './seed'

export function isDemoLine(line: Pick<LiveLine, 'isDemo' | 'isSample'>): boolean {
  return line.isDemo === true || line.isSample === true
}

function normalizeLines(lines: LiveLine[] | undefined): LiveLine[] {
  return (lines ?? []).map((line) => {
    const demo = isDemoLine(line)
    return demo ? { ...line, isDemo: true, isSample: true } : line
  })
}

export const STORAGE_KEY = 'jiecha.v1'

function isState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false
  const v = value as AppState
  return v.version === 1 && Array.isArray(v.lines) && Array.isArray(v.coolItems)
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeed()
    const parsed = JSON.parse(raw) as unknown
    if (!isState(parsed)) return createSeed()
    return {
      ...createSeed(),
      ...parsed,
      roles: parsed.roles?.length ? parsed.roles : defaultRoles(),
      coolStats: parsed.coolStats ?? { detoxCount: 0, hoursSaved: 0, yuanSaved: 0 },
      lists: parsed.lists ?? [],
      dumps: parsed.dumps ?? [],
      rules: parsed.rules ?? [],
      lines: normalizeLines(parsed.lines),
    }
  } catch {
    return createSeed()
  }
}

export function saveState(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function exportJson(state: AppState): string {
  return JSON.stringify(state, null, 2)
}

export function parseImport(text: string): AppState {
  const parsed = JSON.parse(text) as unknown
  if (!isState(parsed)) {
    throw new Error('这份备份读不出来，请确认是接茬导出的完整文件。')
  }
  return {
    ...createSeed(),
    ...parsed,
    roles: parsed.roles?.length ? parsed.roles : defaultRoles(),
    lines: normalizeLines(parsed.lines),
  }
}
