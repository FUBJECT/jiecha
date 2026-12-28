import type { DumpDest, DumpPoint, LiveLine } from '../types'
import { uid } from './id'

const PHRASE_FILLERS = [
  '然后就是',
  '接下来就是',
  '还有就是',
  '另外就是',
  '我觉得吧',
  '我感觉吧',
  '怎么说呢',
  '你知道吧',
  '那个什么',
  '那个啥',
  '这个这个',
  '然后呢',
  '就是说',
  '其实吧',
  '反正就是',
  '说白了呢',
  '说白了',
  '怎么讲',
  '我想想啊',
  '我想想',
  '对了对了',
  '哦对了',
  '那个那个',
]

const WORD_FILLERS = ['嗯嗯', '呃呃', '啊啊', '那个', '然后', '反正', '其实', '嗯', '呃', '额', '啊', '哦', '诶']

const IMPULSE_KEYS = [
  '新模型',
  '新工具',
  '想试试',
  '好想试',
  '好想试试',
  '做一个玩具',
  '开个新',
  '开新坑',
  '新项目',
  '搞一个',
  '买一个',
  '要不要买',
  '想买',
  '好想买',
  '下单',
  '订阅',
  '吃灰',
  '手痒',
  '刷到',
  '新出的',
]

const WAIT_KEYS = ['等回复', '还没回', '等结果', '等通知', '等他', '等她', '催一下', '等对方', '还在等']
const DO_KEYS = ['记得', '马上', '顺手', '两分钟', '提醒我', '去交', '发一下', '回一下', '打个电话']

export function stripFillers(text: string): string {
  let next = text.replace(/\s+/g, ' ').trim()
  for (const phrase of PHRASE_FILLERS) {
    next = next.split(phrase).join('')
  }
  for (const word of WORD_FILLERS) {
    next = next.replace(new RegExp(`(^|[\\s，,。！？、])${word}(?=[\\s，,。！？、]|$)`, 'g'), '$1')
    if (next.startsWith(word)) next = next.slice(word.length)
  }
  return next.replace(/[，,]{2,}/g, '，').replace(/\s+/g, ' ').trim()
}

const SPLIT_MARKERS = ['还有就是', '另外就是', '再就是', '顺便', '另外', '还有', '以及', '对了', '同时']

function splitByMarkers(text: string): string[] {
  let parts = [text]
  for (const marker of SPLIT_MARKERS) {
    parts = parts.flatMap((part) => part.split(marker))
  }
  return parts
}

export function splitPoints(text: string): string[] {
  const raw = text.replace(/\r/g, '\n').trim()
  if (!raw) return []
  const sentences = raw
    .split(/[。！？!?；;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  const points: string[] = []
  for (const sentence of sentences) {
    for (const piece of splitByMarkers(sentence)) {
      const tidy = stripFillers(piece.replace(/^[，,\s]+|[，,\s]+$/g, ''))
      if (tidy.length >= 2) points.push(tidy)
    }
  }
  if (points.length) return points
  const fallback = stripFillers(raw)
  return fallback ? [fallback] : []
}

function hit(text: string, keys: string[]): boolean {
  return keys.some((key) => text.includes(key))
}

function tokensOf(line: LiveLine): string[] {
  const source = `${line.title}${line.goal}${line.lastStop}${line.bottomLine}${line.microStart}`
  const chunks = source.match(/[\u4e00-\u9fff]{2,}|[A-Za-z0-9]{2,}/g) ?? []
  return [...new Set(chunks)].filter((chunk) => chunk.length >= 2)
}

export function matchLine(text: string, lines: LiveLine[]): LiveLine | undefined {
  const active = lines.filter((line) => line.status === 'active')
  let best: { line: LiveLine; score: number } | undefined
  for (const line of active) {
    let score = 0
    if (text.includes(line.title)) score += 8
    for (const token of tokensOf(line)) {
      if (token.length >= 2 && text.includes(token)) score += token.length >= 4 ? 3 : 1
    }
    if (!best || score > best.score) best = { line, score }
  }
  if (best && best.score >= 3) return best.line
  return undefined
}

export function suggestDest(text: string, lines: LiveLine[]): { dest: DumpDest; lineId?: string } {
  if (hit(text, IMPULSE_KEYS)) return { dest: 'cool' }
  if (hit(text, WAIT_KEYS)) return { dest: 'wait' }
  const line = matchLine(text, lines)
  if (line) return { dest: 'line', lineId: line.id }
  if (hit(text, DO_KEYS) || text.length <= 16) return { dest: 'do' }
  return { dest: 'inbox' }
}

export function destLabel(dest: DumpDest): string {
  if (dest === 'line') return '挂到活线'
  if (dest === 'do') return '执行清单'
  if (dest === 'wait') return '等待清单'
  if (dest === 'cool') return '冷静舱'
  return '收集箱'
}

export function triageText(raw: string, lines: LiveLine[]): DumpPoint[] {
  return splitPoints(raw).map((text) => {
    const suggestion = suggestDest(text, lines)
    return {
      id: uid('pt'),
      text,
      dest: suggestion.dest,
      lineId: suggestion.lineId,
      done: false,
    }
  })
}

export function buildAiBrief(raw: string, points: DumpPoint[]): string {
  const cleaned = points.map((point, index) => `${index + 1}. ${point.text}`).join('\n')
  return [
    '请先看我刚理清的要点，再帮我往下推。',
    '',
    '原话整理后：',
    cleaned || stripFillers(raw),
    '',
    '请直接给：',
    '1. 现在最该做的一件事',
    '2. 哪些可以先放着',
    '3. 如果里面有想新开的坑，先提醒我冷静，不要立刻开工',
  ].join('\n')
}

export function buildReminderText(points: DumpPoint[]): string {
  const lines = points.map((point) => `· ${point.text}`)
  return ['提醒事项', ...lines].join('\n')
}
