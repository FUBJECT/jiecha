import type { AppState } from '../types'
import { formatClock, pauseLabel } from './time'

export function exportMarkdown(state: AppState): string {
  const active = state.lines.filter((line) => line.status === 'active')
  const archived = state.lines.filter((line) => line.status === 'archived')
  const cooling = state.coolItems.filter((item) => item.status === 'cooling' || item.status === 'ready')
  const lines: string[] = [
    '# 接茬笔记',
    '',
    `导出时间：${formatClock(Date.now())}`,
    '',
    '## 正在推进的活线',
    '',
  ]

  if (!active.length) lines.push('暂无。', '')
  for (const line of active) {
    lines.push(`### ${line.title}`, '')
    lines.push(`- 目标：${line.goal}`)
    lines.push(`- 上次停在哪：${line.lastStop}（${pauseLabel(line.updatedAt)}）`)
    lines.push(`- 防跑偏底线：${line.bottomLine}`)
    lines.push(`- 五分钟微启动：${line.microStart}`)
    lines.push('')
  }

  lines.push('## 硬规矩', '')
  if (!state.rules.length) lines.push('暂无。', '')
  for (const rule of state.rules) {
    lines.push(`- ${rule.text}`)
  }
  lines.push('')

  lines.push('## 冷静舱', '')
  lines.push(
    `已拦截冲动 ${state.coolStats.detoxCount} 次，省下约 ${state.coolStats.hoursSaved} 小时，少花 ¥${state.coolStats.yuanSaved}。`,
    '',
  )
  if (!cooling.length) lines.push('当前没有在冷静的事项。', '')
  for (const item of cooling) {
    const kind = item.kind === 'project' ? '想开的新坑' : '想买的东西'
    const cost = item.kind === 'project' ? `约 ${item.costHours} 小时` : `约 ¥${item.costYuan}`
    lines.push(`- ${kind}：${item.title}（${cost}）`)
    lines.push(`  - 硬理由：${item.reason}`)
  }
  lines.push('')

  lines.push('## 清单', '')
  const groups: Array<['do' | 'wait' | 'inbox', string]> = [
    ['do', '执行清单'],
    ['wait', '等待清单'],
    ['inbox', '收集箱'],
  ]
  for (const [kind, title] of groups) {
    const items = state.lists.filter((item) => item.kind === kind && !item.done)
    lines.push(`### ${title}`, '')
    if (!items.length) lines.push('暂无。', '')
    for (const item of items) lines.push(`- ${item.text}`)
    lines.push('')
  }

  lines.push('## 已归档', '')
  if (!archived.length) lines.push('暂无。', '')
  for (const line of archived) {
    lines.push(`- ${line.title}：${line.lastStop}`)
  }
  lines.push('')
  return lines.join('\n')
}
