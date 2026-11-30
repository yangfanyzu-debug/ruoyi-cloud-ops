<template>
  <div class="ja-page">
    <aside class="ja-sidebar">
      <el-button
        type="primary"
        size="small"
        icon="el-icon-plus"
        class="ja-new-session"
        @click="newSession"
      >新建会话</el-button>
      <ul v-loading="sessionsLoading" class="ja-session-list">
        <li
          v-for="item in sessions"
          :key="item.id"
          class="ja-session-item"
          :class="{ 'is-active': item.id === sessionId }"
          @click="switchSession(item.id)"
        >
          <span class="ja-session-title">{{ item.title || '新会话' }}</span>
          <span class="ja-session-time">{{ item.updatedAt }}</span>
        </li>
      </ul>
      <p v-if="!sessionsLoading && !sessions.length" class="ja-empty-hint">还没有会话，点击上方新建</p>
    </aside>

    <section class="ja-main">
      <header class="ja-header">
        <h2>JIRA Agent 助手</h2>
        <span class="ja-subtitle">连接 Jira Server 8.13.4，可查询、创建、更新、评论、指派与流转任务</span>
      </header>

      <div ref="pane" class="ja-pane">
        <div v-if="!messages.length" class="ja-welcome">
          <p>可以这样问我：</p>
          <ul>
            <li>「列出 OPS 项目下未完成的任务」</li>
            <li>「帮我创建一个任务：补齐监控面板」</li>
            <li>「把 OPS-101 指派给李四」</li>
            <li>「把 OPS-101 流转到完成」</li>
          </ul>
        </div>

        <div
          v-for="item in messages"
          :key="item.id"
          class="ja-message"
          :class="'ja-role-' + item.role"
        >
          <div class="ja-bubble">
            <p v-if="item.content" class="ja-text">{{ item.content }}</p>

            <el-table
              v-if="item.issues && item.issues.length"
              :data="item.issues"
              size="mini"
              border
              class="ja-issue-table"
            >
              <el-table-column prop="key" label="编号" width="110">
                <template slot-scope="scope">
                  <a :href="scope.row.url" target="_blank" rel="noopener">{{ scope.row.key }}</a>
                </template>
              </el-table-column>
              <el-table-column prop="summary" label="标题" min-width="200" show-overflow-tooltip />
              <el-table-column prop="status" label="状态" width="90" />
              <el-table-column prop="assignee" label="经办人" width="100">
                <template slot-scope="scope">{{ scope.row.assignee || '未分配' }}</template>
              </el-table-column>
              <el-table-column label="链接" width="70">
                <template slot-scope="scope">
                  <a :href="scope.row.url" target="_blank" rel="noopener">打开</a>
                </template>
              </el-table-column>
            </el-table>

            <div v-if="item.operation" class="ja-confirm">
              <div class="ja-confirm-head">
                <i class="el-icon-warning-outline" />
                <span>{{ item.operation.title || '待确认操作' }}</span>
              </div>
              <ul class="ja-confirm-rows">
                <li v-for="(row, index) in item.operation.fields" :key="index">
                  <span class="ja-confirm-label">{{ row.label }}</span>
                  <span class="ja-confirm-value">{{ row.value }}</span>
                </li>
              </ul>
              <div v-if="item.operation.status === 'pending'" class="ja-confirm-actions">
                <el-button
                  type="primary"
                  size="mini"
                  :loading="busyOperation === item.operation.operationId"
                  @click="confirmOperation(item.operation)"
                >确认执行</el-button>
                <el-button
                  size="mini"
                  :disabled="busyOperation === item.operation.operationId"
                  @click="cancelOperation(item.operation)"
                >取消</el-button>
              </div>
              <p v-else class="ja-confirm-state">操作状态：{{ operationStatusText(item.operation.status) }}</p>
            </div>
          </div>
        </div>

        <div v-if="sending" class="ja-message ja-role-assistant">
          <div class="ja-bubble">
            <p class="ja-text">
              {{ partial }}<span v-if="streamingIssues.length" class="ja-hint">（正在整理任务列表…）</span><span class="ja-caret" />
            </p>
            <el-table
              v-if="streamingIssues.length"
              :data="streamingIssues"
              size="mini"
              border
              class="ja-issue-table"
            >
              <el-table-column prop="key" label="编号" width="110">
                <template slot-scope="scope">
                  <a :href="scope.row.url" target="_blank" rel="noopener">{{ scope.row.key }}</a>
                </template>
              </el-table-column>
              <el-table-column prop="summary" label="标题" min-width="200" show-overflow-tooltip />
              <el-table-column prop="status" label="状态" width="90" />
              <el-table-column prop="assignee" label="经办人" width="100" />
            </el-table>
          </div>
        </div>
      </div>

      <div class="ja-composer">
        <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="ja-error">
          <el-button type="text" @click="retry">重试</el-button>
        </el-alert>
        <div class="ja-composer-row">
          <el-input
            v-model="draft"
            type="textarea"
            :rows="3"
            resize="none"
            placeholder="描述你的需求，例如：把 OPS-101 指派给李四"
            :disabled="sending"
            @keydown.enter.native.exact.prevent="send"
          />
          <div class="ja-composer-actions">
            <el-button v-if="sending" size="small" icon="el-icon-switch-button" @click="stop">停止生成</el-button>
            <el-button
              v-else
              type="primary"
              size="small"
              icon="el-icon-position"
              :disabled="!draft.trim()"
              @click="send"
            >发送</el-button>
          </div>
        </div>
        <p class="ja-hint-line">Enter 发送，Shift + Enter 换行。写操作会先展示内容，确认后才会真正提交 Jira。</p>
      </div>
    </section>
  </div>
</template>

<script>
import {
  cancelOperation,
  chatStream,
  confirmOperation,
  createSession,
  getSession,
  listSessions,
  openSessionEvents
} from '@/api/jiraAgent'

let messageSeq = 0

export default {
  name: 'JiraAgentChat',
  data() {
    return {
      sessions: [],
      sessionsLoading: false,
      sessionId: '',
      messages: [],
      draft: '',
      sending: false,
      partial: '',
      streamingIssues: [],
      error: '',
      lastUserMessage: '',
      controller: null,
      eventSource: null,
      busyOperation: ''
    }
  },
  async mounted() {
    await this.loadSessions()
    const latest = this.sessions[0]
    if (latest) {
      await this.switchSession(latest.id)
    } else {
      await this.newSession()
    }
    this.openEventChannel()
  },
  beforeDestroy() {
    this.stop()
    this.closeEventChannel()
  },
  methods: {
    async loadSessions() {
      this.sessionsLoading = true
      try {
        const payload = await listSessions()
        this.sessions = payload.sessions || []
      } catch (error) {
        this.error = this.readError(error)
      } finally {
        this.sessionsLoading = false
      }
    },
    async newSession() {
      try {
        const session = await createSession('')
        await this.loadSessions()
        await this.switchSession(session.id)
        this.$message.success('已新建会话')
      } catch (error) {
        this.error = this.readError(error)
      }
    },
    async switchSession(sessionId) {
      if (this.sending) this.stop()
      this.sessionId = sessionId
      this.error = ''
      this.partial = ''
      this.streamingIssues = []
      try {
        const payload = await getSession(sessionId)
        const operations = payload.operations || []
        this.messages = (payload.messages || []).map(item => {
          const meta = item.meta || {}
          let operation = null
          if (meta.operationId) {
            const stored = operations.find(entry => entry.id === meta.operationId)
            operation = {
              operationId: meta.operationId,
              tool: meta.tool || '',
              title: meta.title || '',
              fields: meta.fields || [],
              status: stored ? stored.status : 'pending'
            }
          }
          return {
            id: item.id,
            role: item.role,
            content: item.content,
            issues: meta.issues || [],
            operation
          }
        })
        this.scrollToBottom()
      } catch (error) {
        this.error = this.readError(error)
      }
    },
    async send() {
      const text = this.draft.trim()
      if (!text || this.sending) return

      this.draft = ''
      this.error = ''
      this.lastUserMessage = text
      this.messages.push({ id: `local-${++messageSeq}`, role: 'user', content: text, issues: [], operation: null })
      this.scrollToBottom()
      await this.runStream(text)
    },
    async runStream(text) {
      this.sending = true
      this.partial = ''
      this.streamingIssues = []
      this.controller = new AbortController()
      let finished = false

      try {
        await chatStream(
          { sessionId: this.sessionId, message: text, signal: this.controller.signal },
          {
            onEvent: (event, data) => {
              if (event === 'start') {
                if (data.sessionId && !this.sessionId) this.sessionId = data.sessionId
              } else if (event === 'delta') {
                this.partial += data.content || ''
                this.scrollToBottom()
              } else if (event === 'issues') {
                const rows = data.issues || []
                this.streamingIssues = this.mergeIssues(this.streamingIssues, rows)
                this.scrollToBottom()
              } else if (event === 'pending') {
                this.pushAssistant({
                  content: data.message || '',
                  issues: this.streamingIssues,
                  operation: {
                    operationId: data.operationId,
                    tool: data.tool,
                    title: data.title,
                    fields: data.fields || [],
                    status: 'pending'
                  }
                })
                this.partial = ''
                this.streamingIssues = []
              } else if (event === 'result') {
                this.pushAssistant({
                  content: data.message || '',
                  issues: this.streamingIssues,
                  operation: null
                })
                this.partial = ''
                this.streamingIssues = []
              } else if (event === 'error') {
                this.error = this.describeError(data)
              } else if (event === 'done') {
                finished = true
              }
            }
          }
        )
        if (this.partial.trim()) {
          this.pushAssistant({ content: this.partial, issues: this.streamingIssues, operation: null })
        }
        if (!finished) {
          this.error = '连接已中断，助手可能没有完整回答，可以点击重试。'
        }
      } catch (error) {
        if (error && error.name === 'AbortError') {
          if (this.partial.trim()) {
            this.pushAssistant({ content: this.partial, issues: this.streamingIssues, operation: null })
          }
        } else {
          this.error = this.readError(error)
        }
      } finally {
        this.sending = false
        this.partial = ''
        this.streamingIssues = []
        this.controller = null
        await this.loadSessions()
      }
    },
    stop() {
      if (this.controller) {
        this.controller.abort()
        this.controller = null
      }
      this.sending = false
    },
    retry() {
      this.error = ''
      if (this.lastUserMessage) this.send()
    },
    async confirmOperation(operation) {
      this.busyOperation = operation.operationId
      try {
        const result = await confirmOperation(operation.operationId, this.sessionId)
        operation.status = 'succeeded'
        operation.fields = []
        this.pushAssistant({
          content: result.message || '操作已执行',
          issues: result.issueKey ? [{
            key: result.issueKey,
            summary: operation.title,
            status: '',
            assignee: '',
            url: result.issueUrl
          }] : [],
          operation: null
        })
        this.$message.success(result.message || '操作已执行')
      } catch (error) {
        const payload = error && error.response && error.response.data
        if (payload && payload.status) {
          operation.status = payload.status
          if (payload.status === 'failed' || payload.status === 'unknown') {
            this.error = payload.ambiguous
              ? `${payload.message || '请求超时'}。为避免重复写入，系统不会自动重试，请到 Jira 核实该操作的实际结果。`
              : (payload.message || payload.msg || '操作执行失败')
          }
          return
        }
        if (payload && payload.ambiguous) {
          operation.status = 'unknown'
          this.error = `${payload.message || '请求超时'}。为避免重复写入，系统不会自动重试，请到 Jira 核实该操作的实际结果。`
        } else {
          operation.status = 'failed'
          this.error = this.readError(error)
        }
      } finally {
        this.busyOperation = ''
      }
    },
    async cancelOperation(operation) {
      this.busyOperation = operation.operationId
      try {
        await cancelOperation(operation.operationId, this.sessionId)
        operation.status = 'cancelled'
        this.$message.info('已取消该操作')
      } catch (error) {
        this.error = this.readError(error)
      } finally {
        this.busyOperation = ''
      }
    },
    openEventChannel() {
      this.closeEventChannel()
      if (!this.sessionId) return
      this.eventSource = openSessionEvents(this.sessionId, {
        onEvent: payload => {
          const text = `${payload.issueKey} ${payload.summary}`
          const last = this.messages[this.messages.length - 1]
          if (last && last.content && last.content.indexOf(payload.summary) >= 0) {
            return
          }
          this.messages.push({
            id: `event-${++messageSeq}`,
            role: 'system',
            content: text,
            issues: [],
            operation: null
          })
          this.$message.info(text)
          this.scrollToBottom()
        }
      })
    },
    closeEventChannel() {
      if (this.eventSource) {
        this.eventSource.close()
        this.eventSource = null
      }
    },
    pushAssistant({ content, issues, operation }) {
      this.messages.push({
        id: `local-${++messageSeq}`,
        role: 'assistant',
        content,
        issues: issues || [],
        operation
      })
      this.scrollToBottom()
    },
    mergeIssues(current, incoming) {
      const merged = current.slice()
      incoming.forEach(row => {
        const index = merged.findIndex(item => item.key === row.key)
        if (index >= 0) {
          merged.splice(index, 1, { ...merged[index], ...row })
        } else {
          merged.push(row)
        }
      })
      return merged
    },
    operationStatusText(status) {
      const map = {
        pending: '待确认',
        executing: '执行中',
        succeeded: '已执行',
        failed: '执行失败',
        unknown: '结果待核实',
        cancelled: '已取消'
      }
      return map[status] || status
    },
    describeError(data) {
      const map = {
        JIRA_AUTH_FAILED: 'Jira 账号或密码错误，请检查后端 .env 配置。',
        JIRA_FORBIDDEN: 'Jira 账号权限不足，无法执行该操作。',
        JIRA_NOT_FOUND: 'Jira 中没有找到对应的任务。',
        JIRA_VALIDATION_FAILED: 'Jira 拒绝了这次提交，字段校验未通过。',
        JIRA_TIMEOUT: '请求 Jira 超时，请到 Jira 核实操作结果。',
        JIRA_UNAVAILABLE: 'Jira 服务暂时不可用，请稍后重试。',
        MODEL_ERROR: '模型服务调用失败，请稍后重试。',
        MODEL_TIMEOUT: '模型服务响应超时，请重试。'
      }
      return map[data.code] || data.message || '助手处理失败，请重试。'
    },
    readError(error) {
      const payload = error && error.response && error.response.data
      if (payload && (payload.message || payload.msg)) {
        return payload.message || payload.msg
      }
      return (error && error.message) || '请求失败，请重试。'
    },
    scrollToBottom() {
      this.$nextTick(() => {
        if (this.$refs.pane) {
          this.$refs.pane.scrollTop = this.$refs.pane.scrollHeight
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.ja-page {
  display: flex;
  height: calc(100vh - 84px);
  min-height: 560px;
  background: #f5f7fa;
  border-radius: 4px;
  overflow: hidden;
}

.ja-sidebar {
  width: 220px;
  flex: 0 0 220px;
  background: #fff;
  border-right: 1px solid #e4e7ed;
  display: flex;
  flex-direction: column;
  padding: 12px;
  overflow: hidden;
}

.ja-new-session {
  width: 100%;
  margin-bottom: 12px;
}

.ja-session-list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  flex: 1;
}

.ja-session-item {
  padding: 8px 10px;
  border-radius: 4px;
  cursor: pointer;
  margin-bottom: 4px;
  border: 1px solid transparent;

  &:hover {
    background: #f2f6fc;
  }

  &.is-active {
    background: #ecf5ff;
    border-color: #d9ecff;
  }
}

.ja-session-title {
  display: block;
  font-size: 13px;
  color: #303133;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ja-session-time {
  display: block;
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}

.ja-empty-hint {
  font-size: 12px;
  color: #909399;
  text-align: center;
  margin-top: 24px;
}

.ja-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ja-header {
  padding: 12px 20px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;

  h2 {
    margin: 0;
    font-size: 16px;
    color: #303133;
  }
}

.ja-subtitle {
  font-size: 12px;
  color: #909399;
}

.ja-pane {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
}

.ja-welcome {
  color: #909399;
  font-size: 13px;

  ul {
    padding-left: 18px;
  }
}

.ja-message {
  margin-bottom: 14px;
  display: flex;
}

.ja-role-user {
  justify-content: flex-end;
}

.ja-role-system {
  justify-content: center;
}

.ja-bubble {
  max-width: 78%;
  padding: 10px 14px;
  border-radius: 8px;
  background: #fff;
  border: 1px solid #e4e7ed;
  font-size: 13px;
  line-height: 1.7;
  color: #303133;
  word-break: break-word;
}

.ja-role-user .ja-bubble {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}

.ja-role-system .ja-bubble {
  background: #fdf6ec;
  border-color: #f5dab1;
  color: #b88230;
  font-size: 12px;
}

.ja-text {
  margin: 0;
  white-space: pre-wrap;
}

.ja-hint {
  color: #909399;
  font-size: 12px;
}

.ja-caret {
  display: inline-block;
  width: 7px;
  height: 14px;
  margin-left: 2px;
  vertical-align: -2px;
  background: #409eff;
  animation: ja-blink 1s steps(2, start) infinite;
}

@keyframes ja-blink {
  to { visibility: hidden; }
}

.ja-issue-table {
  margin-top: 10px;
}

.ja-confirm {
  margin-top: 10px;
  border: 1px solid #f5dab1;
  background: #fdf6ec;
  border-radius: 6px;
  padding: 10px 12px;
}

.ja-confirm-head {
  font-weight: 600;
  color: #b88230;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ja-confirm-rows {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;

  li {
    display: flex;
    gap: 10px;
    padding: 3px 0;
    border-bottom: 1px dashed #f0e0c8;
  }
}

.ja-confirm-label {
  flex: 0 0 92px;
  color: #909399;
}

.ja-confirm-value {
  flex: 1;
  color: #303133;
  word-break: break-all;
}

.ja-confirm-actions {
  margin-top: 10px;
}

.ja-confirm-state {
  margin: 8px 0 0;
  font-size: 12px;
  color: #909399;
}

.ja-composer {
  border-top: 1px solid #e4e7ed;
  background: #fff;
  padding: 10px 20px 12px;
}

.ja-composer-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.ja-composer-actions {
  flex: 0 0 auto;
  padding-top: 4px;
}

.ja-error {
  margin-bottom: 10px;
}

.ja-hint-line {
  margin: 6px 0 0;
  font-size: 12px;
  color: #909399;
}
</style>
