import { useEffect, useState } from 'react'
import { hoursLabel, remainLabel } from '../lib/time'
import { useStore } from '../store'
import type { CoolHours, CoolKind } from '../types'

export function CoolPage() {
  const { state, addCoolItem, detoxCool, promoteCool, markBought, refreshCoolReady, showToast, setView } =
    useStore()
  const [kind, setKind] = useState<CoolKind>('project')
  const [title, setTitle] = useState('')
  const [cost, setCost] = useState('')
  const [hours, setHours] = useState<CoolHours>(48)
  const [reason, setReason] = useState('')
  const [, setTick] = useState(0)

  useEffect(() => {
    refreshCoolReady()
    const timer = window.setInterval(() => {
      refreshCoolReady()
      setTick((n) => n + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [refreshCoolReady])

  const openItems = state.coolItems.filter((item) => item.status === 'cooling' || item.status === 'ready')
  const closedItems = state.coolItems.filter((item) => item.status !== 'cooling' && item.status !== 'ready')

  function submit() {
    if (!title.trim() || !reason.trim()) {
      showToast('事情和硬理由都要写')
      return
    }
    const amount = Number(cost)
    if (!Number.isFinite(amount) || amount < 0) {
      showToast(kind === 'project' ? '请填写预估小时' : '请填写预估金额')
      return
    }
    addCoolItem({
      kind,
      title: title.trim(),
      costHours: kind === 'project' ? amount : 0,
      costYuan: kind === 'purchase' ? amount : 0,
      hours,
      reason: reason.trim(),
    })
    setTitle('')
    setCost('')
    setReason('')
    showToast('已放进冷静舱')
  }

  return (
    <div className="stack">
      <div className="card stats-bar" data-testid="cool-stats">
        <span>已拦截冲动 {state.coolStats.detoxCount} 次</span>
        <span>省下约 {state.coolStats.hoursSaved} 小时</span>
        <span>少花 ¥{state.coolStats.yuanSaved} 冤枉钱</span>
      </div>

      <div className="card stack">
        <div className="btn-row">
          <button
            className={`chip ${kind === 'project' ? 'active' : ''}`}
            onClick={() => setKind('project')}
            data-testid="kind-project"
          >
            想开的新坑
          </button>
          <button
            className={`chip ${kind === 'purchase' ? 'active' : ''}`}
            onClick={() => setKind('purchase')}
            data-testid="kind-purchase"
          >
            想买的东西
          </button>
        </div>
        <label className="field">
          <span>一句话写清是什么</span>
          <input
            className="input"
            data-testid="cool-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="field">
          <span>{kind === 'project' ? '预估要投入多少小时' : '预估要花多少钱'}</span>
          <input
            className="input"
            data-testid="cool-cost"
            inputMode="decimal"
            value={cost}
            onChange={(event) => setCost(event.target.value)}
          />
        </label>
        <div className="btn-row">
          {([24, 48, 72] as CoolHours[]).map((value) => (
            <button
              key={value}
              className={`chip ${hours === value ? 'active' : ''}`}
              onClick={() => setHours(value)}
            >
              冷静{hoursLabel(value)}
            </button>
          ))}
        </div>
        <label className="field">
          <span>冷静完还要干或买的硬理由</span>
          <textarea
            className="textarea"
            data-testid="cool-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <button className="btn btn-primary" onClick={submit} data-testid="cool-add">
          放进冷静舱
        </button>
      </div>

      {openItems.map((item) => {
        const ready = item.status === 'ready' || Date.now() >= item.endsAt
        return (
          <article key={item.id} className={`card stack ${ready ? '' : 'cool-locked'}`} data-testid="cool-card">
            <div className="line-meta">
              <strong>{item.kind === 'project' ? '想开的新坑' : '想买的东西'}</strong>
              <span className="muted small" data-testid="cool-countdown">
                {ready ? '冷静期满，做决定' : remainLabel(item.endsAt)}
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: 22 }}>{item.title}</h2>
            <p className="muted small" style={{ margin: 0 }}>
              {item.kind === 'project' ? `预估 ${item.costHours} 小时` : `预估 ¥${item.costYuan}`}
              {' · '}
              硬理由：{item.reason}
            </p>
            {!ready ? (
              <button
                className="btn"
                data-testid="detox-early"
                onClick={() => {
                  detoxCool(item.id)
                  showToast('已解毒，战绩加上了')
                }}
              >
                {item.kind === 'purchase' ? '已解毒，不买了' : '已解毒，不干了'}
              </button>
            ) : (
              <div className="btn-row">
                <button
                  className="btn btn-primary"
                  data-testid="detox-ready"
                  onClick={() => {
                    detoxCool(item.id)
                    showToast('已解毒，战绩加上了')
                  }}
                >
                  已解毒，省下了
                </button>
                {item.kind === 'project' ? (
                  <button
                    className="btn"
                    onClick={() => {
                      promoteCool(item.id)
                      showToast('已转正进接茬')
                      setView('home')
                    }}
                  >
                    依然很想要，转正进接茬
                  </button>
                ) : (
                  <button
                    className="btn"
                    onClick={() => {
                      markBought(item.id)
                      showToast('已标记买下')
                    }}
                  >
                    依然很想要，标记已买
                  </button>
                )}
              </div>
            )}
          </article>
        )
      })}

      {closedItems.length ? (
        <details className="history">
          <summary>已经做完决定的 {closedItems.length} 条</summary>
          <div className="stack" style={{ marginTop: 8 }}>
            {closedItems.map((item) => (
              <div key={item.id} className="card">
                <strong>{item.title}</strong>
                <p className="muted small" style={{ margin: '6px 0 0' }}>
                  {item.status === 'detoxed'
                    ? '已解毒'
                    : item.status === 'promoted'
                      ? '已转正进接茬'
                      : '已标记买下'}
                </p>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  )
}
