import type { HardRule, LiveLine } from '../types'

export function buildRelayPack(line: LiveLine, rules: HardRule[]): string {
  const ruleLines =
    rules.length > 0
      ? rules.map((rule, index) => `${index + 1}. ${rule.text}`)
      : ['1. 先做最小一步，做完再扩。', '2. 不要擅自开新坑。']
  return [
    `【接力包】${line.title}`,
    '',
    `目标：${line.goal || line.title}`,
    `上次停在：${line.lastStop}`,
    `防跑偏底线：${line.bottomLine}`,
    `这一步先做：${line.microStart}`,
    '',
    '请按下面的规矩来，别绕弯：',
    ...ruleLines,
    '',
    '做完这一步后，用一两句话告诉我现在停在哪、下一步最小动作是什么。',
  ].join('\n')
}
