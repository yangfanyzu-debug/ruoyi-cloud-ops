<template>
<div v-if="audit" class="cr-findings">
  <div v-if="!audit.isFinished" class="cr-progress"><i
      class="el-icon-loading" /><strong>{{ audit.executionStatus === 'pending' ? '等待后台审核' : '正在核对文档与合规规则' }}</strong>
    <p>审核完成后将在这里展示逐项结论。</p>
  </div>
  <el-alert v-if="audit.error" :title="audit.error.message" type="error" :closable="false" show-icon><template
      slot="default">
      <div class="cr-diagnostics">阶段 {{ audit.error.stage }} · {{ audit.error.code }}<br>关联标识
        {{ audit.requestId }}<br>{{ displayTime(audit.finishedAt) }}
      </div>
    </template></el-alert>
  <div v-if="audit.confirmation" class="cr-confirmation"><strong>人工确认合规通过</strong>
    <p>{{ audit.confirmation.reason }}</p><small>{{ audit.confirmation.author }} ·
      {{ displayTime(audit.confirmation.createdAt) }}</small>
  </div>
  <div v-if="audit.summary" class="cr-summary"><span>AI 原始结论</span>
    <review-status :status="audit.aiConclusion" />
    <p>{{ audit.summary }}</p>
  </div>
  <article v-for="item in resultItems" :key="item.ruleId" class="cr-finding"
    :class="'cr-finding--' + item.status">
    <div class="cr-finding-title"><span class="cr-mono">{{ item.ruleId }}</span>
      <review-status :status="item.status" />
    </div>
    <p>{{ item.reason }}</p>
    <div v-for="(evidence, i) in item.evidence" :key="i" class="cr-evidence"><button
        @click="$emit('locate', evidence.blockId)">{{ evidence.blockId }} <i
          class="el-icon-top-right" /></button>
      <blockquote>{{ evidence.quote || evidence.description }}</blockquote>
    </div>
    <p v-if="item.suggestion" class="cr-suggestion">{{ item.suggestion }}</p>
  </article>
  <div v-if="audit.result && audit.result.coverage" class="cr-coverage">
    <template v-if="audit.result.partial">已保存 {{ audit.result.coverage.completedCalls }} 次核对进度，自动重试或任务恢复时可复用。</template>
    <template v-else>已处理 {{ audit.result.coverage.blocks }} 个内容块 ·
      {{ audit.result.coverage.completedChunks }}/{{ audit.result.coverage.chunks }} 个分段</template>
  </div>
  <div v-if="showActions" class="cr-audit-actions">
    <el-button v-hasPermi="['change:review:retry']" size="small" :disabled="!audit.isFinished"
      :loading="acting" @click="$emit('retry')">重新审核</el-button>
    <el-button v-hasPermi="['change:review:confirm']" type="primary" size="small" :disabled="!canConfirm"
      @click="$emit('confirm')">人工确认通过</el-button>
  </div>
</div>
</template>

<script>
import ReviewStatus from './ReviewStatus'
import {
  displayTime
} from '../presentation'
export default {
  name: 'ReviewFindings',
  components: {
    ReviewStatus
  },
  props: {
    audit: {
      type: Object,
      default: null
    },
    showActions: { type: Boolean, default: true },
    canConfirm: Boolean,
    acting: Boolean
  },
  computed: {
    resultItems() {
      return (this.audit && this.audit.result && this.audit.result.items) || []
    }
  },
  methods: {
    displayTime
  }
}
</script>
