import type { AppState, HardRule, LiveLine, RoleDef } from '../types'
import { uid } from './id'

const DAY = 86_400_000

function line(
  partial: Omit<LiveLine, 'id' | 'createdAt' | 'status' | 'timeline' | 'isSample'> & {
    daysAgo: number
  },
): LiveLine {
  const updatedAt = Date.now() - partial.daysAgo * DAY
  return {
    id: uid('line'),
    title: partial.title,
    goal: partial.goal,
    lastStop: partial.lastStop,
    bottomLine: partial.bottomLine,
    microStart: partial.microStart,
    updatedAt,
    createdAt: updatedAt - DAY,
    status: 'active',
    isSample: true,
    isDemo: true,
    timeline: [
      {
        at: updatedAt,
        lastStop: partial.lastStop,
        microStart: partial.microStart,
      },
    ],
  }
}

export function sampleLines(): LiveLine[] {
  return [
    line({
      title: '个人作品集与简历打磨',
      goal: '把作品集收成能直接发给别人看的一页，简历只留讲得清楚的经历。',
      lastStop: '首页结构已经定了，还差两段项目说明没写完。',
      bottomLine: '不堆没做过的项目，每条经历都能当场讲三分钟。',
      microStart: '打开作品集草稿，先把第一段项目说明写成五句话。',
      daysAgo: 3,
      updatedAt: 0,
    }),
    line({
      title: '写作风格提炼',
      goal: '从自己写过的几篇里抽出可复用的句式和节奏，下次动笔不用从零找感觉。',
      lastStop: '已经标出八处自己觉得顺的段落，还没归成几条可执行的写法。',
      bottomLine: '只从自己写过的文字里提炼，不照搬别人的腔调。',
      microStart: '打开那八处标记，先给每一处写一句「这里顺在哪」。',
      daysAgo: 1,
      updatedAt: 0,
    }),
    line({
      title: '小工具复盘',
      goal: '把最近做过的一个小工具从头到尾复盘一遍，留下下次能直接用的步骤。',
      lastStop: '功能清单已经列完，卡在「当时为什么绕了远路」还没写。',
      bottomLine: '复盘只记真实踩过的坑，不写空泛感想。',
      microStart: '打开工具的提交记录，先标出第一次返工发生在哪一步。',
      daysAgo: 5,
      updatedAt: 0,
    }),
  ]
}

export function defaultRules(): HardRule[] {
  const now = Date.now()
  return [
    {
      id: uid('rule'),
      text: '换工具接着干时，先贴接力包，不要重新口述背景。',
      createdAt: now,
    },
    {
      id: uid('rule'),
      text: '想开新坑时，先丢进冷静舱满约定时长，到期再决定。',
      createdAt: now,
    },
  ]
}

export function defaultRoles(): RoleDef[] {
  return [
    {
      id: 'lead',
      name: '主脑统筹',
      blurb: '理头绪、排先后、把一堆事收成下一步。',
      keywords: ['整理', '资料', '理头绪', '吐槽', '优先级', '计划', '安排', '汇总', '一堆', '不知道从哪'],
      reason: '这件事还散着，先交给统筹收成一条能动手的下一步。',
    },
    {
      id: 'dev',
      name: '开发负责人',
      blurb: '写代码、修问题、改现有工具。',
      keywords: ['代码', '修', '故障', '报错', '页面', '接口', '仓库', '提交', '写个', '改一下', '坏了', '调试'],
      reason: '这是动手改东西的活，直接交给开发负责人，少绕一圈。',
    },
    {
      id: 'decide',
      name: '决策顾问',
      blurb: '想不清要不要做、两条路怎么选。',
      keywords: ['要不要', '该不该', '选哪个', '值不值', '犹豫', '纠结', '决定', '比较', '还是'],
      reason: '现在缺的是判断，不是马上开工。先让决策顾问帮你把利弊摊开。',
    },
    {
      id: 'try',
      name: '收藏试玩员',
      blurb: '刷到好项目，先试玩、先记下，不立刻开坑。',
      keywords: ['试玩', '看看', '收藏', '好项目', '刷到', '演示', '体验一下', '先看看'],
      reason: '这更像先看一眼，不值得马上开一条新活线。',
    },
    {
      id: 'self',
      name: '自己两分钟解决',
      blurb: '设提醒、回一句、顺手就能做完的小事。',
      keywords: ['提醒', '定时', '闹钟', '回一句', '发个消息', '两分钟', '顺手', '记一下'],
      reason: '这件事很小，自己两分钟就能做完，不必再转一圈。',
    },
  ]
}

export function createSeed(): AppState {
  return {
    version: 1,
    theme: 'paper',
    lines: sampleLines(),
    rules: defaultRules(),
    dumps: [],
    coolItems: [],
    coolStats: { detoxCount: 0, hoursSaved: 0, yuanSaved: 0 },
    roles: defaultRoles(),
    lists: [],
    samplesCleared: false,
  }
}

export function emptyState(theme: AppState['theme'] = 'paper'): AppState {
  return {
    ...createSeed(),
    theme,
    lines: [],
    rules: [],
    dumps: [],
    coolItems: [],
    coolStats: { detoxCount: 0, hoursSaved: 0, yuanSaved: 0 },
    lists: [],
    samplesCleared: true,
  }
}
