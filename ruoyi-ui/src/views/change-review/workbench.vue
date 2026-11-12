<template>
<div class="cr-page cr-workbench">
  <header class="cr-header">
    <div class="cr-workbench-title">
      <el-button
        circle
        size="small"
        icon="el-icon-back"
        aria-label="返回变更文档管理"
        @click="$router.push('/change-review/orders')"
      />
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
      <div class="cr-pane-bar"><strong>合规审核</strong>
        <review-status
          v-if="audit"
          :status="audit.effectiveStatus"
        />
      </div>
      <div class="cr-audit-picker">
        <el-select
          v-model="auditId"
          size="small"
          aria-label="审核记录"
          @change="changeAudit"
        >
          <el-option
            v-for="item in version.audits"
            :key="item.id"
            :value="item.id"
            :label="`审核 #${item.id} · ${displayTime(item.createdAt)}`"
          />
        </el-select><span
          v-if="audit"
          class="cr-rule-version"
        >规则 v{{ audit.promptVersion }}</span>
      </div>
      <el-tabs
        v-model="tab"
        class="cr-review-tabs"
      >
        <el-tab-pane
          label="审核发现"
          name="findings"
        ><review-findings :audit="audit" :can-confirm="canConfirm" :acting="acting" @locate="locate" @retry="retry" @confirm="confirmationOpen = true" /></el-tab-pane>
        <el-tab-pane
          label="Agent 对话"
          name="chat"
        ><review-chat ref="chatPane" :version-no="version.versionNo" :audit-id="auditId" :audit="audit" :messages="messages" :question.sync="question" :sending="sending" :chat-busy="chatBusy" @send="send" /></el-tab-pane>
        <el-tab-pane
          label="历史记录"
          name="history"
        >
          <div class="cr-history">
            <section
              v-for="item in order.versions"
              :key="item.id"
            >
              <h3>v{{ item.versionNo }} <small>{{ displayTime(item.createdAt) }}</small></h3><button
                class="cr-history-file"
                @click="changeVersion(item.id)"
              >{{ item.fileName }}</button><button
                v-for="record in item.audits"
                :key="record.id"
                class="cr-history-audit"
                @click="selectHistorical(item.id, record.id)"
              >
                <div><span>审核 #{{ record.id }}</span>
                  <review-status :status="record.effectiveStatus" />
                </div>
                <p>{{ record.summary || (record.error && record.error.message) || '等待审核结果' }}</p>
                <small>{{ displayTime(record.createdAt) }} · 规则 v{{ record.promptVersion }}</small>
                <p v-if="record.confirmation">人工确认 · {{ record.confirmation.author }} ·
                  {{ record.confirmation.reason }}</p>
              </button>
            </section>
          </div>
        </el-tab-pane>
      </el-tabs>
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
import ReviewFindings from './components/ReviewFindings'
import ReviewChat from './components/ReviewChat'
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
    ReviewFindings,
    ReviewChat
  },
  data() {
    return {
      order: {
        versions: []
      },
      versionId: null,
      auditId: null,
      messages: [],
      preview: '',
      previewUrl: '',
      anchor: '',
      tab: 'findings',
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
        if (!this.versionId) this.changeVersion(order.latestVersionId)
        await this.loadMessages()
      } catch (error) {
        if (generation === this.generation) this.error = errorMessage(error)
      } finally {
        if (generation === this.generation) {
          this.loading = false;
          this.timer = setTimeout(() => this.load(), 4000)
        }
      }
    },
    changeVersion(id) {
      this.versionId = id;
      this.auditId = this.version && this.version.audit ? this.version.audit.id : null;
      this.question = '';
      this.messages = [];
      this.anchor = '';
      this.loadPreview();
      this.loadMessages()
    },
    changeAudit() {
      this.question = '';
      this.messages = [];
      this.loadMessages()
    },
    selectHistorical(versionId, auditId) {
      this.changeVersion(versionId);
      this.auditId = auditId;
      this.loadMessages();
      this.tab = 'findings'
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
    async loadMessages() {
      const generation = ++this.messageGeneration
      if (!this.auditId) return
      const auditId = this.auditId
      try {
        const data = await getMessages(auditId);
        if (generation === this.messageGeneration && auditId === this.auditId) this.messages = data
      } catch (error) {
        if (generation === this.messageGeneration) this.error = errorMessage(error)
      }
    },
    locate(id) {
      if (/^b\d+$/.test(id)) this.anchor = id
    },
    async download() {
      try {
        await downloadVersion(this.version)
      } catch (error) {
        this.$message.error(errorMessage(error))
      }
    },
    async retry() {
      this.acting = true;
      try {
        const result = await retryAudit(this.versionId);
        await this.load();
        this.auditId = result.auditId;
        this.loadMessages()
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
      this.sending = true
      try {
        await sendMessage(this.auditId, this.question.trim());
        this.question = '';
        await this.loadMessages();
        this.$nextTick(() => {
          if (this.$refs.chatPane) this.$refs.chatPane.scrollToEnd()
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
