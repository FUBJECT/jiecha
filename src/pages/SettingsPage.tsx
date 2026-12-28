import { useRef, useState } from 'react'
import { copyText, downloadText } from '../lib/clipboard'
import { exportMarkdown } from '../lib/markdown'
import { exportJson, parseImport } from '../lib/storage'
import { useStore } from '../store'

export function SettingsPage() {
  const { state, replaceState, resetSamples, wipeAll, showToast, setTheme } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [mdPreview, setMdPreview] = useState('')

  async function copyMarkdown() {
    const text = exportMarkdown(state)
    setMdPreview(text)
    const ok = await copyText(text)
    showToast(ok ? '笔记已复制' : '复制失败，下面可以手动选')
  }

  function downloadMarkdown() {
    const text = exportMarkdown(state)
    setMdPreview(text)
    downloadText('接茬笔记.md', text, 'text/markdown;charset=utf-8')
    showToast('笔记已下载')
  }

  return (
    <div className="stack">
      <div className="card stack">
        <strong>样子</strong>
        <div className="btn-row">
          <button className={`chip ${state.theme === 'paper' ? 'active' : ''}`} onClick={() => setTheme('paper')}>
            暖纸浅色
          </button>
          <button
            className={`chip ${state.theme === 'charcoal' ? 'active' : ''}`}
            onClick={() => setTheme('charcoal')}
          >
            炭黑深色
          </button>
        </div>
      </div>

      <div className="card stack">
        <strong>数据都在这台设备上</strong>
        <p className="muted small" style={{ margin: 0 }}>
          不联网也能用。换设备前先导出一份完整备份。
        </p>
        <div className="btn-row">
          <button
            className="btn btn-primary"
            data-testid="export-json"
            onClick={() => {
              downloadText('接茬备份.json', exportJson(state), 'application/json;charset=utf-8')
              showToast('完整备份已下载')
            }}
          >
            导出完整备份
          </button>
          <button className="btn" data-testid="import-json" onClick={() => fileRef.current?.click()}>
            导入完整备份
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            data-testid="import-file"
            onChange={async (event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              try {
                const text = await file.text()
                replaceState(parseImport(text))
                showToast('备份已还原')
              } catch (error) {
                showToast(error instanceof Error ? error.message : '这份备份读不出来')
              }
            }}
          />
        </div>
        <div className="btn-row">
          <button className="btn" data-testid="copy-md" onClick={copyMarkdown}>
            复制笔记
          </button>
          <button className="btn" data-testid="download-md" onClick={downloadMarkdown}>
            下载笔记
          </button>
        </div>
        {mdPreview ? (
          <textarea className="textarea" data-testid="md-preview" readOnly value={mdPreview} />
        ) : null}
      </div>

      <div className="card stack">
        <strong>重新开始</strong>
        <div className="btn-row">
          <button
            className="btn"
            data-testid="reset-samples"
            onClick={() => {
              resetSamples()
              showToast('示例数据已恢复')
            }}
          >
            重置示例数据
          </button>
          <button
            className="btn btn-danger"
            data-testid="wipe-all"
            onClick={() => {
              wipeAll()
              showToast('本地数据已清空')
            }}
          >
            清空本地数据
          </button>
        </div>
      </div>
    </div>
  )
}
