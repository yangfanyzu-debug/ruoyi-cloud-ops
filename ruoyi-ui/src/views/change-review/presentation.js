export const statuses = {
  pending: {
    label: '排队中',
    tone: 'waiting'
  },
  running: {
    label: '审核中',
    tone: 'active'
  },
  pass: {
    label: 'AI通过',
    tone: 'success'
  },
  manual_pass: {
    label: '人工确认通过',
    tone: 'success'
  },
  fail: {
    label: '不通过',
    tone: 'danger'
  },
  review: {
    label: '需复核',
    tone: 'warning'
  },
  failed: {
    label: '执行失败',
    tone: 'danger'
  },
  na: {
    label: '不适用',
    tone: 'muted'
  }
}

export function statusInfo(status) {
  return statuses[status] || {
    label: '待审核',
    tone: 'muted'
  }
}

export function displayTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-CN', {
    hour12: false
  })
}

export function promptRules(content) {
  return String(content || '').split('\n').map(line => line.trim()).filter(line => /^R\d{3}\b/.test(line))
}
