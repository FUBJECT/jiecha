import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { copyText } from './lib/clipboard'
import { uid } from './lib/id'
import { createSeed, emptyState } from './lib/seed'
import { isDemoLine, loadState, saveState } from './lib/storage'
import type {
  AppState,
  CoolHours,
  CoolItem,
  CoolKind,
  DumpDest,
  DumpPoint,
  DumpRecord,
  HardRule,
  ListKind,
  LiveLine,
  RoleDef,
  ThemeName,
  ToastItem,
  ViewId,
} from './types'

interface StoreValue {
  state: AppState
  view: ViewId
  setView: (view: ViewId) => void
  toast: ToastItem | null
  showToast: (text: string) => void
  copyAndToast: (text: string, ok?: string) => Promise<void>
  setTheme: (theme: ThemeName) => void
  addLine: (input: Omit<LiveLine, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'timeline'>) => void
  updateLine: (id: string, patch: Partial<LiveLine>) => void
  advanceLine: (id: string, lastStop: string, microStart: string) => void
  archiveLine: (id: string, ruleText?: string) => void
  clearSamples: () => void
  resetSamples: () => void
  addRule: (text: string) => void
  removeRule: (id: string) => void
  saveDump: (raw: string, points: DumpPoint[]) => DumpRecord
  updateDumpPoint: (dumpId: string, pointId: string, patch: Partial<DumpPoint>) => void
  removeDump: (id: string) => void
  applyDumpPoint: (dumpId: string, point: DumpPoint) => void
  addListItem: (kind: ListKind, text: string) => void
  toggleListItem: (id: string) => void
  addCoolItem: (input: {
    kind: CoolKind
    title: string
    costHours: number
    costYuan: number
    hours: CoolHours
    reason: string
  }) => void
  detoxCool: (id: string) => void
  promoteCool: (id: string) => void
  markBought: (id: string) => void
  refreshCoolReady: () => void
  setRoles: (roles: RoleDef[]) => void
  replaceState: (next: AppState) => void
  wipeAll: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

function readView(): ViewId {
  const hash = window.location.hash.replace('#/', '')
  if (hash === 'dump' || hash === 'cool' || hash === 'who' || hash === 'settings') return hash
  return 'home'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState())
  const [view, setViewState] = useState<ViewId>(() => readView())
  const [toast, setToast] = useState<ToastItem | null>(null)

  useEffect(() => {
    saveState(state)
    document.documentElement.dataset.theme = state.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', state.theme === 'charcoal' ? '#161513' : '#f3eee4')
  }, [state])

  useEffect(() => {
    const onHash = () => setViewState(readView())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const setView = useCallback((next: ViewId) => {
    const hash = next === 'home' ? '#/' : `#/${next}`
    if (window.location.hash !== hash) window.location.hash = hash
    setViewState(next)
  }, [])

  const showToast = useCallback((text: string) => {
    const item = { id: uid('toast'), text }
    setToast(item)
    window.setTimeout(() => {
      setToast((current) => (current?.id === item.id ? null : current))
    }, 2200)
  }, [])

  const copyAndToast = useCallback(
    async (text: string, ok = '已复制') => {
      const copied = await copyText(text)
      showToast(copied ? ok : '复制失败，请手动选中文字')
    },
    [showToast],
  )

  const patch = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev))
  }, [])

  const value = useMemo<StoreValue>(
    () => ({
      state,
      view,
      setView,
      toast,
      showToast,
      copyAndToast,
      setTheme: (theme) => patch((prev) => ({ ...prev, theme })),
      addLine: (input) =>
        patch((prev) => {
          const now = Date.now()
          const line: LiveLine = {
            ...input,
            id: uid('line'),
            createdAt: now,
            updatedAt: now,
            status: 'active',
            timeline: [{ at: now, lastStop: input.lastStop, microStart: input.microStart }],
          }
          return { ...prev, lines: [line, ...prev.lines] }
        }),
      updateLine: (id, next) =>
        patch((prev) => ({
          ...prev,
          lines: prev.lines.map((line) => (line.id === id ? { ...line, ...next } : line)),
        })),
      advanceLine: (id, lastStop, microStart) =>
        patch((prev) => ({
          ...prev,
          lines: prev.lines.map((line) => {
            if (line.id !== id) return line
            const now = Date.now()
            return {
              ...line,
              lastStop,
              microStart,
              updatedAt: now,
              timeline: [...line.timeline, { at: now, lastStop, microStart }],
            }
          }),
        })),
      archiveLine: (id, ruleText) =>
        patch((prev) => {
          const target = prev.lines.find((line) => line.id === id)
          const rules = [...prev.rules]
          if (ruleText?.trim()) {
            const rule: HardRule = {
              id: uid('rule'),
              text: ruleText.trim(),
              fromLineTitle: target?.title,
              createdAt: Date.now(),
            }
            rules.unshift(rule)
          }
          return {
            ...prev,
            rules,
            lines: prev.lines.map((line) =>
              line.id === id ? { ...line, status: 'archived', updatedAt: Date.now() } : line,
            ),
          }
        }),
      clearSamples: () =>
        patch((prev) => ({
          ...prev,
          samplesCleared: true,
          lines: prev.lines.filter((line) => !isDemoLine(line)),
        })),
      resetSamples: () =>
        patch((prev) => ({
          ...createSeed(),
          theme: prev.theme,
        })),
      addRule: (text) =>
        patch((prev) => ({
          ...prev,
          rules: [{ id: uid('rule'), text: text.trim(), createdAt: Date.now() }, ...prev.rules],
        })),
      removeRule: (id) =>
        patch((prev) => ({ ...prev, rules: prev.rules.filter((rule) => rule.id !== id) })),
      saveDump: (raw, points) => {
        const record: DumpRecord = { id: uid('dump'), raw, createdAt: Date.now(), points }
        patch((prev) => ({ ...prev, dumps: [record, ...prev.dumps].slice(0, 40) }))
        return record
      },
      updateDumpPoint: (dumpId, pointId, next) =>
        patch((prev) => ({
          ...prev,
          dumps: prev.dumps.map((dump) =>
            dump.id !== dumpId
              ? dump
              : {
                  ...dump,
                  points: dump.points.map((point) =>
                    point.id === pointId ? { ...point, ...next } : point,
                  ),
                },
          ),
        })),
      removeDump: (id) =>
        patch((prev) => ({ ...prev, dumps: prev.dumps.filter((dump) => dump.id !== id) })),
      applyDumpPoint: (dumpId, point) =>
        patch((prev) => {
          let next = { ...prev }
          if (point.dest === 'cool') {
            const now = Date.now()
            const item: CoolItem = {
              id: uid('cool'),
              kind: /买|¥|元|订阅/.test(point.text) ? 'purchase' : 'project',
              title: point.text,
              costHours: /买|¥|元|订阅/.test(point.text) ? 0 : 6,
              costYuan: /买|¥|元|订阅/.test(point.text) ? 199 : 0,
              hours: 48,
              reason: '从口喷台转来，先冷静确认是不是真要做。',
              createdAt: now,
              endsAt: now + 48 * 3_600_000,
              status: 'cooling',
            }
            next = { ...next, coolItems: [item, ...next.coolItems] }
          } else if (point.dest === 'line' && point.lineId) {
            next = {
              ...next,
              lines: next.lines.map((line) => {
                if (line.id !== point.lineId) return line
                const now = Date.now()
                return {
                  ...line,
                  microStart: point.text,
                  updatedAt: now,
                  timeline: [
                    ...line.timeline,
                    { at: now, lastStop: line.lastStop, microStart: point.text },
                  ],
                }
              }),
            }
          } else if (point.dest === 'do' || point.dest === 'wait' || point.dest === 'inbox') {
            next = {
              ...next,
              lists: [
                {
                  id: uid('list'),
                  text: point.text,
                  kind: point.dest,
                  createdAt: Date.now(),
                  done: false,
                },
                ...next.lists,
              ],
            }
          }
          return {
            ...next,
            dumps: next.dumps.map((dump) =>
              dump.id !== dumpId
                ? dump
                : {
                    ...dump,
                    points: dump.points.map((item) =>
                      item.id === point.id ? { ...item, done: true } : item,
                    ),
                  },
            ),
          }
        }),
      addListItem: (kind, text) =>
        patch((prev) => ({
          ...prev,
          lists: [
            { id: uid('list'), text, kind, createdAt: Date.now(), done: false },
            ...prev.lists,
          ],
        })),
      toggleListItem: (id) =>
        patch((prev) => ({
          ...prev,
          lists: prev.lists.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
        })),
      addCoolItem: (input) =>
        patch((prev) => {
          const now = Date.now()
          const item: CoolItem = {
            id: uid('cool'),
            ...input,
            createdAt: now,
            endsAt: now + input.hours * 3_600_000,
            status: 'cooling',
          }
          return { ...prev, coolItems: [item, ...prev.coolItems] }
        }),
      detoxCool: (id) =>
        patch((prev) => {
          const item = prev.coolItems.find((entry) => entry.id === id)
          if (!item || item.status === 'detoxed') return prev
          return {
            ...prev,
            coolItems: prev.coolItems.map((entry) =>
              entry.id === id ? { ...entry, status: 'detoxed' } : entry,
            ),
            coolStats: {
              detoxCount: prev.coolStats.detoxCount + 1,
              hoursSaved: prev.coolStats.hoursSaved + (item.kind === 'project' ? item.costHours : 0),
              yuanSaved: prev.coolStats.yuanSaved + (item.kind === 'purchase' ? item.costYuan : 0),
            },
          }
        }),
      promoteCool: (id) =>
        patch((prev) => {
          const item = prev.coolItems.find((entry) => entry.id === id)
          if (!item) return prev
          const now = Date.now()
          const line: LiveLine = {
            id: uid('line'),
            title: item.title,
            goal: item.reason,
            lastStop: '冷静期满，决定开工，还没动手。',
            bottomLine: item.reason,
            microStart: '先写下这件新坑的最小第一步，只做五分钟。',
            createdAt: now,
            updatedAt: now,
            status: 'active',
            timeline: [
              {
                at: now,
                lastStop: '冷静期满，决定开工，还没动手。',
                microStart: '先写下这件新坑的最小第一步，只做五分钟。',
              },
            ],
          }
          return {
            ...prev,
            lines: [line, ...prev.lines],
            coolItems: prev.coolItems.map((entry) =>
              entry.id === id ? { ...entry, status: 'promoted' } : entry,
            ),
          }
        }),
      markBought: (id) =>
        patch((prev) => ({
          ...prev,
          coolItems: prev.coolItems.map((entry) =>
            entry.id === id ? { ...entry, status: 'bought' } : entry,
          ),
        })),
      refreshCoolReady: () =>
        patch((prev) => {
          const now = Date.now()
          let changed = false
          const coolItems = prev.coolItems.map((item) => {
            if (item.status === 'cooling' && now >= item.endsAt) {
              changed = true
              return { ...item, status: 'ready' as const }
            }
            return item
          })
          return changed ? { ...prev, coolItems } : prev
        }),
      setRoles: (roles) => patch((prev) => ({ ...prev, roles })),
      replaceState: (next) => setState(next),
      wipeAll: () => setState(emptyState(state.theme)),
    }),
    [copyAndToast, patch, setView, showToast, state, toast, view],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const value = useContext(StoreContext)
  if (!value) throw new Error('store missing')
  return value
}

export function destActionLabel(dest: DumpDest): string {
  if (dest === 'cool') return '送进冷静舱'
  if (dest === 'line') return '挂到这条活线'
  if (dest === 'do') return '放进执行清单'
  if (dest === 'wait') return '放进等待清单'
  return '放进收集箱'
}
