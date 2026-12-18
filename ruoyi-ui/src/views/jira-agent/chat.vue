<template>
  <div class="ja-page">
    <aside class="ja-sidebar">
      <div class="ja-brand">
        <span class="ja-brand-mark" aria-hidden="true"><i class="el-icon-connection" /></span>
        <span>Jira 助手</span>
      </div>
      <button type="button" class="ja-new-session" @click="newSession">
        <i class="el-icon-plus" aria-hidden="true" /> 新建会话
      </button>
      <p class="ja-sidebar-label">会话记录</p>
      <ul v-loading="sessionsLoading" class="ja-session-list">
        <li v-for="item in sessions" :key="item.id">
          <button
            type="button"
            class="ja-session-item"
            :class="{ 'is-active': item.id === sessionId }"
            :aria-current="item.id === sessionId ? 'true' : null"
            @click="switchSession(item.id)"
          >
            <i class="el-icon-chat-square" aria-hidden="true" />
            <span class="ja-session-title">{{ item.title || '新会话' }}</span>
          </button>
        </li>
      </ul>
      <p v-if="!sessionsLoading && !sessions.length" class="ja-empty-hint">还没有会话，点击上方新建</p>
    </aside>

    <section
      class="ja-main"
      :class="{ 'ja-main--empty': !messages.length && !sending, 'ja-main--template': supportFormOpen }"
    >
      <header class="ja-header">
        <span>{{ activeSessionTitle }}</span>
        <span class="ja-header-context">Jira 工作台</span>
      </header>

      <div ref="pane" class="ja-pane">
        <div v-if="!messages.length && !sending" class="ja-welcome">
          <span class="ja-welcome-mark" aria-hidden="true"><i class="el-icon-connection" /></span>
          <h1>今天要处理什么任务？</h1>
          <p>查询 Jira 事项，或用自然语言整理一张运维工单。</p>
        </div>

        <div
          v-for="item in messages"
          :key="item.id"
          class="ja-message"
          :class="'ja-role-' + item.role"
        >
          <div class="ja-bubble" :class="{ 'ja-bubble--wide': item.operation || (item.issues && item.issues.length) }">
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
                <small v-if="item.operation.status === 'pending'">待确认</small>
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
          <div class="ja-bubble" :class="{ 'ja-bubble--wide': streamingIssues.length }">
            <p class="ja-text" role="status">
              {{ partial || '正在处理…' }}<span v-if="streamingIssues.length" class="ja-hint">（正在整理任务列表…）</span><span class="ja-caret" />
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
        <div class="ja-composer-box">
          <el-input
            ref="composerInput"
            v-model="draft"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 7 }"
            resize="none"
            aria-label="输入 Jira 需求"
            placeholder="描述你的 Jira 需求…"
            :disabled="sending"
            @keydown.enter.native.exact="handleComposerEnter"
          />
          <div class="ja-composer-actions">
            <button
              type="button"
              class="ja-template-button"
              :disabled="sending"
              :aria-expanded="supportFormOpen ? 'true' : 'false'"
              @click="supportFormOpen ? closeSupportForm() : openSupportForm()"
            ><i class="el-icon-document-add" aria-hidden="true" /> 运维支持模板</button>
            <button v-if="sending" type="button" class="ja-send" @click="stop">
              <i class="el-icon-video-pause" aria-hidden="true" /> 停止
            </button>
            <button v-else type="button" class="ja-send" :disabled="!draft.trim()" @click="send">
              发送 <i class="el-icon-top" aria-hidden="true" />
            </button>
          </div>
          <support-request-form
            v-show="supportFormOpen"
            ref="supportForm"
            @apply="applySupportDraft"
            @close="closeSupportForm"
          />
        </div>
        <p class="ja-hint-line">
          <span><i class="el-icon-lock" aria-hidden="true" /> 写操作会在确认后提交 Jira</span>
          <span>Enter 发送 · Shift + Enter 换行</span>
        </p>
      </div>

      <div v-if="!messages.length && !sending && !supportFormOpen" class="ja-shortcuts">
        <h2>常用操作</h2>
        <div class="ja-shortcut-grid">
          <button type="button" class="ja-shortcut" @click="openSupportForm">
            <span class="ja-shortcut-icon ja-shortcut-icon--teal"><i class="el-icon-document-add" aria-hidden="true" /></span>
            <span><strong>创建运维支持</strong><small>填写分类、工时和起止日期</small></span>
            <i class="el-icon-arrow-right ja-shortcut-arrow" aria-hidden="true" />
          </button>
          <button type="button" class="ja-shortcut" @click="fillDraft('列出 DSI 项目下未完成的任务')">
            <span class="ja-shortcut-icon ja-shortcut-icon--blue"><i class="el-icon-search" aria-hidden="true" /></span>
            <span><strong>查询任务</strong><small>按项目和状态查找事项</small></span>
            <i class="el-icon-arrow-right ja-shortcut-arrow" aria-hidden="true" />
          </button>
          <button type="button" class="ja-shortcut" @click="fillDraft('查看任务【填写任务编号】的详情')">
            <span class="ja-shortcut-icon ja-shortcut-icon--sand"><i class="el-icon-tickets" aria-hidden="true" /></span>
            <span><strong>查看任务详情</strong><small>按任务编号查看进度</small></span>
            <i class="el-icon-arrow-right ja-shortcut-arrow" aria-hidden="true" />
          </button>
        </div>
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
import SupportRequestForm from './SupportRequestForm.vue'

let messageSeq = 0

export default {
  name: 'JiraAgentChat',
  components: { SupportRequestForm },
  data() {
    return {
      sessions: [],
      sessionsLoading: false,
      sessionId: '',
      messages: [],
      draft: '',
      supportFormOpen: false,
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
  computed: {
    activeSessionTitle() {
      const session = this.sessions.find(item => item.id === this.sessionId)
      return (session && session.title) || '新会话'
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
    handleComposerEnter(event) {
      if (event.isComposing || event.keyCode === 229) return
      event.preventDefault()
      this.send()
    },
    openSupportForm() {
      this.supportFormOpen = true
      this.$nextTick(() => this.$refs.supportForm.focusProject())
    },
    closeSupportForm() {
      this.supportFormOpen = false
      this.$nextTick(() => this.$refs.composerInput.focus())
    },
    applySupportDraft(text) {
      this.supportFormOpen = false
      this.fillDraft(text)
    },
    fillDraft(text) {
      this.draft = [this.draft.trimEnd(), text].filter(Boolean).join('\n\n')
      this.$nextTick(() => this.$refs.composerInput.focus())
    },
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
      this.supportFormOpen = false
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

<style lang="scss" scoped src="./chat.scss"></style>
