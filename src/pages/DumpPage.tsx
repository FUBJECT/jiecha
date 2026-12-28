import { useEffect, useMemo, useRef, useState } from 'react'
import { getSpeechCtor, speechSupported } from '../lib/speech'
import { buildAiBrief, buildReminderText, destLabel, triageText } from '../lib/triage'
import { destActionLabel, useStore } from '../store'
import type { DumpDest, DumpPoint, DumpRecord } from '../types'

const DEST_OPTIONS: DumpDest[] = ['line', 'do', 'wait', 'cool', 'inbox']

export function DumpPage() {
  const {
    state,
    saveDump,
    updateDumpPoint,
    applyDumpPoint,
    removeDump,
    copyAndToast,
    showToast,
    setView,
  } = useStore()
  const [raw, setRaw] = useState('')
  const [current, setCurrent] = useState<DumpRecord | null>(null)
  const [listening, setListening] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)
  const canSpeak = useMemo(() => speechSupported(), [])
  const activeLines = state.lines.filter((line) => line.status === 'active')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault()
        runTriage()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function runTriage() {
    if (!raw.trim()) {
      showToast('先把想法倒进来')
      return
    }
    const points = triageText(raw, state.lines)
    const record = saveDump(raw, points)
    setCurrent(record)
  }

  function startSpeech() {
    const Ctor = getSpeechCtor()
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = 'zh-CN'
    rec.continuous = false
    rec.interimResults = false
    rec.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join('')
      setRaw((prev) => `${prev}${prev ? ' ' : ''}${text}`.trim())
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    setListening(true)
    rec.start()
  }

  const liveCurrent = current
    ? state.dumps.find((dump) => dump.id === current.id) ?? current
    : null

  useEffect(() => {
    if (!liveCurrent) return
    if (!window.matchMedia('(max-width: 899px)').matches) return
    const frame = window.requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [current?.id])

  return (
    <div className="stack">
      <div className="card stack">
        <label className="field">
          <span>想到哪说到哪，先倒出来</span>
          <textarea
            className="textarea"
            data-testid="dump-input"
            style={{ minHeight: 180 }}
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            placeholder="语音转文字也可以直接贴进来"
          />
        </label>
        <div className="btn-row">
          <button className="btn btn-primary" onClick={runTriage} data-testid="triage-btn">
            帮我理清
          </button>
          {canSpeak ? (
            <button className="btn" onClick={startSpeech} data-testid="speech-btn">
              {listening ? '正在听' : '开口说'}
            </button>
          ) : null}
        </div>
      </div>

      {liveCurrent ? (
        <div className="stack triage-result" data-testid="triage-result" ref={resultRef}>
          <div className="btn-row">
            <button
              className="btn"
              data-testid="copy-ai-brief"
              onClick={() => copyAndToast(buildAiBrief(liveCurrent.raw, liveCurrent.points), '交代词已复制')}
            >
              复制给 AI 的清晰交代词
            </button>
            <button
              className="btn"
              data-testid="copy-reminder"
              onClick={() => copyAndToast(buildReminderText(liveCurrent.points), '提醒文案已复制')}
            >
              复制提醒事项文案
            </button>
          </div>
          {liveCurrent.points.map((point) => (
            <PointCard
              key={point.id}
              point={point}
              lines={activeLines}
              onChange={(patch) => updateDumpPoint(liveCurrent.id, point.id, patch)}
              onApply={() => {
                applyDumpPoint(liveCurrent.id, point)
                showToast(point.dest === 'cool' ? '已送进冷静舱' : '已经放到该去的地方')
                if (point.dest === 'cool') setView('cool')
              }}
            />
          ))}
        </div>
      ) : null}

      <ListBlock title="执行清单" kind="do" />
      <ListBlock title="等待清单" kind="wait" />
      <ListBlock title="收集箱" kind="inbox" />

      <details className="history" data-testid="dump-history">
        <summary>最近的口喷记录</summary>
        <div className="stack" style={{ marginTop: 10 }}>
          {state.dumps.length === 0 ? <p className="muted">还没有记录。</p> : null}
          {state.dumps.map((dump) => (
            <div key={dump.id} className="card stack">
              <p style={{ margin: 0 }}>{dump.raw}</p>
              {dump.points.map((point) => (
                <div key={point.id} className="small">
                  {point.text} · {destLabel(point.dest)}
                  {point.done ? ' · 已处理' : ''}
                </div>
              ))}
              <div className="btn-row">
                <button
                  className="btn"
                  onClick={() => {
                    const point = dump.points[0]
                    if (!point) return
                    applyDumpPoint(dump.id, { ...point, dest: 'cool' })
                    showToast('已送进冷静舱')
                    setView('cool')
                  }}
                >
                  转入冷静舱
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    const line = activeLines[0]
                    const point = dump.points[0]
                    if (!line || !point) {
                      showToast('先留一条活线')
                      return
                    }
                    applyDumpPoint(dump.id, { ...point, dest: 'line', lineId: line.id })
                    showToast('已挂到活线')
                  }}
                >
                  转入活线
                </button>
                <button className="btn btn-danger" onClick={() => removeDump(dump.id)}>
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  )
}

function PointCard({
  point,
  lines,
  onChange,
  onApply,
}: {
  point: DumpPoint
  lines: { id: string; title: string }[]
  onChange: (patch: Partial<DumpPoint>) => void
  onApply: () => void
}) {
  return (
    <div className="card stack" data-testid={`point-${point.dest}`}>
      <p style={{ margin: 0 }} data-testid="clean-point">
        {point.text}
      </p>
      {point.dest === 'cool' ? (
        <div className="banner" data-testid="impulse-banner">
          这像是冲动新坑或想买的念头，建议先丢进 48 小时冷静舱。
        </div>
      ) : null}
      <div className="btn-row">
        {DEST_OPTIONS.map((dest) => (
          <button
            key={dest}
            className={`chip ${point.dest === dest ? 'active' : ''}`}
            onClick={() =>
              onChange({
                dest,
                lineId: dest === 'line' ? point.lineId || lines[0]?.id : undefined,
              })
            }
          >
            {destLabel(dest)}
          </button>
        ))}
      </div>
      {point.dest === 'line' ? (
        <select
          className="select"
          value={point.lineId ?? ''}
          onChange={(event) => onChange({ lineId: event.target.value })}
        >
          {lines.map((line) => (
            <option key={line.id} value={line.id}>
              {line.title}
            </option>
          ))}
        </select>
      ) : null}
      <button className="btn btn-primary" disabled={point.done} onClick={onApply} data-testid="apply-point">
        {point.done ? '已处理' : destActionLabel(point.dest)}
      </button>
    </div>
  )
}

function ListBlock({ title, kind }: { title: string; kind: 'do' | 'wait' | 'inbox' }) {
  const { state, toggleListItem } = useStore()
  const items = state.lists.filter((item) => item.kind === kind)
  if (!items.length) return null
  return (
    <details className="history" open>
      <summary>
        {title} {items.filter((item) => !item.done).length} 条
      </summary>
      <div className="stack" style={{ marginTop: 8 }}>
        {items.map((item) => (
          <label key={item.id} className="card" style={{ display: 'flex', gap: 8 }}>
            <input type="checkbox" checked={item.done} onChange={() => toggleListItem(item.id)} />
            <span style={{ textDecoration: item.done ? 'line-through' : 'none' }}>{item.text}</span>
          </label>
        ))}
      </div>
    </details>
  )
}
