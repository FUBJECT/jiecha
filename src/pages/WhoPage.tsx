import { useMemo, useState } from 'react'
import { uid } from '../lib/id'
import { routeWho, SCENE_CHIPS } from '../lib/who'
import { useStore } from '../store'

export function WhoPage() {
  const { state, setRoles, copyAndToast, showToast } = useStore()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const result = useMemo(() => (query.trim() ? routeWho(query, state.roles) : null), [query, state.roles])

  return (
    <div className="stack">
      <div className="card stack">
        <label className="field">
          <span>现在想干嘛？</span>
          <input
            className="input"
            data-testid="who-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="一句话说就行"
          />
        </label>
        <div className="btn-row">
          {SCENE_CHIPS.map((chip) => (
            <button
              key={chip}
              className="chip"
              data-testid="who-chip"
              onClick={() => setQuery(chip)}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {result ? (
        <div className="card stack" data-testid="who-result">
          <div className="label">建议交给</div>
          <h2 style={{ margin: 0, fontSize: 26 }} data-testid="who-role">
            {result.role.name}
          </h2>
          <p style={{ margin: 0 }}>{result.reason}</p>
          <pre className="card small" data-testid="who-prompt" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
            {result.prompt}
          </pre>
          <button
            className="btn btn-primary"
            data-testid="copy-who"
            onClick={() => copyAndToast(result.prompt, '这句话已复制，直接去发')}
          >
            复制这句话直接去发
          </button>
        </div>
      ) : null}

      <div className="card stack">
        <div className="line-meta">
          <strong>我的分工角色</strong>
          <button className="btn btn-ghost" onClick={() => setEditing((v) => !v)}>
            {editing ? '收起编辑' : '编辑角色'}
          </button>
        </div>
        {state.roles.map((role) => (
          <div key={role.id} className="stack">
            {editing ? (
              <>
                <input
                  className="input"
                  value={role.name}
                  onChange={(event) =>
                    setRoles(state.roles.map((item) => (item.id === role.id ? { ...item, name: event.target.value } : item)))
                  }
                />
                <input
                  className="input"
                  value={role.blurb}
                  onChange={(event) =>
                    setRoles(state.roles.map((item) => (item.id === role.id ? { ...item, blurb: event.target.value } : item)))
                  }
                />
                <input
                  className="input"
                  value={role.keywords.join('、')}
                  onChange={(event) =>
                    setRoles(
                      state.roles.map((item) =>
                        item.id === role.id
                          ? { ...item, keywords: event.target.value.split(/[、,，]/).map((part) => part.trim()).filter(Boolean) }
                          : item,
                      ),
                    )
                  }
                />
              </>
            ) : (
              <div>
                <strong>{role.name}</strong>
                <p className="muted small" style={{ margin: '4px 0 0' }}>
                  {role.blurb}
                </p>
              </div>
            )}
          </div>
        ))}
        {editing ? (
          <button
            className="btn"
            onClick={() => {
              setRoles([
                ...state.roles,
                {
                  id: uid('role'),
                  name: '新角色',
                  blurb: '写一句这个角色负责什么',
                  keywords: ['新角色'],
                  reason: '这件事更适合交给这个角色。',
                },
              ])
              showToast('已加一个角色，改成你自己的叫法')
            }}
          >
            再加一个角色
          </button>
        ) : null}
      </div>
    </div>
  )
}
