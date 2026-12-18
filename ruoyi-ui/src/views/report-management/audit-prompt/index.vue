<template>
  <div class="app-container audit-config-page">
    <model-settings />
    <section class="prompt-panel">
      <el-tabs v-model="activeTab">
        <el-tab-pane v-for="type in types" :key="type.value" :name="type.value" :label="type.label">
          <div class="prompt-heading">
            <strong>{{ type.label }}</strong>
            <el-tag v-if="prompts[type.value].version" size="mini">当前 v{{ prompts[type.value].version }}</el-tag>
          </div>
          <el-form :model="prompts[type.value]" label-width="92px" size="small">
            <el-form-item label="配置名称"><el-input v-model="prompts[type.value].name" maxlength="128" /></el-form-item>
            <el-form-item label="提示词内容"><el-input v-model="prompts[type.value].promptContent" type="textarea" :rows="18" resize="vertical" /></el-form-item>
            <el-form-item>
              <el-button type="primary" icon="el-icon-check" :loading="promptSaving === type.value" @click="savePrompt(type.value)">保存为新版本</el-button>
              <el-button icon="el-icon-refresh" :loading="loading" @click="loadAll">刷新提示词</el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </section>
  </div>
</template>

<script>
import { createPromptVersion, getActivePrompt } from '@/api/report-management/auditPrompt'
import ModelSettings from './ModelSettings.vue'

const emptyPrompt = type => ({
  auditType: type, name: type === 'initial' ? '初始审核提示词' : '修订审核提示词',
  promptContent: '', version: null, updateTime: ''
})

export default {
  name: 'ReportAuditPrompt',
  components: { ModelSettings },
  data() {
    return {
      loading: false, promptSaving: '', activeTab: 'initial',
      types: [{ value: 'initial', label: '初始审核提示词' }, { value: 'revision', label: '修订审核提示词' }],
      prompts: { initial: emptyPrompt('initial'), revision: emptyPrompt('revision') }
    }
  },
  created() { this.loadAll() },
  methods: {
    loadAll() {
      this.loading = true
      return Promise.all([this.loadPrompt('initial'), this.loadPrompt('revision')])
        .finally(() => { this.loading = false })
    },
    loadPrompt(type) {
      return getActivePrompt(type).then(response => {
        this.$set(this.prompts, type, { ...emptyPrompt(type), ...response })
      }).catch(error => { if (!(error && error.response && error.response.status === 404)) throw error })
    },
    savePrompt(type) {
      const form = this.prompts[type]
      if (!form.name.trim() || !form.promptContent.trim()) {
        this.$modal.msgError('配置名称和提示词内容不能为空')
        return
      }
      this.promptSaving = type
      createPromptVersion(type, { name: form.name.trim(), promptContent: form.promptContent.trim() })
        .then(response => {
          this.$set(this.prompts, type, { ...form, ...response })
          this.$modal.msgSuccess(`已保存为 v${response.version}`)
        }).finally(() => { this.promptSaving = '' })
    }
  }
}
</script>

<style scoped>
.audit-config-page { min-height:calc(100vh - 84px); background:#f5f7fa; color:#273746; }
.prompt-panel { padding:0 20px 20px; background:#fff; border:1px solid #dfe5ec; border-radius:6px; }
.prompt-heading { display:flex; align-items:center; gap:12px; padding:16px 0; }
</style>
