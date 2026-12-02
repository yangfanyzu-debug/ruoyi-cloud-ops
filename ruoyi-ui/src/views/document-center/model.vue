<template>
<div class="dc-workbench dc-models">
  <el-alert
    v-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="dc-error"
  />
  <section class="dc-panel">
    <div class="dc-panel-head">
      <h2>模型配置</h2>
      <el-button
        type="primary"
        size="small"
        icon="el-icon-plus"
        @click="openCreate"
      >新增模型</el-button>
    </div>
    <div class="dc-panel-body">
      <p class="dc-hint dc-intro">
        审核时按下面的顺序依次尝试。连接失败、超时、HTTP 5xx 或 429 会自动切到下一个；其余错误直接判定失败，不浪费额度。
        没有配置密钥的模型会被跳过。
      </p>

      <div
        v-if="enabledModels.length"
        class="dc-rail"
      >
        <div
          v-for="(item, index) in enabledModels"
          :key="item.id"
          class="dc-rail-step"
        >
          <span class="dc-rail-index">{{ index + 1 }}</span>
          <span class="dc-rail-body">
            <span class="dc-rail-name">{{ item.name }}</span>
            <span class="dc-rail-model dc-mono">{{ item.modelName }}</span>
          </span>
          <i
            v-if="index < enabledModels.length - 1"
            class="el-icon-right dc-rail-arrow"
          />
        </div>
      </div>
      <p
        v-else
        class="dc-hint"
      >没有启用用于正文审核的模型。请新增并启用一条配置。</p>

      <section class="dc-pdf-vision">
        <h3><label for="pdf-vision-model">PDF 图片识别</label></h3>
        <p class="dc-hint">仅将缺少可用文字的页面发送到所选内网模型。此处的选择独立于常规审核模型的启用状态。</p>
        <el-alert v-if="pdfVisionError" :title="pdfVisionError" type="error" :closable="false" />
        <div class="dc-pdf-vision-actions">
          <el-select
            id="pdf-vision-model"
            v-model="pdfVisionModelId"
            clearable
            filterable
            size="small"
            placeholder="未配置图片识别模型"
            :loading="loading || pdfVisionLoading"
            :disabled="!pdfVisionLoaded || pdfVisionSaving"
          >
            <el-option
              v-for="item in items"
              :key="item.id"
              :label="item.name + ' · ' + item.modelName"
              :value="item.id"
              :disabled="!item.apiKeyConfigured"
            />
          </el-select>
          <el-button
            type="primary"
            size="small"
            :loading="pdfVisionSaving"
            :disabled="!pdfVisionLoaded || (pdfVisionModelId || null) === savedPdfVisionModelId"
            @click="savePdfVision"
          >保存图片识别模型</el-button>
        </div>
      </section>

      <div
        v-loading="loading"
        class="dc-model-list"
      >
        <article
          v-for="item in items"
          :key="item.id"
          class="dc-model"
          :class="{ 'is-off': !item.enabled }"
        >
          <span class="dc-model-priority" :title="'优先级 ' + item.priority + '，数字越小越先尝试'">{{ item.priority }}</span>
          <div class="dc-model-main">
            <div class="dc-model-title">
              <strong>{{ item.name }}</strong>
              <span class="dc-mono dc-model-name">{{ item.modelName }}</span>
              <span
                class="dc-badge"
                :class="item.enabled ? 'is-completed' : 'is-uploaded'"
              >{{ item.enabled ? '已启用' : '已停用' }}</span>
              <span
                v-if="!item.apiKeyConfigured"
                class="dc-model-nokey"
              >未配置密钥，审核时会跳过</span>
            </div>
            <div class="dc-model-url dc-mono">{{ item.apiUrl }}</div>
            <div class="dc-model-meta">
              上下文 {{ item.contextBudget }} · 输出 {{ item.outputBudget }}
              <span v-if="item.remark"> · {{ item.remark }}</span>
            </div>
          </div>
          <div class="dc-model-actions">
            <el-switch
              :value="item.enabled"
              @change="toggle(item)"
            />
            <el-button
              size="mini"
              :loading="testingId === item.id"
              @click="test(item)"
            >测试</el-button>
            <el-button
              size="mini"
              @click="openEdit(item)"
            >编辑</el-button>
            <el-button
              size="mini"
              class="dc-danger"
              @click="remove(item)"
            >删除</el-button>
          </div>
        </article>
        <p
          v-if="!loading && !items.length"
          class="dc-hint dc-model-empty"
        >还没有配置任何模型。</p>
      </div>
    </div>
  </section>

  <el-dialog
    :title="form.id ? '编辑模型' : '新增模型'"
    :visible.sync="dialogVisible"
    width="620px"
    append-to-body
  >
    <el-form
      ref="form"
      :model="form"
      :rules="rules"
      label-width="104px"
      size="small"
    >
      <el-form-item label="名称" prop="name">
        <el-input
          v-model="form.name"
          placeholder="便于识别的名称，例如 主模型 / 备用模型"
        />
      </el-form-item>
      <el-form-item label="API 地址" prop="apiUrl">
        <el-input
          v-model="form.apiUrl"
          placeholder="https://example.com/v1"
        />
        <span class="dc-hint dc-form-hint">填到版本路径即可，例如 https://example.com/v1。不带 /chat/completions 时后端会自动补上。</span>
      </el-form-item>
      <el-form-item label="模型名称" prop="modelName">
        <el-input
          v-model="form.modelName"
          placeholder="服务提供的模型名称"
        />
      </el-form-item>
      <el-form-item label="API Key">
        <el-input
          v-model="form.apiKey"
          type="password"
          show-password
          autocomplete="new-password"
          :placeholder="form.apiKeyConfigured ? '密钥已配置，留空则保持不变' : '请输入密钥'"
        />
      </el-form-item>
      <el-form-item label="上下文预算" prop="contextBudget">
        <el-input-number
          v-model="form.contextBudget"
          :min="6000"
          :max="128000"
          :step="1000"
          controls-position="right"
        />
        <span class="dc-hint dc-form-hint">模型能一次吃下的最大 token 数</span>
      </el-form-item>
      <el-form-item label="输出预算" prop="outputBudget">
        <el-input-number
          v-model="form.outputBudget"
          :min="512"
          :max="form.contextBudget - 3000"
          :step="1000"
          controls-position="right"
        />
        <span class="dc-hint dc-form-hint">留给模型输出的 token 数</span>
      </el-form-item>
      <el-form-item label="优先级" prop="priority">
        <el-input-number
          v-model="form.priority"
          :min="1"
          :max="9999"
          controls-position="right"
        />
        <span class="dc-hint dc-form-hint">数字越小越先尝试</span>
      </el-form-item>
      <el-form-item label="启用">
        <el-switch v-model="form.enabled" />
        <span class="dc-hint dc-form-hint">停用后不参与审核</span>
      </el-form-item>
      <el-form-item label="备注">
        <el-input
          v-model="form.remark"
          maxlength="500"
          placeholder="可选，例如用途、限制说明"
        />
      </el-form-item>
    </el-form>
    <div slot="footer" class="dialog-footer">
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button
        type="primary"
        :loading="saving"
        @click="submit"
      >保存</el-button>
    </div>
  </el-dialog>
</div>
</template>

<script>
import {
  createModelConfig,
  deleteModelConfig,
  errorMessage,
  getPdfVisionModel,
  listModelConfigs,
  savePdfVisionModel,
  testModelConfig,
  updateModelConfig
} from '@/api/document-center'

const emptyForm = () => ({
  id: null,
  name: '',
  apiUrl: '',
  modelName: '',
  apiKey: '',
  apiKeyConfigured: false,
  contextBudget: 16000,
  outputBudget: 3000,
  priority: 100,
  enabled: true,
  remark: ''
})

export default {
  name: 'DocumentCenterModel',
  data() {
    return {
      loading: false,
      saving: false,
      testingId: null,
      error: '',
      pdfVisionError: '',
      pdfVisionLoaded: false,
      pdfVisionLoading: false,
      pdfVisionSaving: false,
      pdfVisionModelId: null,
      savedPdfVisionModelId: null,
      items: [],
      dialogVisible: false,
      form: emptyForm(),
      rules: {
        name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
        apiUrl: [{ required: true, message: '请填写 API 地址', trigger: 'blur' }],
        modelName: [{ required: true, message: '请填写模型名称', trigger: 'blur' }],
        contextBudget: [{ required: true, message: '请填写上下文预算', trigger: 'change' }],
        outputBudget: [{ required: true, message: '请填写输出预算', trigger: 'change' }]
      }
    }
  },
  computed: {
    enabledModels() {
      return this.items.filter(item => item.enabled)
    }
  },
  created() {
    this.load()
    this.loadPdfVision()
  },
  methods: {
    async load() {
      this.loading = true
      this.error = ''
      try {
        this.items = await listModelConfigs()
      } catch (error) {
        this.error = errorMessage(error)
      } finally {
        this.loading = false
      }
    },
    async loadPdfVision() {
      this.pdfVisionLoading = true
      this.pdfVisionError = ''
      try {
        const data = await getPdfVisionModel()
        this.savedPdfVisionModelId = data.modelConfigId
        this.pdfVisionModelId = data.modelConfigId
        this.pdfVisionLoaded = true
      } catch (error) {
        this.pdfVisionLoaded = false
        this.pdfVisionError = errorMessage(error)
      } finally {
        this.pdfVisionLoading = false
      }
    },
    async savePdfVision() {
      this.pdfVisionSaving = true
      this.pdfVisionError = ''
      try {
        const data = await savePdfVisionModel(this.pdfVisionModelId || null)
        this.savedPdfVisionModelId = data.modelConfigId
        this.pdfVisionModelId = data.modelConfigId
        this.$modal.msgSuccess('PDF 图片识别模型已保存')
      } catch (error) {
        this.pdfVisionError = errorMessage(error)
      } finally {
        this.pdfVisionSaving = false
      }
    },
    openCreate() {
      this.form = emptyForm()
      this.dialogVisible = true
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate())
    },
    openEdit(row) {
      this.form = { ...emptyForm(), ...row, apiKey: '' }
      this.dialogVisible = true
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate())
    },
    submit() {
      this.$refs.form.validate(async valid => {
        if (!valid) {
          return
        }
        this.saving = true
        try {
          const payload = { ...this.form }
          delete payload.id
          delete payload.apiKeyConfigured
          if (this.form.id) {
            await updateModelConfig(this.form.id, payload)
          } else {
            await createModelConfig(payload)
          }
          this.$modal.msgSuccess('保存成功')
          this.dialogVisible = false
          this.load()
        } catch (error) {
          this.$modal.msgError(errorMessage(error))
        } finally {
          this.saving = false
        }
      })
    },
    async toggle(row) {
      try {
        await updateModelConfig(row.id, {
          ...row,
          apiKey: ''
        })
        this.load()
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      }
    },
    async test(row) {
      this.testingId = row.id
      try {
        const result = await testModelConfig(row.id)
        if (result.ok) {
          this.$modal.msgSuccess('连接正常，耗时 ' + result.durationMs + ' 毫秒')
        } else {
          this.$modal.msgError(result.message || '连接失败')
        }
      } catch (error) {
        this.$modal.msgError(errorMessage(error))
      } finally {
        this.testingId = null
      }
    },
    remove(row) {
      this.$modal.confirm('确认删除模型「' + row.name + '」？删除后审核将不再使用该模型。')
        .then(async () => {
          try {
            await deleteModelConfig(row.id)
            this.$modal.msgSuccess('删除成功')
            if (row.id === this.savedPdfVisionModelId || row.id === this.pdfVisionModelId) {
              this.loadPdfVision()
            }
            this.load()
          } catch (error) {
            this.$modal.msgError(errorMessage(error))
          }
        })
        .catch(() => {})
    }
  }
}
</script>

<style lang="scss" src="./dc.scss" />
<style lang="scss" scoped>
.dc-error {
  margin-bottom: 12px;
}

.dc-models > .dc-panel {
  width: 100%;
  max-width: 1200px;
  // 与文档审核页一致：固定宽度居中，不在右侧留空白。
  margin: 0 auto;
}

.dc-intro {
  margin: 0 0 16px;
}

.dc-pdf-vision {
  padding: 14px 16px;
  margin-bottom: 18px;
  border: 1px solid var(--dc-line-soft);
  border-radius: 6px;

  h3 {
    margin: 0;
    font-size: 14px;
  }
}

.dc-pdf-vision-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 10px;

  .el-select {
    width: 320px;
    max-width: 100%;
  }
}

.dc-rail {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 0;
  padding: 12px 16px;
  margin-bottom: 18px;
  background: #f6f8fb;
  border: 1px solid var(--dc-line-soft);
  border-radius: 6px;
  max-width: 100%;
}

.dc-rail-step {
  display: flex;
  align-items: center;
  gap: 9px;
}

.dc-rail-index {
  width: 21px;
  height: 21px;
  line-height: 21px;
  text-align: center;
  border-radius: 50%;
  background: var(--dc-accent);
  color: #fff;
  font-size: 11px;
  flex-shrink: 0;
}

.dc-rail-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.dc-rail-name {
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
}

.dc-rail-model {
  color: var(--dc-muted);
  font-size: 11px;
}

.dc-rail-arrow {
  margin: 0 16px;
  color: #b6c0cd;
}

.dc-model-list {
  border-top: 1px solid var(--dc-line-soft);
}

.dc-model {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 2px;
  border-bottom: 1px solid var(--dc-line-soft);

  &.is-off {
    .dc-model-main {
      opacity: 0.55;
    }
  }
}

.dc-model-priority {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  line-height: 28px;
  text-align: center;
  border-radius: 5px;
  background: #f1f4f8;
  color: var(--dc-muted);
  font-size: 12px;
}

.dc-model-main {
  flex: 1;
  min-width: 0;
}

.dc-model-title {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;

  strong {
    font-size: 13px;
    font-weight: 600;
  }
}

.dc-model-name {
  color: var(--dc-ink-soft);
}

.dc-model-nokey {
  font-size: 11px;
  color: var(--dc-review);
}

.dc-model-url {
  color: var(--dc-muted);
  margin-top: 4px;
  word-break: break-all;
}

.dc-model-meta {
  color: var(--dc-muted);
  font-size: 11px;
  margin-top: 4px;
}

.dc-model-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.dc-danger {
  color: var(--dc-fail);
}

.dc-form-hint {
  margin-left: 10px;
}

.dc-model-empty {
  padding: 28px 0;
  text-align: center;
}

@media(max-width:900px) {
  .dc-model {
    flex-wrap: wrap;
  }

  .dc-model-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
