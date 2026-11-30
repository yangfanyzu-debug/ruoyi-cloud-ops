import request from '@/utils/request'

const prefix = '/jira-agent-api'

const call = (url, method = 'get', data) => request({
  url: prefix + url,
  method,
  ...(method === 'get' ? { params: data } : { data }),
  headers: {
    showError: false,
    repeatSubmit: false
  }
}).then(response => response.data)

export const createSession = (title = '') => call('/sessions', 'post', { title })
export const listSessions = () => call('/sessions')
export const getSession = id => call(`/sessions/${id}`)
export const getOperation = id => call(`/operations/${id}`)
export const confirmOperation = (id, sessionId) => call(`/operations/${id}/confirm`, 'post', { sessionId })
export const cancelOperation = (id, sessionId) => call(`/operations/${id}/cancel`, 'post', { sessionId })

export function streamBase() {
  return process.env.VUE_APP_BASE_API + prefix
}

export function sessionEventsUrl(sessionId) {
  return `${streamBase()}/sessions/${sessionId}/events/stream`
}

/**
 * 浏览器端 axios 不支持流式响应，因此聊天流用 fetch + ReadableStream 手工解析 SSE。
 * EventSource 只能发 GET 且不能带请求体，所以聊天接口不用 EventSource。
 */
export async function chatStream({ sessionId, message, signal }, handlers = {}) {
  const response = await fetch(`${streamBase()}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message }),
    signal
  })

  if (!response.ok) {
    let detail = ''
    try {
      const payload = await response.json()
      detail = payload.message || payload.msg || ''
    } catch (error) {
      detail = ''
    }
    throw new Error(detail || `请求失败（HTTP ${response.status}）`)
  }

  if (!response.body || !response.body.getReader) {
    throw new Error('当前浏览器不支持流式响应，请升级浏览器或改用 Chrome')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary = buffer.indexOf('\n\n')
    while (boundary >= 0) {
      const frame = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      const parsed = parseFrame(frame)
      if (parsed && handlers.onEvent) handlers.onEvent(parsed.event, parsed.data)
      boundary = buffer.indexOf('\n\n')
    }
  }
}

export function openSessionEvents(sessionId, handlers = {}) {
  const source = new EventSource(sessionEventsUrl(sessionId))
  source.addEventListener('jira_event', event => {
    try {
      if (handlers.onEvent) handlers.onEvent(JSON.parse(event.data))
    } catch (error) {
      // 忽略无法解析的推送
    }
  })
  source.onerror = () => {
    if (handlers.onError) handlers.onError()
  }
  return source
}

function parseFrame(frame) {
  let event = ''
  const dataLines = []
  frame.split('\n').forEach(line => {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim())
    }
  })
  if (!event) return null
  try {
    return { event, data: JSON.parse(dataLines.join('\n') || '{}') }
  } catch (error) {
    return { event, data: {} }
  }
}
