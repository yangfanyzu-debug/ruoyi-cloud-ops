<template>
  <form class="support-form" @submit.prevent="apply">
    <div class="support-head">
      <div>
        <h2>运维支持工单</h2>
        <p>填写后生成对话草稿，发送前可以修改。</p>
      </div>
      <button type="button" class="support-close" aria-label="关闭运维支持模板" @click="$emit('close')">
        <i class="el-icon-close" aria-hidden="true" />
      </button>
    </div>
    <div class="support-fields">
      <label class="support-wide">项目 <span>*</span><input ref="project" v-model.trim="project" placeholder="例如 DSI" required></label>
      <label>优先级<input v-model.trim="priority" placeholder="例如 Low"></label>
      <label>经办人<input v-model.trim="assignee" placeholder="姓名或账号"></label>
      <label class="support-wide">概要 <span>*</span><input v-model.trim="summary" required></label>
      <label class="support-wide">
        运维支持分类 <span>*</span>
        <select v-model="category" required>
          <option disabled value="">选择分类</option>
          <option v-for="option in categories" :key="option">{{ option }}</option>
        </select>
      </label>
      <label v-if="category === authorizationCategory" class="support-full">
        特殊技术用户授权操作原因
        <input v-model.trim="reason">
      </label>
      <label>初始预估 <span>*</span><input v-model.trim="estimate" placeholder="例如 2h" required></label>
      <label>剩余的估算 <span>*</span><input v-model.trim="remaining" placeholder="例如 1h" required></label>
      <label>开始日期 <span>*</span><input v-model="startDate" type="date" required></label>
      <label>结束日期 <span>*</span><input v-model="endDate" type="date" :min="startDate || null" required></label>
    </div>
    <div class="support-actions">
      <button type="submit" :disabled="!project || !summary || !category || !estimate || !remaining || !startDate || !endDate">填入对话</button>
    </div>
  </form>
</template>

<script>
const authorizationCategory = '特殊技术用户授权操作'
const categories = [
  '应急支持',
  '批次支持及处置',
  '脚本开发',
  '监控&配置优化',
  '监控告警分析',
  authorizationCategory
]

export default {
  name: 'SupportRequestForm',
  data() {
    return {
      authorizationCategory,
      categories,
      project: '',
      priority: '',
      summary: '',
      category: '',
      reason: '',
      assignee: '',
      estimate: '',
      remaining: '',
      startDate: '',
      endDate: ''
    }
  },
  methods: {
    focusProject() {
      this.$refs.project.focus()
    },
    apply() {
      const fields = [
        ['项目', this.project],
        ['问题类型', '运维支持'],
        ['概要', this.summary],
        ['运维支持分类', this.category],
        ['优先级', this.priority],
        ['经办人', this.assignee],
        ['特殊技术用户授权操作原因', this.category === authorizationCategory ? this.reason : ''],
        ['初始预估', this.estimate],
        ['剩余的估算', this.remaining],
        ['StartDate', this.startDate],
        ['EndDate', this.endDate]
      ]
      const details = fields.filter(([, value]) => value).map(([label, value]) => `${label}：${value}`)
      this.$emit('apply', ['请在 Jira 中创建一张运维支持工单。', ...details].join('\n'))
    }
  }
}
</script>

<style lang="scss" scoped>
.support-form {
  border-top: 1px solid var(--ja-line);
  padding: 16px 18px;
  background: #fbfdfc;
  border-radius: 0 0 19px 19px;
}

.support-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;

  h2 { font-size: 15px; margin: 0; }
  p { font-size: 12px; color: var(--ja-muted); margin: 5px 0 12px; }
}

.support-close {
  border: 0;
  padding: 4px;
  background: transparent;
  color: var(--ja-muted);
  cursor: pointer;
}

.support-fields {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 13px;

  label { min-width: 0; font-size: 12px; font-weight: 600; }
  label span { color: #a54330; }
  .support-wide { grid-column: span 2; }
  .support-full { grid-column: 1 / -1; }

  input, select {
    display: block;
    width: 100%;
    min-width: 0;
    height: 34px;
    margin-top: 4px;
    padding: 0 8px;
    border: 1px solid var(--ja-line);
    border-radius: 7px;
    background: #fff;
    color: var(--ja-ink);
    font: inherit;
    font-weight: 400;
  }
}

.support-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;

  button {
    background: var(--ja-accent);
    color: #fff;
    border: 0;
    border-radius: 8px;
    padding: 7px 13px;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  button:hover:not(:disabled) { background: #104f44; }
  button:disabled { opacity: .5; cursor: not-allowed; }
}

@media (max-width: 700px) {
  .support-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 350px) {
  .support-fields {
    grid-template-columns: 1fr;
    .support-wide { grid-column: auto; }
  }
}
</style>
