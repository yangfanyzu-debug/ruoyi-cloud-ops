<template>
<div class="cr-page cr-workbench">
  <header class="cr-header">
    <div class="cr-workbench-title">
      <span class="cr-workbench-mark"><i class="el-icon-document-checked" /></span>
      <div>
        <h1>{{ version ? version.title : '审核工作台' }}</h1>
        <p class="cr-subtitle"><span class="cr-mono">{{ order.changeNo }}</span><span v-if="version"> ·
            {{ version.systemName }} · {{ version.changeType }}</span></p>
      </div>
    </div>
    <div class="cr-tools">
      <el-button
        size="small"
        icon="el-icon-refresh"
        :loading="loading"
        @click="load"
      >刷新</el-button>
      <el-button
        v-if="version"
        v-hasPermi="['change:review:download']"
        size="small"
        icon="el-icon-download"
        @click="download"
      >下载原文</el-button>
    </div>
  </header>
  <el-alert
    v-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="cr-error"
  />
  <div
    v-if="version"
    class="cr-workspace"
  >
    <section class="cr-document cr-surface">
      <div class="cr-pane-bar"><strong>变更原文</strong>
        <el-select
          :value="versionId"
          size="small"
          aria-label="文档版本"
          @change="changeVersion"
        >
          <el-option
            v-for="item in order.versions"
            :key="item.id"
            :value="item.id"
            :label="`v${item.versionNo} · ${displayTime(item.createdAt)}`"
          />
        </el-select>
      </div>
      <div
        v-if="previewError"
        class="cr-empty"
      >{{ previewError }}
        <el-button
          type="text"
          @click="loadPreview"
        >重新加载</el-button>
      </div>
      <div
        v-else
        v-loading="previewLoading"
        class="cr-preview"
      ><iframe
          v-if="preview"
          :key="versionId"
          :src="previewUrl + (anchor ? '#crr-' + anchor : '')"
          sandbox=""
          referrerpolicy="no-referrer"
          title="变更文档原文预览"
        />
        <div
          v-else
          class="cr-empty"
        >正在读取文档</div>
      </div>
    </section>
    <section class="cr-review cr-surface">
      <div class="cr-pane-bar">
        <div><strong>审核记录与变更 Agent</strong>
          <p class="cr-subtitle">当前对话：v{{ version.versionNo }} · 审核 #{{ auditId }}</p>
        </div>
        <review-status v-if="audit" :status="audit.effectiveStatus" />
      </div>
      <review-chat ref="chatPane" :version-no="version.versionNo" :audit-id="auditId" :audit="audit"
        :threads="threads" :conversations="conversations" :message-errors="messageErrors"
        :question.sync="question" :sending="sending" :chat-busy="chatBusy" :can-confirm="canConfirm" :acting="acting"
        @select="selectHistorical" @locate="locate" @retry="retry" @confirm="confirmationOpen = true"
        @reload-messages="reloadMessages" @send="send" />
    </section>
  </div>
  <div
    v-else
    v-loading="loading"
    class="cr-empty"
  >{{ error ? '文档暂不可用' : '正在读取变更单' }}</div>
  <el-dialog
    title="人工确认合规通过"
    :visible.sync="confirmationOpen"
    width="min(520px, 94vw)"
    :close-on-click-modal="false"
  >
    <p class="cr-subtitle">确认仅对当前版本、本次审核有效。AI 原始结论和问题将继续保留。</p>
    <el-input
      v-model="reason"
      type="textarea"
      :rows="5"
      maxlength="4000"
      show-word-limit
      placeholder="请填写确认通过的理由（必填）"
      style="margin-top:20px"
    /><span slot="footer">
      <el-button @click="confirmationOpen = false">取消</el-button>
      <el-button
        type="primary"
        :loading="acting"
        :disabled="!reason.trim()"
        @click="confirm"
      >确认通过</el-button>
    </span>
  </el-dialog>
</div>
</template>

<script>
import ReviewChat from './components/ReviewChat'
import { auditThreads, loadConversations } from './conversation'
import ReviewStatus from './components/ReviewStatus'
import {
  getOrder,
  getPreview,
  getMessages,
  sendMessage,
  retryAudit,
  confirmAudit,
  downloadVersion,
  errorMessage
} from '@/api/change-review'
import {
  displayTime
} from './presentation'

export default {
  name: 'ChangeReviewWorkbench',
  components: {
    ReviewStatus,
    ReviewChat
  },
  data() {
    return {
      order: {
        versions: []
      },
      versionId: null,
      auditId: null,
      conversations: {},
      messageErrors: {},
      preview: '',
      previewUrl: '',
      anchor: '',
      loading: false,
      previewLoading: false,
      previewError: '',
      error: '',
      question: '',
      reason: '',
      sending: false,
      acting: false,
      confirmationOpen: false,
      timer: null,
      generation: 0,
      previewGeneration: 0,
      messageGeneration: 0
    }
  },
  computed: {
    version() {
      return this.order.versions.find(item => item.id === this.versionId)
    },
    audit() {
      return this.version && this.version.audits.find(item => item.id === this.auditId)
    },
    threads() {
      return auditThreads(this.order.versions)
    },
    messages() {
      return this.conversations[this.auditId] || []
    },
    chatBusy() {
      return this.messages.some(item => ['pending', 'running'].includes(item.status))
    },
    canConfirm() {
      return this.audit && this.audit.isFinished && !this.audit.confirmation && this.versionId === this.order
        .latestVersionId && this.version.audit.id === this.auditId
    }
  },
  watch: {
    '$route.params.orderId'() {
      this.versionId = null
      this.auditId = null
      this.conversations = {}
      this.messageErrors = {}
      this.previewGeneration++
      this.messageGeneration++
      this.load()
    }
  },
  created() {
    this.load()
  },
  beforeDestroy() {
    this.generation++;
    this.previewGeneration++;
    this.messageGeneration++;
    clearTimeout(this.timer);
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
  },
  methods: {
    displayTime,
    async load() {
      clearTimeout(this.timer)
      const generation = ++this.generation
      this.loading = true
      try {
        const order = await getOrder(this.$route.params.orderId)
        if (generation !== this.generation) return
        this.order = order;
        this.error = ''
        const initial = !this.versionId
        if (initial) this.changeVersion(order.latestVersionId, false)
        await this.loadMessages()
        if (initial && generation === this.generation) {
          this.$nextTick(() => this.$refs.chatPane && this.$refs.chatPane.scrollToAudit(this.auditId))
        }
      } catch (error) {
        if (generation === this.generation) this.error = errorMessage(error)
      } finally {
        if (generation === this.generation) {
          this.loading = false;
          this.timer = setTimeout(() => this.load(), 4000)
        }
      }
    },
    changeVersion(id, refreshMessages = true) {
      const version = this.order.versions.find(item => item.id === id)
      this.selectHistorical(id, version && version.audit ? version.audit.id : null, refreshMessages)
    },
    selectHistorical(versionId, auditId, refreshMessages = true) {
      const changedVersion = this.versionId !== versionId
      this.versionId = versionId
      this.auditId = auditId
      this.question = ''
      this.reason = ''
      this.confirmationOpen = false
      if (changedVersion) {
        this.anchor = ''
        this.loadPreview()
      }
      if (refreshMessages) this.loadMessages()
    },
    async loadPreview() {
      const generation = ++this.previewGeneration
      this.preview = '';
      this.previewError = '';
      this.previewLoading = true
      try {
        const data = await getPreview(this.versionId);
        if (generation === this.previewGeneration) {
          if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
          this.preview = data.html;
          this.previewUrl = URL.createObjectURL(new Blob([data.html], {
            type: 'text/html;charset=utf-8'
          }))
        }
      } catch (error) {
        if (generation === this.previewGeneration) this.previewError = errorMessage(error)
      } finally {
        if (generation === this.previewGeneration) this.previewLoading = false
      }
    },
    async loadMessages(forceId) {
      const generation = ++this.messageGeneration
      const threads = this.threads.filter(({ audit }) => {
        const messages = this.conversations[audit.id]
        return audit.id === forceId || audit.id === this.auditId || !messages ||
          messages.some(item => ['pending', 'running'].includes(item.status))
      })
      // 优先加载当前对话；历史记录多时仍能及时继续追问。
      threads.sort((a, b) => Number(b.audit.id === this.auditId) - Number(a.audit.id === this.auditId))
      await loadConversations(threads, async ({ audit }) => {
        if (generation !== this.messageGeneration) return
        try {
          const messages = await getMessages(audit.id)
          if (generation !== this.messageGeneration) return
          this.$set(this.conversations, audit.id, messages)
          this.$delete(this.messageErrors, audit.id)
        } catch (error) {
          if (generation === this.messageGeneration) this.$set(this.messageErrors, audit.id, errorMessage(error))
        }
      })
    },
    reloadMessages(auditId) {
      this.loadMessages(auditId)
    },
    locate(id, versionId, auditId) {
      if (!/^b\d+$/.test(id)) return
      if (versionId !== this.versionId || auditId !== this.auditId) this.selectHistorical(versionId, auditId)
      this.anchor = id
    },
    async download() {
      try {
        await downloadVersion(this.version)
      } catch (error) {
        this.$message.error(errorMessage(error))
      }
    },
    async retry() {
      const versionId = this.versionId
      this.acting = true;
      try {
        const result = await retryAudit(versionId)
        await this.load()
        if (this.versionId === versionId) {
          this.selectHistorical(versionId, result.auditId)
          this.$nextTick(() => this.$refs.chatPane && this.$refs.chatPane.scrollToAudit(result.auditId))
        }
      } catch (error) {
        this.$message.error(errorMessage(error))
      } finally {
        this.acting = false
      }
    },
    async confirm() {
      this.acting = true;
      try {
        await confirmAudit(this.auditId, this.reason.trim());
        this.confirmationOpen = false;
        this.reason = '';
        await this.load()
      } catch (error) {
        this.$message.error(errorMessage(error))
      } finally {
        this.acting = false
      }
    },
    async send() {
      if (!this.question.trim() || this.sending || this.chatBusy || !this.audit || !this.audit.isFinished)
        return
      const auditId = this.auditId
      const question = this.question.trim()
      this.sending = true
      try {
        await sendMessage(auditId, question)
        if (this.auditId === auditId && this.question.trim() === question) this.question = ''
        await this.loadMessages(auditId)
        if (this.auditId === auditId) this.$nextTick(() => {
          if (this.$refs.chatPane) this.$refs.chatPane.scrollToConversation(auditId)
        })
      } catch (error) {
        this.$message.error(errorMessage(error))
      } finally {
        this.sending = false
      }
    }
  }
}
</script>
<style lang="scss" src="./workbench.scss" />
