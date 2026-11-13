<template>
<div class="cr-chat">
  <div ref="messages" class="cr-messages">
    <section v-for="thread in threads" :key="thread.audit.id" :id="`cr-thread-${thread.audit.id}`"
      class="cr-thread" :class="{ 'cr-thread--selected': thread.audit.id === auditId }">
      <div v-if="isFirstAudit(thread)" class="cr-submission">
        <review-avatar role="batch" />
        <div><strong>批次服务登记文档 · v{{ thread.version.versionNo }}</strong>
          <time>{{ displayTime(thread.version.createdAt) }}</time>
          <p>{{ thread.version.fileName }}</p>
        </div>
      </div>
      <article class="cr-audit-message">
        <review-avatar role="agent" />
        <div class="cr-bubble cr-audit-bubble">
        <div class="cr-message-meta">
          <strong>合规审核 Agent</strong>
          <time>{{ displayTime(thread.audit.createdAt) }}</time>
        </div>
        <div class="cr-thread-context">
          <span>v{{ thread.version.versionNo }} · 审核 #{{ thread.audit.id }} · 规则 v{{ thread.audit.promptVersion }}</span>
          <el-button type="text" size="mini" @click="$emit('select', thread.version.id, thread.audit.id)">
            {{ thread.audit.id === auditId ? '当前对话记录' : '查看原文并对话' }}
          </el-button>
        </div>
        <details :open="thread.audit.id === auditId" class="cr-audit-detail">
          <summary>
            <review-status :status="thread.audit.effectiveStatus" />
            <span>{{ thread.audit.summary || (thread.audit.error && thread.audit.error.message) || '等待审核结果' }}</span>
            <i class="el-icon-arrow-down" />
          </summary>
          <review-findings :audit="thread.audit" :can-confirm="canConfirm && thread.audit.id === auditId"
            :show-actions="thread.audit.id === auditId" :acting="acting"
            @locate="$emit('locate', $event, thread.version.id, thread.audit.id)"
            @retry="$emit('retry')" @confirm="$emit('confirm')" />
        </details>
        </div>
      </article>
      <article v-for="message in (conversations[thread.audit.id] || [])" :key="message.id" class="cr-message"
        :class="'cr-message--' + message.role">
        <review-avatar :role="message.role === 'assistant' ? 'agent' : 'user'" />
        <div class="cr-bubble">
        <div class="cr-message-meta">
          <strong>{{ message.role === 'assistant' ? '审核 Agent' : (message.author || '用户') }}</strong>
          <time>{{ displayTime(message.createdAt) }}</time>
        </div>
        <audit-markdown v-if="message.content" :content="message.content" />
        <p v-if="message.status === 'pending' || message.status === 'running'" class="cr-responding">
          <i class="el-icon-loading" /> 正在生成回复
        </p>
        <el-alert v-if="message.errorMessage" :title="message.errorMessage" type="error" :closable="false" />
        </div>
      </article>
      <el-alert v-if="messageErrors[thread.audit.id]" :title="messageErrors[thread.audit.id]" type="error" :closable="false">
        <el-button type="text" size="mini" @click="$emit('reload-messages', thread.audit.id)">重新加载这条审核的对话</el-button>
      </el-alert>
    </section>
  </div>
  <div v-hasPermi="['change:review:chat']" class="cr-composer">
    <p class="cr-chat-context">基于 v{{ versionNo }} · 审核 #{{ auditId }} 对话，可追问依据和修改建议。</p>
    <el-input :value="question" @input="$emit('update:question', $event)" type="textarea" :rows="2"
      resize="none" maxlength="4000" placeholder="询问问题原因、证据位置或修改建议"
      :disabled="sending || !audit || !audit.isFinished" @keydown.native.ctrl.enter.prevent="$emit('send')" />
    <div><span>Ctrl + Enter 发送</span>
      <el-button type="primary" size="small"
        :disabled="!question.trim() || chatBusy || !audit || !audit.isFinished" :loading="sending"
        @click="$emit('send')">发送 <i class="el-icon-top" /></el-button>
    </div>
  </div>
</div>
</template>

<script>
import AuditMarkdown from '@/views/report-management/audit-workbench/AuditMarkdown'
import ReviewFindings from './ReviewFindings'
import ReviewAvatar from './ReviewAvatar'
import ReviewStatus from './ReviewStatus'
import { displayTime } from '../presentation'

export default {
  name: 'ReviewChat',
  components: { AuditMarkdown, ReviewFindings, ReviewStatus, ReviewAvatar },
  props: {
    versionNo: Number,
    auditId: Number,
    audit: { type: Object, default: null },
    threads: { type: Array, default: () => [] },
    conversations: { type: Object, default: () => ({}) },
    messageErrors: { type: Object, default: () => ({}) },
    question: { type: String, default: '' },
    sending: Boolean,
    chatBusy: Boolean,
    canConfirm: Boolean,
    acting: Boolean
  },
  computed: {
    messages() { return this.conversations[this.auditId] || [] }
  },
  watch: {
    messages() {
      const area = this.$refs.messages
      if (area && area.scrollHeight - area.scrollTop - area.clientHeight < 100) {
        this.$nextTick(() => this.scrollToEnd())
      }
    }
  },
  methods: {
    displayTime,
    isFirstAudit(thread) {
      return this.threads.find(item => item.version.id === thread.version.id) === thread
    },
    scrollToAudit(id) {
      const area = this.$refs.messages
      const entry = this.$el.querySelector(`#cr-thread-${id}`)
      if (area && entry) area.scrollTop += entry.getBoundingClientRect().top - area.getBoundingClientRect().top - 12
    },
    scrollToConversation(id) {
      const area = this.$refs.messages
      const entry = this.$el.querySelector(`#cr-thread-${id}`)
      if (area && entry) area.scrollTop += entry.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom + 12
    },
    scrollToEnd() {
      const area = this.$refs.messages
      if (area) area.scrollTop = area.scrollHeight
    }
  }
}
</script>
