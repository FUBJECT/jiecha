import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import type { ViewId } from '../types'

const NAV: Array<{ id: ViewId; label: string }> = [
  { id: 'home', label: '接茬' },
  { id: 'dump', label: '口喷台' },
  { id: 'cool', label: '冷静舱' },
  { id: 'who', label: '找谁干' },
]

export function Shell({
  children,
  onOpenRules,
  onOpenPalette,
}: {
  children: ReactNode
  onOpenRules: () => void
  onOpenPalette: () => void
}) {
  const { view, setView, state, setTheme } = useStore()
  const title =
    view === 'home'
      ? '接茬'
      : view === 'dump'
        ? '口喷台'
        : view === 'cool'
          ? '冷静舱'
          : view === 'who'
            ? '找谁干'
            : '设置'

  return (
    <div className="app-shell">
      <aside className="side-nav">
        <div>
          <div className="brand-kicker">防断片工作台</div>
          <h1 className="brand-title">接茬</h1>
        </div>
        {NAV.map((item) => (
          <button
            key={item.id}
            className={`btn nav-btn ${view === item.id ? 'active' : ''}`}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button className="btn nav-btn" onClick={onOpenRules}>
          硬规矩
        </button>
        <button
          className={`btn nav-btn ${view === 'settings' ? 'active' : ''}`}
          onClick={() => setView('settings')}
        >
          设置
        </button>
        <button
          className="btn nav-btn"
          onClick={() => setTheme(state.theme === 'paper' ? 'charcoal' : 'paper')}
        >
          {state.theme === 'paper' ? '换成炭黑' : '换成暖纸'}
        </button>
        <p className="muted small">快捷键可打开口喷或切换页面</p>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="brand-block">
            <div className="brand-kicker">打开就能接上</div>
            <h1 className="brand-title">{title}</h1>
          </div>
          <div className="top-actions">
            <button className="btn btn-ghost" onClick={onOpenPalette} data-testid="open-palette">
              快捷
            </button>
            <button className="btn btn-ghost" onClick={onOpenRules} data-testid="open-rules">
              硬规矩
            </button>
            <button className="btn btn-ghost" onClick={() => setView('settings')}>
              设置
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => setTheme(state.theme === 'paper' ? 'charcoal' : 'paper')}
              data-testid="theme-toggle"
            >
              {state.theme === 'paper' ? '炭黑' : '暖纸'}
            </button>
          </div>
        </header>
        <div className="page">{children}</div>
      </div>

      <nav className="bottom-tabs" aria-label="主要页面">
        {NAV.map((item) => (
          <button
            key={item.id}
            className={`tab-btn ${view === item.id ? 'active' : ''}`}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

export function useHotkeys(onPalette: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onPalette()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onPalette])
}

export function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  return (
    <div className="toast" role="status" data-testid="toast">
      {toast.text}
    </div>
  )
}

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
}

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  useEscapeClose(onClose)
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(event) => event.stopPropagation()} role="dialog" aria-label={title}>
        <div className="line-meta" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function RulesDrawer({ onClose }: { onClose: () => void }) {
  const { state, addRule, removeRule } = useStore()
  const [text, setText] = useState('')
  useEscapeClose(onClose)
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer" data-testid="rules-drawer">
        <div className="line-meta">
          <h2 style={{ margin: 0, fontSize: 22 }}>硬规矩</h2>
          <button className="btn btn-ghost" onClick={onClose}>
            收起
          </button>
        </div>
        <p className="muted small">归档时留下的防踩坑句子。复制接力包时可以勾选附带。</p>
        <div className="stack" style={{ marginTop: 14 }}>
          <label className="field">
            <span>新加一条</span>
            <textarea
              className="textarea"
              style={{ minHeight: 80 }}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="下次遇到什么情况，强制做什么"
            />
          </label>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!text.trim()) return
              addRule(text)
              setText('')
            }}
          >
            记下这条
          </button>
          {state.rules.map((rule) => (
            <div key={rule.id} className="card">
              <p className="rule-text" style={{ margin: 0 }}>{rule.text}</p>
              {rule.fromLineTitle ? (
                <p className="muted small">来自「{rule.fromLineTitle}」</p>
              ) : null}
              <button className="btn btn-ghost btn-danger" onClick={() => removeRule(rule.id)}>
                删掉
              </button>
            </div>
          ))}
        </div>
      </aside>
    </>
  )
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const { setView } = useStore()
  const [q, setQ] = useState('')
  const items = [
    { id: 'dump' as const, label: '去口喷台，把碎碎念倒出来' },
    { id: 'home' as const, label: '回接茬，看正在推进的活线' },
    { id: 'cool' as const, label: '去冷静舱，先别开新坑' },
    { id: 'who' as const, label: '去找谁干，决定这件事交给谁' },
    { id: 'settings' as const, label: '打开设置和数据备份' },
  ].filter((item) => item.label.includes(q.trim()) || !q.trim())

  return (
    <Modal title="快捷打开" onClose={onClose}>
      <div className="stack">
        <input
          className="input"
          autoFocus
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="想去哪，或直接回车去口喷台"
          data-testid="palette-input"
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              setView(items[0]?.id ?? 'dump')
              onClose()
            }
          }}
        />
        {items.map((item) => (
          <button
            key={item.id}
            className="btn"
            style={{ justifyContent: 'flex-start' }}
            onClick={() => {
              setView(item.id)
              onClose()
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </Modal>
  )
}
