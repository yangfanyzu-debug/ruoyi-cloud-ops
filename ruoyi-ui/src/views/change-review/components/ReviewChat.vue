<template>
<div class="cr-chat">
  <div ref="messages" class="cr-messages">
    <p class="cr-chat-context">基于 v{{ versionNo }} · 审核 #{{ auditId }}，可追问依据、修改建议或历史差异。</p>
    <div v-if="!messages.length" class="cr-empty">发送问题，继续核对变更方案。</div>
    <article v-for="message in messages" :key="message.id" class="cr-message"
      :class="'cr-message--' + message.role">
      <div class="cr-message-meta">
        <strong>{{ message.role === 'assistant' ? '审核 Agent' : message.author }}</strong><time>{{ displayTime(message.createdAt) }}</time>
      </div>
      <audit-markdown v-if="message.content" :content="message.content" />
      <p v-if="message.status === 'pending' || message.status === 'running'" class="cr-responding"><i
          class="el-icon-loading" /> 正在生成回复</p>
      <el-alert v-if="message.errorMessage" :title="message.errorMessage" type="error" :closable="false" />
    </article>
  </div>
  <div v-hasPermi="['change:review:chat']" class="cr-composer">
    <el-input :value="question" @input="$emit('update:question', $event)" type="textarea" :rows="3"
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
import {
  displayTime
} from '../presentation'
export default {
  name: 'ReviewChat',
  components: {
    AuditMarkdown
  },
  props: {
    versionNo: Number,
    auditId: Number,
    audit: {
      type: Object,
      default: null
    },
    messages: {
      type: Array,
      default: () => []
    },
    question: {
      type: String,
      default: ''
    },
    sending: Boolean,
    chatBusy: Boolean
  },
  methods: {
    displayTime,
    scrollToEnd() {
      const area = this.$refs.messages;
      if (area) area.scrollTop = area.scrollHeight
    }
  }
}
</script>
