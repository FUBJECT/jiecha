export function daysSince(ts: number, now = Date.now()): number {
  return Math.max(0, Math.floor((now - ts) / 86_400_000))
}

export function pauseLabel(ts: number, now = Date.now()): string {
  const days = daysSince(ts, now)
  if (days <= 0) return '今天刚更新'
  return `停了 ${days} 天`
}

export function formatClock(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function remainLabel(endsAt: number, now = Date.now()): string {
  const ms = endsAt - now
  if (ms <= 0) return '已经到期'
  const totalSec = Math.floor(ms / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  if (days > 0) return `还剩 ${days} 天 ${hours} 小时`
  if (hours > 0) return `还剩 ${hours} 小时 ${minutes} 分`
  return `还剩 ${minutes} 分 ${seconds} 秒`
}

export function hoursLabel(hours: number): string {
  if (hours === 24) return '一天'
  if (hours === 72) return '三天'
  return '两天'
}
