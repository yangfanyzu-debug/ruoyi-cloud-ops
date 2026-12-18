<template>
  <section class="model-settings" v-loading="loading">
    <div class="model-toolbar">
      <strong>模型连接配置</strong>
      <div>
        <el-button size="small" icon="el-icon-refresh" @click="load">刷新</el-button>
        <el-button size="small" type="primary" icon="el-icon-plus" @click="edit()">新增模型</el-button>
      </div>
    </div>
    <el-table :data="models" size="small">
      <el-table-column prop="name" label="配置名称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="modelName" label="模型" min-width="180" show-overflow-tooltip />
      <el-table-column label="能力" width="90">
        <template slot-scope="{ row }"><el-tag size="mini" :type="row.supportsVision ? 'success' : 'info'">{{ row.supportsVision ? '多模态' : '文字' }}</el-tag></template>
      </el-table-column>
      <el-table-column prop="priority" label="优先级" width="80" />
      <el-table-column label="状态" width="90">
        <template slot-scope="{ row }">{{ row.enabled ? '已启用' : '已停用' }}</template>
      </el-table-column>
      <el-table-column label="密钥" width="90">
        <template slot-scope="{ row }">{{ row.apiKeyConfigured ? '已配置' : '未配置' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="80" align="right">
        <template slot-scope="{ row }"><el-button type="text" icon="el-icon-edit" @click="edit(row)">编辑</el-button></template>
      </el-table-column>
    </el-table>
    <el-form inline size="small" class="bindings">
      <el-form-item v-for="purpose in purposes" :key="purpose.value" :label="purpose.label">
        <el-select v-model="bindings[purpose.value]" :placeholder="purpose.label" style="width:220px">
          <el-option v-for="model in availableModels" :key="model.id" :label="model.name + (model.supportsVision ? ' · 多模态' : ' · 文字')" :value="model.id" />
        </el-select>
      </el-form-item>
      <el-form-item><el-button type="primary" icon="el-icon-check" :loading="bindingSaving" @click="saveBindings">保存选择</el-button></el-form-item>
    </el-form>
    <el-dialog title="模型连接" :visible.sync="visible" width="min(600px, calc(100vw - 24px))" :close-on-click-modal="false" append-to-body>
      <el-form ref="form" :model="form" :rules="rules" label-width="100px" size="small">
        <el-form-item label="配置名称" prop="name"><el-input v-model="form.name" maxlength="128" /></el-form-item>
        <el-form-item label="模型 URL" prop="apiUrl"><el-input v-model="form.apiUrl" maxlength="2000" /></el-form-item>
        <el-form-item label="模型名称" prop="modelName"><el-input v-model="form.modelName" maxlength="128" /></el-form-item>
        <el-form-item label="API Key"><el-input v-model="form.apiKey" type="password" show-password autocomplete="new-password" :placeholder="form.apiKeyConfigured ? '留空保留当前密钥' : '请输入 API Key'" /></el-form-item>
        <el-form-item label="支持图片"><el-switch v-model="form.supportsVision" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
        <el-form-item label="优先级"><el-input-number v-model="form.priority" :min="0" :max="10000" /></el-form-item>
      </el-form>
      <span slot="footer"><el-button @click="visible = false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存</el-button></span>
    </el-dialog>
  </section>
</template>

<script>
import { listModelConfigs, saveModelConfig, saveModelBindings } from '@/api/report-management/auditPrompt'

const emptyModel = () => ({
  name: '', apiUrl: '', modelName: '', apiKey: '', supportsVision: false,
  enabled: true, priority: 100, apiKeyConfigured: false
})

export default {
  name: 'ReportModelSettings',
  data() {
    return {
      models: [], bindings: { initial: null, revision: null, agent: null },
      purposes: [{ value: 'initial', label: '初审模型' }, { value: 'revision', label: '修订审核模型' }, { value: 'agent', label: '对话模型' }],
      loading: false, saving: false, bindingSaving: false, visible: false, form: emptyModel(),
      rules: Object.fromEntries(['name', 'apiUrl', 'modelName'].map(field => [field, [{ required: true, whitespace: true, message: '请填写完整', trigger: 'blur' }]]))
    }
  },
  computed: {
    availableModels() { return this.models.filter(model => model.enabled && model.apiKeyConfigured) }
  },
  created() { this.load() },
  methods: {
    async load() {
      this.loading = true
      try {
        const response = await listModelConfigs()
        this.models = response.models
        this.bindings = { initial: null, revision: null, agent: null, ...response.bindings }
      } finally { this.loading = false }
    },
    edit(row) {
      this.form = row ? { ...row, apiKey: '' } : emptyModel()
      this.visible = true
      this.$nextTick(() => { if (this.$refs.form) this.$refs.form.clearValidate() })
    },
    save() {
      this.$refs.form.validate(async valid => {
        if (!valid) return
        this.saving = true
        try {
          await saveModelConfig(this.form.id, this.form)
          this.visible = false
          this.$modal.msgSuccess('模型已保存')
          await this.load()
        } finally { this.saving = false }
      })
    },
    async saveBindings() {
      if (this.purposes.some(purpose => !this.bindings[purpose.value])) {
        this.$modal.msgError('请选择初审、修订和对话模型')
        return
      }
      this.bindingSaving = true
      try {
        await saveModelBindings(this.bindings)
        this.$modal.msgSuccess('模型选择已保存')
      } finally { this.bindingSaving = false }
    }
  }
}
</script>

<style scoped>
.model-settings { background:#fff; padding:16px 20px; border-bottom:1px solid #dfe5ec; margin-bottom:12px; }
.model-toolbar { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
.bindings { display:flex; flex-wrap:wrap; gap:8px 16px; margin-top:18px; }
.bindings /deep/ .el-form-item { margin-right:0; }
@media (max-width:640px) { .model-settings { padding:12px; } }
</style>
