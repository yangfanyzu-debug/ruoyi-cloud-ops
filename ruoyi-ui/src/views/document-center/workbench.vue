<template>
<div class="dc-workbench dc-desk">
  <div class="dc-desk-bar">
    <div class="dc-desk-title">
      <h1 :title="document.fileName">{{ document.fileName }}</h1>
      <span class="dc-desk-meta">
        {{ document.extension }} · {{ formatSize(document.fileSize) }} · {{ document.charCount }} 字
        · 上传人 {{ document.uploader || '未知' }} · {{ formatTime(document.createdAt) }}
      </span>
    </div>
    <div class="dc-desk-actions">
      <span
        class="dc-badge"
        :class="statusClass(document.status)"
      >{{ statusText(document.status) }}</span>
      <el-button
        size="mini"
        icon="el-icon-download"
        @click="download"
      >下载</el-button>
      <el-button
        size="mini"
        icon="el-icon-back"
        @click="close"
      >关闭</el-button>
    </div>
  </div>

  <div class="dc-desk-body">
    <section class="dc-desk-doc">
      <div class="dc-desk-pane-head">
        <strong>文档预览</strong>
        <span class="dc-hint">{{ previewHint }}</span>
      </div>
      <div
        v-loading="previewLoading"
        class="dc-desk-preview"
      >
        <vue-office-docx
          v-if="isDocx"
          :src="previewSource"
          @rendered="previewLoading = false"
          @error="previewFailed"
        />
        <iframe
          v-else-if="isPdf"
          :src="previewSource"
          class="dc-desk-iframe"
          title="文档预览"
        />
        <pre
          v-else-if="isText"
          class="dc-desk-text"
        >{{ textContent }}</pre>
        <div
          v-else
          class="dc-desk-blank"
        >这个格式不支持在浏览器里预览，请下载后查看。</div>
      </div>
    </section>

    <aside class="dc-desk-side">
      <div class="dc-panel">
        <div class="dc-panel-head">
          <h2>审核提示词</h2>
          <span
            v-if="promptDirty"
            class="dc-hint dc-dirty"
          >有未保存的修改</span>
        </div>
        <div class="dc-panel-body">
          <el-input
            v-model="prompt"
            type="textarea"
            :rows="8"
            resize="vertical"
            maxlength="40000"
            class="dc-prompt-input"
            placeholder="写清楚审核规则：检查哪些项、什么条件判不通过、什么情况需要人工复核。"
          />
          <div class="dc-actions">
            <el-dropdown
              trigger="click"
              @command="onTemplateCommand"
            >
              <el-button
                size="small"
                icon="el-icon-document-copy"
              >默认模板<i class="el-icon-arrow-down el-icon--right" /></el-button>
              <el-dropdown-menu slot="dropdown">
                <el-dropdown-item command="fill">填入默认模板</el-dropdown-item>
                <el-dropdown-item command="manage">编辑默认模板…</el-dropdown-item>
                <el-dropdown-item command="save">把当前提示词存为默认模板</el-dropdown-item>
              </el-dropdown-menu>
            </el-dropdown>
            <div>
              <el-button
                size="small"
                :disabled="!promptDirty"
                @click="prompt = savedPrompt"
              >放弃修改</el-button>
              <el-button
                type="primary"
                size="small"
                :loading="savingPrompt"
                @click="savePrompt"
              >保存</el-button>
            </div>
          </div>
        </div>
      </div>

      <div class="dc-panel">
        <div class="dc-panel-head">
          <h2>{{ running ? '审核进度' : '审核报告' }}</h2>
          <el-button
            type="primary"
            size="small"
            icon="el-icon-video-play"
            :loading="starting"
            :disabled="!prompt.trim() || running"
            @click="start"
          >{{ running ? '审核中' : '开始审核' }}</el-button>
        </div>
        <div class="dc-panel-body">
          <el-alert
            v-if="auditError"
            :title="auditError"
            type="error"
            :closable="false"
            show-icon
          />

          <!-- 审核中：动态进度 -->
          <audit-progress
            v-if="running"
            :events="events"
            :started-at="(audit && audit.startedAt) || startedAtLocal"
            live
          />

          <!-- 完成：审核报告 -->
          <template v-else-if="result">
            <div class="dc-report">
              <div
                class="dc-report-verdict"
                :class="'is-' + result.conclusion"
              >
                <span class="dc-report-word">{{ conclusionText(result.conclusion) }}</span>
                <span class="dc-report-note">{{ result.findings.length }} 项问题</span>
              </div>
              <p
                v-if="result.summary"
                class="dc-report-summary"
              >{{ result.summary }}</p>
              <dl class="dc-report-meta">
                <div>
                  <dt>文档</dt>
                  <dd :title="document.fileName">{{ document.fileName }}</dd>
                </div>
                <div>
                  <dt>审核模型</dt>
                  <dd>{{ usedModel || '—' }}<span v-if="switchCount"> · 故障切换 {{ switchCount }} 次</span></dd>
                </div>
                <div>
                  <dt>耗时</dt>
                  <dd>{{ durationText }}</dd>
                </div>
                <div>
                  <dt>完成时间</dt>
                  <dd>{{ formatTime(audit.finishedAt) }}</dd>
                </div>
              </dl>
              <dl v-if="pdfCoverage.length" class="dc-pdf-coverage">
                <div v-for="item in pdfCoverage" :key="item.label">
                  <dt>{{ item.label }}</dt>
                  <dd>{{ item.pages }}</dd>
                </div>
              </dl>
              <el-alert
                v-if="result.warnings && result.warnings.length"
                :title="result.warnings.join('；')"
                type="warning"
                :closable="false"
                show-icon
                class="dc-report-warn"
              />
            </div>

            <h3
              v-if="result.findings.length"
              class="dc-section-title"
            >问题清单</h3>
            <div
              v-if="result.findings.length"
              class="dc-findings"
            >
              <article
                v-for="(finding, index) in result.findings"
                :key="index"
                class="dc-finding"
                :class="'is-' + finding.severity"
              >
                <div class="dc-finding-head">
                  <span class="dc-finding-severity">{{ severityText(finding.severity) }}</span>
                  <span class="dc-finding-issue">{{ finding.issue }}</span>
                </div>
                <p
                  v-if="finding.basis"
                  class="dc-finding-basis"
                >{{ finding.basis }}</p>
                <blockquote
                  v-if="finding.quote"
                  class="dc-quote"
                >{{ finding.quote }}</blockquote>
                <p
                  v-if="finding.suggestion"
                  class="dc-finding-suggestion"
                >建议：{{ finding.suggestion }}</p>
              </article>
            </div>
            <p
              v-else
              class="dc-hint"
            >没有发现问题。</p>

            <template v-if="result.suggestions && result.suggestions.length">
              <h3 class="dc-section-title">整体建议</h3>
              <ul class="dc-suggestions">
                <li
                  v-for="(item, index) in result.suggestions"
                  :key="index"
                >{{ item }}</li>
              </ul>
            </template>
          </template>

          <p
            v-else-if="!auditError"
            class="dc-hint"
          >还没有审核过。填好提示词后点「开始审核」。</p>

          <!-- 审核过程（结束后折叠） -->
          <div
            v-if="!running && events.length"
            class="dc-process"
          >
            <button
              type="button"
              class="dc-calls-toggle"
              @click="showProcess = !showProcess"
            >
              <i :class="showProcess ? 'el-icon-arrow-down' : 'el-icon-arrow-right'" />
              审核过程（{{ events.length }} 条）
            </button>
            <audit-progress
              v-if="showProcess"
              :events="events"
            />
          </div>

          <!-- 模型调用记录 -->
          <div
            v-if="!running && calls.length"
            class="dc-calls"
          >
            <button
              type="button"
              class="dc-calls-toggle"
              @click="showCalls = !showCalls"
            >
              <i :class="showCalls ? 'el-icon-arrow-down' : 'el-icon-arrow-right'" />
              模型调用记录（{{ calls.length }} 次尝试）
            </button>
            <div
              v-if="showCalls"
              class="dc-calls-list"
            >
              <div
                v-for="call in calls"
                :key="call.id"
                class="dc-call"
              >
                <span class="dc-call-step">{{ call.attemptNo }}</span>
                <span class="dc-call-model dc-mono">{{ call.modelName }}</span>
                <span
                  class="dc-call-state"
                  :class="'is-' + call.status"
                >{{ call.status === 'succeeded' ? '成功' : call.status === 'skipped' ? '跳过' : '失败' }}</span>
                <span class="dc-call-note">{{ call.errorMessage || (call.durationMs + ' ms') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  </div>
  <prompt-template-dialog
    v-if="templateVisible"
    :visible.sync="templateVisible"
  />
</div>
</template>

<script>
import VueOfficeDocx from '@vue-office/docx'
import '@vue-office/docx/lib/index.css'
import AuditProgress from './AuditProgress'
import PromptTemplateDialog from './PromptTemplateDialog'
import {
  downloadDocument,
  errorMessage,
  getAudit,
  getDefaultPrompt,
  getDocument,
  getDocumentText,
  previewUrl,
  saveDefaultPrompt,
  saveDocumentPrompt,
  startAudit,
  streamUrl
} from '@/api/document-center'
import { formatDateTime, formatPageRanges } from './format'

const STATUS_TEXT = {
  uploaded: '待审核',
  reviewing: '审核中',
  completed: '已完成',
  failed: '审核失败'
}

const CONCLUSION_TEXT = {
  pass: '通过',
  fail: '不通过',
  review: '需复核'
}

const SEVERITY_TEXT = {
  high: '高',
  medium: '中',
  low: '低'
}

export default {
  name: 'DocumentCenterWorkbench',
  components: { VueOfficeDocx, AuditProgress, PromptTemplateDialog },
  data() {
    return {
      previewLoading: true,
      savingPrompt: false,
      templateVisible: false,
      starting: false,
      showProcess: false,
      showCalls: false,
      error: '',
      auditError: '',
      document: { id: this.$route.params.documentId },
      prompt: '',
      savedPrompt: '',
      textContent: '',
      audit: null,
      calls: [],
      events: [],
      eventSeq: 0,
      startedAtLocal: '',
      stream: null,
      streamErrors: 0,
      timer: null
    }
  },
  computed: {
    documentId() {
      return this.$route.params.documentId
    },
    isDocx() {
      return this.document.extension === '.docx'
    },
    isPdf() {
      return this.document.extension === '.pdf'
    },
    isText() {
      return this.document.extension === '.txt' || this.document.extension === '.md'
    },
    previewSource() {
      return this.document.id ? previewUrl(this.document.id) : ''
    },
    previewHint() {
      if (this.isDocx) {
        return 'DOCX 原文'
      }
      if (this.isPdf) {
        return 'PDF 原文'
      }
      if (this.isText) {
        return '纯文本原文'
      }
      return ''
    },
    result() {
      return this.audit && this.audit.status === 'completed' ? this.audit.result : null
    },
    pdfCoverage() {
      const coverage = this.result && this.result.pdfCoverage
      if (!coverage) {
        return []
      }
      return [
        { label: '文字层送审页', pages: formatPageRanges(coverage.textLayerPages) },
        { label: '图片识别送审页', pages: formatPageRanges(coverage.imagePages) },
        { label: '需人工复核页', pages: formatPageRanges(coverage.unreviewedPages) }
      ]
    },
    running() {
      return !!this.audit && (this.audit.status === 'pending' || this.audit.status === 'running')
    },
    promptDirty() {
      return this.prompt !== this.savedPrompt
    },
    usedModel() {
      const succeeded = this.calls.filter(call => call.status === 'succeeded')
      return succeeded.length ? succeeded[succeeded.length - 1].modelName : ''
    },
    switchCount() {
      return this.calls.filter((call, index) => {
        const next = this.calls[index + 1]
        return next && call.status !== 'succeeded' && next.modelConfigId !== call.modelConfigId
      }).length
    },
    durationText() {
      if (!this.audit || !this.audit.startedAt || !this.audit.finishedAt) {
        return '—'
      }
      const started = new Date(this.audit.startedAt).getTime()
      const finished = new Date(this.audit.finishedAt).getTime()
      const seconds = Math.max(0, (finished - started) / 1000)
      return seconds < 60 ? seconds.toFixed(1) + ' 秒' : Math.floor(seconds / 60) + ' 分 ' + Math.round(seconds % 60) + ' 秒'
    }
  },
  created() {
    this.load()
  },
  beforeDestroy() {
    this.closeStream()
    this.clearTimer()
  },
  deactivated() {
    this.closeStream()
    this.clearTimer()
  },
  methods: {
    statusText(status) {
      return STATUS_TEXT[status] || status
    },
    statusClass(status) {
      return 'is-' + status
    },
    conclusionText(conclusion) {
      return CONCLUSION_TEXT[conclusion] || conclusion
    },
    severityText(severity) {
      return SEVERITY_TEXT[severity] || severity
    },
    formatSize(size) {
      if (!size && size !== 0) {
        return '-'
      }
      if (size < 1024) {
        return size + ' B'
      }
      if (size < 1024 * 1024) {
        return (size / 1024).toFixed(1) + ' KB'
      }
      return (size / 1024 / 1024).toFixed(2) + ' MB'
    },
    formatTime(value) {
      return formatDateTime(value)
    },
    previewFailed() {
      this.previewLoading = false
      this.error = '文档预览失败，可下载后查看'
    },
    async load() {
      try {
        const document = await getDocument(this.documentId)
        this.document = document
        this.prompt = document.prompt || ''
        this.savedPrompt = this.prompt
        if (document.latestAudit) {
          this.audit = document.latestAudit
          this.calls = document.latestAudit.modelCalls || []
          if (this.running) {
            this.openStream(document.latestAudit.id)
          }
        }
        if (this.isText) {
          const data = await getDocumentText(this.documentId)
          this.textContent = data.preview || ''
        }
      } catch (error) {
        this.error = errorMessage(error)
      } finally {
        this.previewLoading = false
      }
    },
    // ---------- 流式审核 ----------

    openStream(auditId) {
      this.closeStream()
      this.events = []
      this.eventSeq = 0
      this.streamErrors = 0
      const source = new EventSource(streamUrl(auditId))
      this.stream = source
      source.onmessage = message => {
        let data
        try {
          data = JSON.parse(message.data)
        } catch (error) {
          return
        }
        if (data.kind === 'closed') {
          this.closeStream()
          this.refreshAudit(auditId)
          return
        }
        this.eventSeq += 1
        this.events.push({ ...data, id: this.eventSeq })
      }
      source.onerror = () => {
        // EventSource 会自己重连；连续失败多次就退回轮询，别让页面一直空转。
        this.streamErrors += 1
        if (this.streamErrors > 5) {
          this.closeStream()
          this.startPolling(auditId)
        }
      }
    },
    closeStream() {
      if (this.stream) {
        this.stream.close()
        this.stream = null
      }
    },
    startPolling(auditId) {
      this.clearTimer()
      this.timer = setTimeout(() => this.refreshAudit(auditId), 3000)
    },
    clearTimer() {
      if (this.timer) {
        clearTimeout(this.timer)
        this.timer = null
      }
    },
    async refreshAudit(auditId) {
      if (!auditId) {
        return
      }
      try {
        const audit = await getAudit(auditId)
        this.audit = audit
        this.calls = audit.modelCalls || []
        if (audit.status === 'failed' && audit.error) {
          this.auditError = audit.error.message || '审核失败'
        }
        if (this.running) {
          this.startPolling(auditId)
        } else {
          this.clearTimer()
          this.showProcess = true
        }
      } catch (error) {
        this.auditError = errorMessage(error)
      }
    },
    // ---------- 提示词与审核 ----------

    async savePrompt() {
      this.savingPrompt = true
      try {
        await saveDocumentPrompt(this.documentId, this.prompt)
        this.savedPrompt = this.prompt
        this.$modal.msgSuccess('提示词已保存')
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.savingPrompt = false
      }
    },
    async useDefault() {
      try {
        const data = await getDefaultPrompt()
        if (!data.content) {
          this.templateVisible = true
          this.$modal.msgWarning('还没有默认模板，先在这里写一份')
          return
        }
        this.prompt = data.content
        this.$modal.msgSuccess('已填入默认模板，别忘保存')
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      }
    },
    onTemplateCommand(command) {
      if (command === 'fill') {
        this.useDefault()
      } else if (command === 'manage') {
        this.templateVisible = true
      } else if (command === 'save') {
        this.saveAsTemplate()
      }
    },
    saveAsTemplate() {
      const content = this.prompt.trim()
      if (!content) {
        this.$modal.msgWarning('请先填写当前文档的审核提示词')
        return
      }
      this.$modal.confirm('将当前提示词保存为全局默认模板？新上传的文档将使用这份模板。')
        .then(async () => {
          try {
            await saveDefaultPrompt(content)
            this.$modal.msgSuccess('已存为默认模板')
          } catch (error) {
            this.$modal.msgError(errorMessage(error))
          }
        })
        .catch(() => {})
    },
    async start() {
      if (!this.prompt.trim()) {
        return
      }
      this.starting = true
      this.auditError = ''
      this.calls = []
      this.events = []
      this.showProcess = false
      // worker 接手之前后端还没写 startedAt，先用本地时间起算，计时器才不会一直显示 0 秒。
      this.startedAtLocal = new Date().toISOString()
      try {
        await saveDocumentPrompt(this.documentId, this.prompt)
        this.savedPrompt = this.prompt
        const audit = await startAudit(this.documentId)
        this.audit = audit
        this.openStream(audit.id)
      } catch (error) {
        this.auditError = errorMessage(error)
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.starting = false
      }
    },
    async download() {
      try {
        await downloadDocument(this.document)
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      }
    },
    close() {
      window.close()
    }
  }
}
</script>

<style lang="scss" src="./dc.scss" />
<style lang="scss" scoped>
.dc-desk {
  padding: 16px;
  min-height: calc(100vh - 84px);
  // 超宽屏上给个上限，别让预览区拉得太宽。
  max-width: 1760px;
  margin: 0 auto;
}

.dc-desk-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  background: #fff;
  border: 1px solid var(--dc-line);
  border-radius: 6px;
  margin-bottom: 14px;
}

.dc-desk-title {
  min-width: 0;

  h1 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.dc-desk-meta {
  display: block;
  color: var(--dc-muted);
  font-size: 12px;
  margin-top: 4px;
}

.dc-desk-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.dc-desk-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 470px;
  gap: 14px;
  align-items: start;
}

.dc-desk-doc {
  position: sticky;
  top: 12px;
  background: #fff;
  border: 1px solid var(--dc-line);
  border-radius: 6px;
  overflow: hidden;
}

.dc-desk-pane-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--dc-line-soft);

  strong {
    font-size: 14px;
  }
}

.dc-desk-preview {
  height: calc(100vh - 230px);
  min-height: 460px;
  overflow: auto;
  background: #f6f8fb;
  padding: 16px;
}

.dc-desk-iframe {
  width: 100%;
  height: 100%;
  min-height: 430px;
  border: 0;
  background: #fff;
}

.dc-desk-text {
  margin: 0;
  padding: 18px 20px;
  background: #fff;
  border-radius: 5px;
  font-family: var(--dc-mono);
  font-size: 13px;
  line-height: 1.9;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--dc-ink);
}

.dc-desk-blank {
  padding: 80px 20px;
  text-align: center;
  color: var(--dc-muted);
  font-size: 13px;
}

.dc-desk-side {
  position: sticky;
  top: 12px;
  max-height: calc(100vh - 96px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 2px;
}

.dc-dirty {
  color: var(--dc-review);
}

/* ---------- 审核报告 ---------- */

.dc-report {
  border: 1px solid var(--dc-line);
  border-radius: 6px;
  overflow: hidden;
}

.dc-report-verdict {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 16px 18px;
  background: #f6f8fb;

  &.is-pass {
    background: #f1faf6;
  }

  &.is-fail {
    background: #fdf3f3;
  }

  &.is-review {
    background: #fdf8ee;
  }
}

.dc-report-word {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 1px;
  line-height: 1.2;

  .is-pass & {
    color: var(--dc-pass);
  }

  .is-fail & {
    color: var(--dc-fail);
  }

  .is-review & {
    color: var(--dc-review);
  }
}

.dc-report-note {
  color: var(--dc-muted);
  font-size: 12px;
}

.dc-report-summary {
  margin: 0;
  padding: 13px 18px;
  font-size: 13px;
  line-height: 1.85;
  color: var(--dc-ink-soft);
  border-top: 1px solid var(--dc-line-soft);
}

.dc-report-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 18px;
  margin: 0;
  padding: 13px 18px;
  background: #fafbfd;
  border-top: 1px solid var(--dc-line-soft);

  div {
    display: flex;
    gap: 10px;
    min-width: 0;
  }

  dt {
    flex-shrink: 0;
    width: 58px;
    color: var(--dc-muted);
    font-size: 12px;
    line-height: 1.7;
  }

  dd {
    margin: 0;
    font-size: 12px;
    line-height: 1.7;
    color: var(--dc-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.dc-pdf-coverage {
  display: grid;
  gap: 6px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--dc-line-soft);
  border-radius: 6px;
  font-size: 12px;

  > div {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr);
    gap: 8px;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
}

.dc-report-warn {
  border-radius: 0;
  border-left: 0;
  border-right: 0;
  border-bottom: 0;
}

.dc-process {
  margin-top: 18px;
  border-top: 1px solid var(--dc-line-soft);
  padding-top: 12px;
}

.dc-section-title {
  margin: 18px 0 10px;
  font-size: 13px;
  font-weight: 600;

  &:first-child {
    margin-top: 2px;
  }
}

.dc-suggestions {
  margin: 0;
  padding-left: 18px;
  color: var(--dc-ink-soft);
  font-size: 12px;
  line-height: 1.9;
}

.dc-calls {
  margin-top: 16px;
  border-top: 1px solid var(--dc-line-soft);
  padding-top: 12px;
}

.dc-calls-toggle {
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--dc-muted);
  font-size: 12px;
  cursor: pointer;

  i {
    margin-right: 4px;
  }

  &:hover {
    color: var(--dc-accent);
  }
}

.dc-calls-list {
  margin-top: 10px;
  border: 1px solid var(--dc-line-soft);
  border-radius: 5px;
  overflow: hidden;
}

.dc-call {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  font-size: 12px;
  border-bottom: 1px solid var(--dc-line-soft);

  &:last-child {
    border-bottom: 0;
  }
}

.dc-call-step {
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 50%;
  background: #f1f4f8;
  color: var(--dc-muted);
  font-size: 11px;
  flex-shrink: 0;
}

.dc-call-model {
  flex-shrink: 0;
  min-width: 120px;
}

.dc-call-state {
  flex-shrink: 0;
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 3px;

  &.is-succeeded {
    color: var(--dc-pass);
    background: #e8f6f0;
  }

  &.is-failed {
    color: var(--dc-fail);
    background: #fdeeee;
  }

  &.is-skipped {
    color: #6b7686;
    background: #f1f4f8;
  }
}

.dc-call-note {
  color: var(--dc-muted);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media(max-width:1200px) {
  .dc-desk-body {
    grid-template-columns: 1fr;
  }

  .dc-desk-doc,
  .dc-desk-side {
    position: static;
    max-height: none;
    overflow: visible;
  }
}
</style>
