import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173'
const ARTIFACTS = '/opt/cursor/artifacts'
mkdirSync(ARTIFACTS, { recursive: true })

const results = []
function record(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function shot(page, name) {
  const path = resolve(ARTIFACTS, name)
  await page.screenshot({ path, fullPage: false })
  return path
}

async function assertNoOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
  }))
  const ok = metrics.scrollWidth <= metrics.clientWidth && metrics.bodyScroll <= metrics.clientWidth
  record(`${label} 无水平溢出`, ok, JSON.stringify(metrics))
  return ok
}

async function collectConsole(page) {
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))
  return errors
}

async function checkDeadLinks(page, label) {
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')))
  const bad = []
  for (const href of hrefs) {
    if (!href || href.startsWith('#') || href.startsWith('mailto:')) continue
    const url = new URL(href, BASE).toString()
    const res = await page.request.get(url)
    if (!res.ok()) bad.push(`${href} ${res.status()}`)
  }
  record(`${label} 无死链`, bad.length === 0, bad.join(', ') || `${hrefs.length} 个链接`)
}

async function resetApp(page) {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.goto(BASE, { waitUntil: 'networkidle' })
}

async function runViewport(browser, viewport, tag) {
  const context = await browser.newContext({
    viewport,
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  })
  const page = await context.newPage()
  const errors = await collectConsole(page)
  await resetApp(page)

  const title = await page.title()
  record(`${tag} 打开首页`, title === '接茬', title)
  const sampleCount = await page.locator('[data-testid="line-card"]').count()
  record(`${tag} 开箱 3 条示范活线`, sampleCount === 3, String(sampleCount))
  await shot(page, `${tag}_home.png`)
  await assertNoOverflow(page, `${tag} 首页`)
  await checkDeadLinks(page, `${tag} 首页`)

  if (viewport.width <= 430) {
    const tabs = page.locator('.bottom-tabs')
    const tabBox = await tabs.boundingBox()
    const cards = page.locator('[data-testid="line-card"]')
    const last = cards.nth((await cards.count()) - 1)
    const lastBox = await last.boundingBox()
    const firstActions = page.locator('[data-testid="copy-relay"]').first()
    await firstActions.scrollIntoViewIfNeeded()
    const actionBox = await firstActions.boundingBox()
    const covered = Boolean(tabBox && actionBox && actionBox.y + actionBox.height > tabBox.y + 2)
    record(`${tag} 底部导航不挡住卡片按钮`, !covered, JSON.stringify({ tabBox, actionBox, lastBox }))
    const tabButtons = page.locator('.tab-btn')
    record(`${tag} 底部 4 个入口`, (await tabButtons.count()) === 4)
    for (let i = 0; i < 4; i += 1) {
      const box = await tabButtons.nth(i).boundingBox()
      record(`${tag} 底部按钮可点 ${i + 1}`, Boolean(box && box.height >= 44 && box.width >= 44), JSON.stringify(box))
    }
  }

  // 新建两条，凑满超过 4 条
  for (const name of ['周末读书笔记', '厨房收纳重排']) {
    await page.getByTestId('new-line').click()
    await page.getByTestId('line-title').fill(name)
    await page.getByTestId('line-stop').fill('刚开了个头，材料还摊在桌上。')
    await page.getByTestId('line-bottom').fill('一次只推进这一条，不顺手开别的。')
    await page.getByTestId('line-micro').fill('先把桌上现有材料拍一张清单。')
    await page.getByTestId('save-line').click()
    await page.getByTestId('save-line').waitFor({ state: 'hidden' })
  }
  const afterCreate = await page.locator('[data-testid="line-card"]').count()
  record(`${tag} 能新建活线`, afterCreate === 5, String(afterCreate))
  const warn = await page.getByTestId('too-many-lines').textContent()
  record(`${tag} 超过 4 条出现提醒`, Boolean(warn && warn.includes('超过 4 条')), warn || '')
  await shot(page, `${tag}_home_overflow_warn.png`)

  // 推进一笔
  await page.getByTestId('advance-line').first().click()
  await page.getByTestId('advance-stop').fill('清单已经拍完，下一步只补两个缺口。')
  await page.getByTestId('advance-next').fill('打开清单，先补第一个缺口。')
  await page.getByTestId('save-advance').click()
  await page.getByText('清单已经拍完，下一步只补两个缺口。', { exact: true }).waitFor()
  record(`${tag} 推进一笔实时更新`, true)

  // 复制接力包
  await page.getByTestId('copy-relay').first().click()
  const preview = await page.getByTestId('relay-preview').textContent()
  record(
    `${tag} 接力包结构完整`,
    Boolean(preview && preview.includes('【接力包】') && preview.includes('上次停在：') && preview.includes('防跑偏底线：') && preview.includes('这一步先做：')),
  )
  await page.getByTestId('confirm-copy-relay').click()
  await page.getByTestId('toast').filter({ hasText: '已复制' }).waitFor()
  const toast = await page.getByTestId('toast').textContent()
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  record(`${tag} 复制接力包成功`, Boolean(toast && toast.includes('已复制') && clip.includes('【接力包】')), toast || '')
  await shot(page, `${tag}_relay_copied.png`)

  // 归档并存硬规矩
  await page.getByTestId('archive-line').first().click()
  await page.getByTestId('archive-rule').fill('收纳只动一个抽屉，动完再开下一个。')
  await page.getByTestId('confirm-archive').click()
  await page.getByText('已归档').first().waitFor()
  await page.getByTestId('open-rules').click()
  const rulesText = await page.getByTestId('rules-drawer').textContent()
  record(`${tag} 归档后硬规矩入库`, Boolean(rulesText && rulesText.includes('收纳只动一个抽屉')), '')
  await shot(page, `${tag}_rules.png`)
  await page.getByRole('button', { name: '收起' }).click()

  // 口喷台
  await page.goto(`${BASE}/#/dump`, { waitUntil: 'networkidle' })
  const speechVisible = await page.getByTestId('speech-btn').count()
  record(`${tag} 不支持语音时不报错`, true, speechVisible ? '显示语音按钮' : '已隐藏语音按钮')
  await page.getByTestId('dump-input').fill('然后就是我刚在 X 看到一个新模型好想试试做一个玩具')
  await page.getByTestId('triage-btn').click()
  await page.getByTestId('triage-result').waitFor()
  const clean = await page.getByTestId('clean-point').first().textContent()
  record(`${tag} 去掉口癖`, Boolean(clean && !clean.includes('然后就是') && clean.includes('新模型')), clean || '')
  const impulse = await page.getByTestId('impulse-banner').count()
  record(`${tag} 识别冲动新坑`, impulse > 0)
  await shot(page, `${tag}_dump_triage.png`)
  await page.getByTestId('apply-point').first().click()
  await page.getByTestId('cool-card').waitFor()
  const coolTitle = await page.getByTestId('cool-card').textContent()
  record(`${tag} 一键送进冷静舱`, Boolean(coolTitle && coolTitle.includes('新模型')), '')

  // 再测挂到活线
  await page.goto(`${BASE}/#/dump`, { waitUntil: 'networkidle' })
  await page.getByTestId('dump-input').fill('作品集首页那两段说明还没写完')
  await page.getByTestId('triage-btn').click()
  await page.getByTestId('triage-result').waitFor()
  await page.getByRole('button', { name: '挂到活线' }).click()
  await page.getByTestId('apply-point').click()
  await page.getByText('已经放到该去的地方').waitFor()
  record(`${tag} 口喷可挂到活线`, true)

  await page.getByTestId('copy-ai-brief').click()
  const brief = await page.evaluate(() => navigator.clipboard.readText())
  record(`${tag} 复制交代词`, brief.includes('请先看我刚理清的要点'))
  await page.getByTestId('copy-reminder').click()
  const reminder = await page.evaluate(() => navigator.clipboard.readText())
  record(`${tag} 复制提醒文案`, reminder.includes('提醒事项'))

  // 冷静舱新增两类
  await page.goto(`${BASE}/#/cool`, { waitUntil: 'networkidle' })
  await page.getByTestId('kind-project').click()
  await page.getByTestId('cool-title').fill('想试一套新的本地绘图流程')
  await page.getByTestId('cool-cost').fill('8')
  await page.getByTestId('cool-reason').fill('现有流程已经够用，除非连续三天真的卡住。')
  await page.getByTestId('cool-add').click()
  await page.getByText('想试一套新的本地绘图流程').waitFor()
  await page.getByTestId('kind-purchase').click()
  await page.getByTestId('cool-title').fill('想买一块备用绘图板')
  await page.getByTestId('cool-cost').fill('699')
  await page.getByTestId('cool-reason').fill('旧的还能用，除非旧的彻底坏了。')
  await page.getByTestId('cool-add').click()
  await page.getByText('想买一块备用绘图板').waitFor()
  const countdown = await page.getByTestId('cool-countdown').first().textContent()
  record(`${tag} 倒计时在走`, Boolean(countdown && countdown.includes('还剩')), countdown || '')
  await shot(page, `${tag}_cool.png`)

  const statsBefore = await page.getByTestId('cool-stats').textContent()
  await page.getByText('想试一套新的本地绘图流程').locator('xpath=ancestor::article').getByTestId('detox-early').click()
  await page.getByText('已解毒，战绩加上了').waitFor()
  await page.getByText('想买一块备用绘图板').locator('xpath=ancestor::article').getByTestId('detox-early').click()
  await page.waitForTimeout(200)
  const statsAfter = await page.getByTestId('cool-stats').textContent()
  record(
    `${tag} 已解毒后战绩累加`,
    Boolean(
      statsAfter &&
        statsAfter !== statsBefore &&
        /已拦截冲动 [2-9]/.test(statsAfter) &&
        /省下约 [1-9]/.test(statsAfter) &&
        /少花 ¥[1-9]/.test(statsAfter),
    ),
    statsAfter || '',
  )

  await page.reload({ waitUntil: 'networkidle' })
  const statsReload = await page.getByTestId('cool-stats').textContent()
  record(`${tag} 刷新后战绩仍在`, statsReload === statsAfter, statsReload || '')
  await assertNoOverflow(page, `${tag} 冷静舱`)

  // 找谁干
  await page.goto(`${BASE}/#/who`, { waitUntil: 'networkidle' })
  await page.getByTestId('who-chip').filter({ hasText: '写代码或修问题' }).click()
  await page.getByTestId('who-result').waitFor()
  const role1 = await page.getByTestId('who-role').textContent()
  record(`${tag} 写代码匹配开发负责人`, role1 === '开发负责人', role1 || '')
  await page.getByTestId('who-chip').filter({ hasText: '想不清要不要做' }).click()
  const role2 = await page.getByTestId('who-role').textContent()
  record(`${tag} 犹豫匹配决策顾问`, role2 === '决策顾问', role2 || '')
  await page.getByTestId('copy-who').click()
  const whoClip = await page.evaluate(() => navigator.clipboard.readText())
  record(`${tag} 复制开口提示词`, whoClip.includes('我想请你按'))
  await shot(page, `${tag}_who.png`)
  await assertNoOverflow(page, `${tag} 找谁干`)

  // 设置：导出导入与笔记
  await page.goto(`${BASE}/#/settings`, { waitUntil: 'networkidle' })
  await shot(page, `${tag}_settings.png`)
  await assertNoOverflow(page, `${tag} 设置`)
  await page.getByTestId('copy-md').click()
  const md = await page.evaluate(() => navigator.clipboard.readText())
  record(`${tag} 复制中文笔记`, md.includes('# 接茬笔记') && md.includes('正在推进的活线'))
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('download-md').click(),
  ])
  const mdPath = resolve('/tmp', `${tag}-notes.md`)
  await download.saveAs(mdPath)
  const mdFile = readFileSync(mdPath, 'utf8')
  record(`${tag} 下载笔记文件`, mdFile.includes('# 接茬笔记'))

  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export-json').click(),
  ])
  const jsonPath = resolve('/tmp', `${tag}-backup.json`)
  await jsonDownload.saveAs(jsonPath)
  const backup = JSON.parse(readFileSync(jsonPath, 'utf8'))
  record(`${tag} 导出完整备份`, backup.version === 1 && Array.isArray(backup.lines))

  await page.getByTestId('wipe-all').click()
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' })
  const wiped = await page.locator('[data-testid="line-card"]').count()
  record(`${tag} 清空后活线为空`, wiped === 0, String(wiped))

  await page.goto(`${BASE}/#/settings`, { waitUntil: 'networkidle' })
  await page.getByTestId('import-file').setInputFiles(jsonPath)
  await page.getByText('备份已还原').waitFor()
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' })
  const restored = await page.locator('[data-testid="line-card"]').count()
  record(`${tag} 导入后完整还原`, restored === backup.lines.filter((line) => line.status === 'active').length, String(restored))

  // 主题与快捷键
  await page.getByTestId('theme-toggle').click()
  const theme = await page.evaluate(() => document.documentElement.dataset.theme)
  record(`${tag} 可切换炭黑主题`, theme === 'charcoal', theme || '')
  await shot(page, `${tag}_dark.png`)
  await page.keyboard.press('Control+K')
  await page.getByTestId('palette-input').waitFor()
  record(`${tag} 快捷面板可打开`, true)
  await page.keyboard.press('Escape')
  await page.getByTestId('palette-input').waitFor({ state: 'hidden' })
  record(`${tag} 快捷面板可按 Esc 关闭`, true)

  await resetApp(page)
  await page.goto(`${BASE}/#/dump`, { waitUntil: 'networkidle' })
  const splitSentence = '嗯然后就是我刚在 X 上看到一个新模型好想试试做一个小玩具，顺便还要记得给个人站换一下案例文案'
  await page.getByTestId('dump-input').fill(splitSentence)
  await page.getByTestId('triage-btn').click()
  await page.getByTestId('triage-result').waitFor()
  const splitCards = page.locator('[data-testid="triage-result"] [data-testid^="point-"]')
  const splitCount = await splitCards.count()
  const firstText = (await splitCards.nth(0).getByTestId('clean-point').textContent()) || ''
  const secondText = splitCount > 1 ? ((await splitCards.nth(1).getByTestId('clean-point').textContent()) || '') : ''
  const firstDest = splitCount > 0 ? await splitCards.nth(0).getAttribute('data-testid') : ''
  const secondDest = splitCount > 1 ? await splitCards.nth(1).getAttribute('data-testid') : ''
  record(`${tag} 42字口喷拆成2条`, splitCount === 2, `${splitCount} | ${firstText} || ${secondText}`)
  record(`${tag} 第一条是冲动新坑`, firstDest === 'point-cool' && firstText.includes('新模型') && !firstText.includes('顺便'), firstDest || '')
  const secondOk =
    (secondDest === 'point-line' || secondDest === 'point-do') &&
    secondText.includes('案例文案') &&
    !secondText.includes('新模型')
  record(`${tag} 第二条独立分诊`, secondOk, `${secondDest} | ${secondText}`)
  if (secondDest === 'point-line') {
    const selected = await splitCards.nth(1).locator('select').inputValue()
    const selectedTitle = await splitCards.nth(1).locator('select option:checked').textContent()
    record(`${tag} 第二条挂到作品集活线`, Boolean(selected && selectedTitle && selectedTitle.includes('个人作品集')), selectedTitle || '')
  }
  await shot(page, `${tag}_dump_split.png`)

  if (viewport.width <= 430) {
    const tab = page.locator('.bottom-tabs')
    const firstCard = splitCards.nth(0)
    const firstBtn = firstCard.getByTestId('apply-point')
    let cardBox = null
    let btnBox = null
    let tabBox = null
    for (let i = 0; i < 20; i += 1) {
      cardBox = await firstCard.boundingBox()
      btnBox = await firstBtn.boundingBox()
      tabBox = await tab.boundingBox()
      if (cardBox && btnBox && tabBox && cardBox.y + cardBox.height < tabBox.y && btnBox.y + btnBox.height < tabBox.y) break
      await page.waitForTimeout(100)
    }
    const cardClear = Boolean(cardBox && tabBox && cardBox.y + cardBox.height < tabBox.y)
    const btnClear = Boolean(btnBox && tabBox && btnBox.y + btnBox.height < tabBox.y)
    record(`${tag} 第一张结果卡片完整露出`, cardClear, JSON.stringify({ cardBox, tabBox }))
    record(`${tag} 第一张主按钮完整露出`, btnClear, JSON.stringify({ btnBox, tabBox }))
    await shot(page, `${tag}_dump_scrolled.png`)
  }

  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' })
  await page.getByTestId('new-line').click()
  await page.getByTestId('line-title').fill('我自己新建的活线')
  await page.getByTestId('line-stop').fill('刚写下第一句现状。')
  await page.getByTestId('line-bottom').fill('只推进这一条。')
  await page.getByTestId('line-micro').fill('先打开草稿写标题。')
  await page.getByTestId('save-line').click()
  await page.getByTestId('save-line').waitFor({ state: 'hidden' })
  const bannerAfterCreate = (await page.getByTestId('demo-banner').textContent()) || ''
  record(`${tag} 示范提示显示剩余条数`, bannerAfterCreate.includes('当前还保留 3 条示范活线'), bannerAfterCreate)
  await page.getByTestId('clear-samples').click()
  const userKept = await page.getByText('我自己新建的活线').count()
  const demoGone = (await page.getByText('个人作品集与简历打磨').count()) === 0
  const bannerGone = (await page.getByTestId('demo-banner').count()) === 0
  record(`${tag} 清空示例只删示范线`, userKept > 0 && demoGone && bannerGone, JSON.stringify({ userKept, demoGone, bannerGone }))

  await page.getByTestId('open-rules').click()
  await page.getByTestId('rules-drawer').waitFor()
  const wrap = await page.locator('.rule-text').first().evaluate((el) => {
    const style = getComputedStyle(el)
    return { wordBreak: style.wordBreak, overflowWrap: style.overflowWrap, lineBreak: style.lineBreak }
  })
  record(`${tag} 硬规矩中文换行自然`, wrap.wordBreak !== 'break-all' && wrap.wordBreak === 'normal', JSON.stringify(wrap))
  await page.keyboard.press('Escape')
  await page.getByTestId('rules-drawer').waitFor({ state: 'hidden' })
  record(`${tag} 硬规矩抽屉可按 Esc 关闭`, true)

  await page.goto(`${BASE}/manifest.json`)
  const manifest = await page.textContent('body')
  record(`${tag} 应用清单可访问`, Boolean(manifest && manifest.includes('接茬')))

  const filtered = errors.filter((text) => !/Download the React DevTools/.test(text))
  record(`${tag} 控制台 0 报错`, filtered.length === 0, filtered.join(' | '))
  await context.close()
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

try {
  await runViewport(browser, { width: 1280, height: 800 }, 'desktop')
  await runViewport(browser, { width: 390, height: 844 }, 'mobile')
} finally {
  await browser.close()
}

const failed = results.filter((item) => !item.ok)
writeFileSync(resolve(ARTIFACTS, 'e2e-results.json'), JSON.stringify({ results, failed: failed.length }, null, 2))
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length) {
  process.exitCode = 1
}
