import type { RoleDef } from '../types'

export interface WhoResult {
  role: RoleDef
  reason: string
  prompt: string
}

export const SCENE_CHIPS = [
  '写代码或修问题',
  '想不清要不要做',
  '整理一堆资料',
  '刷到好项目想试玩',
  '定个定时提醒',
  '日常吐槽理头绪',
]

export function routeWho(query: string, roles: RoleDef[]): WhoResult {
  const text = query.trim()
  const fallback = roles[0]
  let best = fallback
  let bestScore = 0
  for (const role of roles) {
    let score = 0
    for (const key of role.keywords) {
      if (key && text.includes(key)) score += key.length
    }
    if (text.includes(role.name)) score += 6
    if (score > bestScore) {
      best = role
      bestScore = score
    }
  }
  const role = bestScore > 0 ? best : fallback
  const prompt = [
    `我想请你按「${role.name}」来接这件事。`,
    '',
    `现在想干的是：${text || '（还没写清楚）'}`,
    '',
    '请直接回我：',
    '1. 你理解的目标是什么',
    '2. 我现在就能做的第一步',
    '3. 有没有不该现在做的部分',
  ].join('\n')
  return {
    role,
    reason: bestScore > 0 ? role.reason : '先按统筹来收一下，确认目标后再分给更合适的人。',
    prompt,
  }
}
