import { useMemo, useState } from 'react'
import { Modal } from '../components/Shell'
import { buildRelayPack } from '../lib/relay'
import { formatClock, pauseLabel } from '../lib/time'
import { isDemoLine } from '../lib/storage'
import { useStore } from '../store'

const emptyForm = {
  title: '',
  goal: '',
  lastStop: '',
  bottomLine: '',
  microStart: '',
}

export function HomePage() {
  const {
    state,
    addLine,
    updateLine,
    advanceLine,
    archiveLine,
    clearSamples,
    copyAndToast,
    showToast,
  } = useStore()
  const active = state.lines.filter((line) => line.status === 'active')
  const archived = state.lines.filter((line) => line.status === 'archived')
  const demoCount = active.filter((line) => isDemoLine(line)).length
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [advanceId, setAdvanceId] = useState<string | null>(null)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [copyId, setCopyId] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [pickedRules, setPickedRules] = useState<string[]>([])
  const [ruleDraft, setRuleDraft] = useState('')
  const [advanceStop, setAdvanceStop] = useState('')
  const [advanceNext, setAdvanceNext] = useState('')
  const [openTimeline, setOpenTimeline] = useState<string | null>(null)

  const editing = state.lines.find((line) => line.id === editId)
  const advancing = state.lines.find((line) => line.id === advanceId)
  const archiving = state.lines.find((line) => line.id === archiveId)
  const copying = state.lines.find((line) => line.id === copyId)

  const selectedRules = useMemo(
    () => state.rules.filter((rule) => pickedRules.includes(rule.id)),
    [pickedRules, state.rules],
  )

  function openCreate() {
    setForm(emptyForm)
    setCreating(true)
  }

  function submitCreate() {
    if (!form.title.trim() || !form.lastStop.trim() || !form.bottomLine.trim() || !form.microStart.trim()) {
      showToast('标题、停在哪、底线和微启动都要写')
      return
    }
    addLine({
      title: form.title.trim(),
      goal: form.goal.trim() || form.title.trim(),
      lastStop: form.lastStop.trim(),
      bottomLine: form.bottomLine.trim(),
      microStart: form.microStart.trim(),
    })
    setCreating(false)
    showToast('新活线已经记下')
  }

  return (
    <div className="stack">
      {active.length > 4 ? (
        <div className="banner" data-testid="too-many-lines">
          活线超过 4 条容易断片，建议先收掉一条再开新坑
        </div>
      ) : null}

      {demoCount > 0 ? (
        <div className="banner" style={{ background: 'var(--accent-soft)' }} data-testid="demo-banner">
          <div className="line-meta">
            <span>当前还保留 {demoCount} 条示范活线，可直接改，也可一键清空示例</span>
            <button className="btn" onClick={clearSamples} data-testid="clear-samples">
              清空示例
            </button>
          </div>
        </div>
      ) : null}

      <div className="btn-row">
        <button className="btn btn-primary" onClick={openCreate} data-testid="new-line">
          新开一条活线
        </button>
      </div>

      {active.length === 0 ? (
        <div className="card">
          <p style={{ margin: 0 }}>现在没有正在推进的活线。开一条，写下上次停在哪就行。</p>
        </div>
      ) : null}

      {active.map((line) => (
        <article key={line.id} className="card" data-testid="line-card">
          <div className="line-meta">
            <h2 style={{ margin: 0, fontSize: 22 }}>{line.title}</h2>
            <span className="muted small">{pauseLabel(line.updatedAt)}</span>
          </div>
          <div className="kv">
            <div>
              <span className="label">上次停在哪</span>
              <div>{line.lastStop}</div>
            </div>
            <div>
              <span className="label">防跑偏底线</span>
              <div>{line.bottomLine}</div>
            </div>
            <div>
              <span className="label">五分钟微启动</span>
              <div>{line.microStart}</div>
            </div>
          </div>
          <div className="btn-row">
            <button
              className="btn btn-primary"
              data-testid="copy-relay"
              onClick={() => {
                setCopyId(line.id)
                setPickedRules(state.rules.map((rule) => rule.id))
              }}
            >
              复制 AI 接力包
            </button>
            <button
              className="btn"
              data-testid="advance-line"
              onClick={() => {
                setAdvanceId(line.id)
                setAdvanceStop(line.lastStop)
                setAdvanceNext(line.microStart)
              }}
            >
              推进一笔
            </button>
            <button
              className="btn"
              data-testid="archive-line"
              onClick={() => {
                setArchiveId(line.id)
                setRuleDraft('')
              }}
            >
              收尾归档
            </button>
            <button className="btn btn-ghost" onClick={() => setEditId(line.id)}>
              改一改
            </button>
          </div>
          <details
            className="history"
            open={openTimeline === line.id}
            onToggle={(event) =>
              setOpenTimeline((event.target as HTMLDetailsElement).open ? line.id : null)
            }
          >
            <summary>时间线</summary>
            <div className="stack" style={{ marginTop: 8 }}>
              {[...line.timeline].reverse().map((entry) => (
                <div key={entry.at} className="small">
                  <div className="muted">{formatClock(entry.at)}</div>
                  <div>停在：{entry.lastStop}</div>
                  <div>下一步：{entry.microStart}</div>
                </div>
              ))}
            </div>
          </details>
        </article>
      ))}

      {archived.length ? (
        <details className="history">
          <summary>已归档 {archived.length} 条</summary>
          <div className="stack" style={{ marginTop: 10 }}>
            {archived.map((line) => (
              <div key={line.id} className="card">
                <strong>{line.title}</strong>
                <p className="muted small" style={{ margin: '6px 0 0' }}>
                  {line.lastStop}
                </p>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {creating ? (
        <Modal title="新开一条活线" onClose={() => setCreating(false)}>
          <LineForm form={form} setForm={setForm} />
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" onClick={submitCreate} data-testid="save-line">
              记下
            </button>
          </div>
        </Modal>
      ) : null}

      {editing ? (
        <Modal title="改一改这条活线" onClose={() => setEditId(null)}>
          <LineForm
            form={{
              title: editing.title,
              goal: editing.goal,
              lastStop: editing.lastStop,
              bottomLine: editing.bottomLine,
              microStart: editing.microStart,
            }}
            setForm={(next) => {
              const value = typeof next === 'function' ? next({
                title: editing.title,
                goal: editing.goal,
                lastStop: editing.lastStop,
                bottomLine: editing.bottomLine,
                microStart: editing.microStart,
              }) : next
              updateLine(editing.id, value)
            }}
          />
        </Modal>
      ) : null}

      {advancing ? (
        <Modal title="推进一笔" onClose={() => setAdvanceId(null)}>
          <div className="stack">
            <label className="field">
              <span>现在停在哪</span>
              <textarea
                className="textarea"
                data-testid="advance-stop"
                value={advanceStop}
                onChange={(event) => setAdvanceStop(event.target.value)}
              />
            </label>
            <label className="field">
              <span>下一步微启动</span>
              <textarea
                className="textarea"
                data-testid="advance-next"
                value={advanceNext}
                onChange={(event) => setAdvanceNext(event.target.value)}
              />
            </label>
            <button
              className="btn btn-primary"
              data-testid="save-advance"
              onClick={() => {
                if (!advanceStop.trim() || !advanceNext.trim()) {
                  showToast('两处都要写')
                  return
                }
                advanceLine(advancing.id, advanceStop.trim(), advanceNext.trim())
                setAdvanceId(null)
                showToast('进度已经接上')
              }}
            >
              记下这一笔
            </button>
          </div>
        </Modal>
      ) : null}

      {archiving ? (
        <Modal title="收尾归档" onClose={() => setArchiveId(null)}>
          <div className="stack">
            <p style={{ margin: 0 }}>
              要把「{archiving.title}」收起来。留 1 条防踩坑硬规矩给以后的自己，可选。
            </p>
            <textarea
              className="textarea"
              data-testid="archive-rule"
              value={ruleDraft}
              onChange={(event) => setRuleDraft(event.target.value)}
              placeholder="例如：作品集不写没做过的项目"
            />
            <button
              className="btn btn-primary"
              data-testid="confirm-archive"
              onClick={() => {
                archiveLine(archiving.id, ruleDraft)
                setArchiveId(null)
                showToast(ruleDraft.trim() ? '已归档，硬规矩也记下了' : '已归档')
              }}
            >
              确认归档
            </button>
          </div>
        </Modal>
      ) : null}

      {copying ? (
        <Modal title="复制 AI 接力包" onClose={() => setCopyId(null)}>
          <div className="stack">
            <p className="muted small" style={{ margin: 0 }}>
              勾选要附带的硬规矩，然后复制。
            </p>
            {state.rules.map((rule) => (
              <label key={rule.id} className="chip" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={pickedRules.includes(rule.id)}
                  onChange={(event) => {
                    setPickedRules((prev) =>
                      event.target.checked ? [...prev, rule.id] : prev.filter((id) => id !== rule.id),
                    )
                  }}
                />
                {rule.text}
              </label>
            ))}
            <pre
              className="card small"
              data-testid="relay-preview"
              style={{ whiteSpace: 'pre-wrap', margin: 0 }}
            >
              {buildRelayPack(copying, selectedRules)}
            </pre>
            <button
              className="btn btn-primary"
              data-testid="confirm-copy-relay"
              onClick={async () => {
                await copyAndToast(buildRelayPack(copying, selectedRules), '已复制，直接贴给任意 AI')
                setCopyId(null)
              }}
            >
              复制到剪贴板
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}

function LineForm({
  form,
  setForm,
}: {
  form: typeof emptyForm
  setForm: (next: typeof emptyForm | ((prev: typeof emptyForm) => typeof emptyForm)) => void
}) {
  function set<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }
  return (
    <div className="stack">
      <label className="field">
        <span>这条线叫什么</span>
        <input className="input" data-testid="line-title" value={form.title} onChange={(e) => set('title', e.target.value)} />
      </label>
      <label className="field">
        <span>目标，可选</span>
        <input className="input" value={form.goal} onChange={(e) => set('goal', e.target.value)} />
      </label>
      <label className="field">
        <span>上次停在哪</span>
        <textarea className="textarea" data-testid="line-stop" value={form.lastStop} onChange={(e) => set('lastStop', e.target.value)} />
      </label>
      <label className="field">
        <span>防跑偏底线</span>
        <textarea className="textarea" data-testid="line-bottom" value={form.bottomLine} onChange={(e) => set('bottomLine', e.target.value)} />
      </label>
      <label className="field">
        <span>五分钟微启动</span>
        <textarea className="textarea" data-testid="line-micro" value={form.microStart} onChange={(e) => set('microStart', e.target.value)} />
      </label>
    </div>
  )
}
