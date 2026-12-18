<template>
<div class="app-container cr-page cr-config">
  <el-alert
    v-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="cr-error"
  />
  <div
    v-loading="loading"
    class="cr-config-grid"
  >
    <aside class="cr-surface cr-model">
      <div class="cr-config-heading">
        <h2>模型连接配置</h2>
        <el-button size="mini" icon="el-icon-refresh" :loading="loading" @click="reload">刷新</el-button>
      </div>
      <el-form
        ref="modelForm"
        :model="model"
        :rules="modelRules"
        :inline="true"
        size="small"
      >
        <el-form-item
          label="API 地址"
          prop="apiUrl"
        >
          <el-input
            v-model="model.apiUrl"
            placeholder="https://example.com/v1"
          />
        </el-form-item>
        <el-form-item
          label="模型名称"
          prop="modelName"
        >
          <el-input
            v-model="model.modelName"
            placeholder="填写服务提供的模型名称"
          />
        </el-form-item>
        <el-form-item label="API Key">
          <el-input
            v-model="model.apiKey"
            type="password"
            show-password
            autocomplete="new-password"
            :placeholder="model.apiKeyConfigured ? '密钥已配置，留空沿用' : '请输入密钥'"
          />
        </el-form-item>
        <el-form-item
          label="上下文预算（tokens）"
          prop="contextBudget"
        >
          <el-input-number
            v-model="model.contextBudget"
            :min="6000"
            :max="128000"
            :step="1000"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item label="输出预算（tokens）">
          <el-input-number v-model="model.outputBudget" :min="512" :max="model.contextBudget - 3000"
            :step="1000" controls-position="right" />
        </el-form-item>
        <p class="cr-config-note">上下文预算应小于等于模型实际容量，输出预算须同时覆盖推理过程与正式回复。</p>
        <el-form-item>
          <el-button
            v-hasPermi="['change:config:write']"
            type="primary"
            :loading="savingModel"
            @click="saveConnection"
          >保存连接</el-button>
        </el-form-item>
      </el-form>
      <div class="cr-key-state"><i
          :class="model.apiKeyConfigured ? 'el-icon-circle-check' : 'el-icon-warning-outline'"
        />{{ model.apiKeyConfigured ? '密钥已保存在服务端' : '尚未配置密钥' }}</div>
    </aside>
    <main class="cr-surface cr-prompt">
      <el-tabs v-model="ruleTab" class="cr-config-tabs">
        <el-tab-pane name="compliance">
          <span slot="label"><i class="el-icon-document-checked" /> 合规审核规则</span>
      <div class="cr-prompt-heading">
        <div>
          <h2>全局合规规则</h2>
          <p class="cr-config-note">按 R001、R002 等编号维护检查项，ITSM 与 CICD 的适用条件写入规则。</p>
        </div><span class="cr-current-version">当前 v{{ prompt.id }}</span>
      </div>
      <el-form
        label-position="top"
        size="small"
      >
        <el-form-item label="配置名称">
          <el-input
            v-model="prompt.name"
            maxlength="128"
          />
        </el-form-item>
        <el-form-item label="提示词">
          <el-input
            v-model="prompt.content"
            type="textarea"
            :rows="20"
            resize="vertical"
            maxlength="40000"
            class="cr-prompt-input"
          />
        </el-form-item>
      </el-form>
      <div class="cr-publish-bar"><span>{{ rules.length }} 个编号检查项 <em v-if="dirty">· 有未发布修改</em></span>
        <el-button
          v-hasPermi="['change:config:write']"
          type="primary"
          :loading="publishing"
          :disabled="!dirty || !validRules"
          @click="publish"
        >发布为新版本</el-button>
      </div>
      <el-alert
        v-if="!validRules"
        title="需包含唯一编号的 R001 至 R008，可追加其他编号。"
        type="warning"
        :closable="false"
      />
      <el-collapse class="cr-rule-preview">
        <el-collapse-item
          title="检查项预览"
          name="rules"
        >
          <p
            v-for="(rule, i) in rules"
            :key="i"
          >{{ rule }}</p>
        </el-collapse-item>
        <el-collapse-item
          :title="`发布记录（${versions.length}）`"
          name="versions"
        >
          <div
            v-for="item in versions"
            :key="item.id"
            class="cr-prompt-history"
          ><strong>v{{ item.id }} · {{ item.name }}</strong><span>{{ item.author }} ·
              {{ displayTime(item.createdAt) }}</span></div>
          <p v-if="!versions.length">当前使用内置默认规则，尚无自定义发布。</p>
        </el-collapse-item>
      </el-collapse>
        </el-tab-pane>
        <el-tab-pane name="business">
          <span slot="label">业务审核规则 <el-tag size="mini" type="info" effect="plain">暂未启用</el-tag></span>
          <div class="cr-business-placeholder">
            <span class="cr-placeholder-icon"><i class="el-icon-connection" /></span>
            <h2>业务审核规则暂未启用</h2>
            <p>二期将按系统维护业务审核提示词，结合变更文档与业务 JSON 数据进行审核。</p>
            <p>当前仅执行全局合规审核。</p>
            <el-button size="small" disabled>业务规则配置暂未开放</el-button>
          </div>
        </el-tab-pane>
      </el-tabs>
    </main>
  </div>
</div>
</template>

<script>
import {
  getModel,
  saveModel,
  getPrompt,
  getPromptVersions,
  publishPrompt,
  errorMessage
} from '@/api/change-review'
import {
  displayTime,
  promptRules
} from './presentation'

export default {
  name: 'ChangeReviewConfig',
  data() {
    return {
      ruleTab: 'compliance',
      model: {
        apiUrl: '',
        modelName: '',
        apiKey: '',
        contextBudget: 16000,
          outputBudget: 3000,
        apiKeyConfigured: false
      },
      prompt: {
        id: 0,
        name: '',
        content: ''
      },
      versions: [],
      savedPrompt: '',
      savedModel: '',
      loading: false,
      savingModel: false,
      publishing: false,
      error: '',
      modelRules: {
        apiUrl: [{
          required: true,
          message: '请填写 API 地址',
          trigger: 'blur'
        }, {
          type: 'url',
          message: '请填写有效 URL',
          trigger: 'blur'
        }],
        modelName: [{
          required: true,
          message: '请填写模型名称',
          trigger: 'blur'
        }],
        contextBudget: [{
          required: true,
          type: 'number',
          message: '请填写预算',
          trigger: 'change'
        }]
      }
    }
  },
  computed: {
    rules() {
      return promptRules(this.prompt.content)
    },
    validRules() {
      const ids = this.rules.map(rule => rule.match(/^R\d{3}/)[0]);
      return ids.length === new Set(ids).size && Array.from({
        length: 8
      }, (_, i) => `R00${i + 1}`).every(id => ids.includes(id))
    },
    dirty() {
      return !!this.savedPrompt && JSON.stringify({
        name: this.prompt.name,
        content: this.prompt.content
      }) !== this.savedPrompt
    },
    modelDirty() {
      return !!this.savedModel && JSON.stringify(this.model) !== this.savedModel
    }
  },
  created() {
    this.load()
  },
  mounted() {
    window.addEventListener('beforeunload', this.beforeUnload)
  },
  beforeDestroy() {
    window.removeEventListener('beforeunload', this.beforeUnload)
  },
  beforeRouteLeave(to, from, next) {
    if (!this.dirty && !this.modelDirty) return next()
    this.$confirm('配置有未保存修改，确定离开？', '未保存修改', {
      type: 'warning'
    }).then(() => next()).catch(() => next(false))
  },
  methods: {
    displayTime,
    beforeUnload(event) {
      if (this.dirty || this.modelDirty) {
        event.preventDefault();
        event.returnValue = ''
      }
    },
    async reload() {
      if (this.dirty || this.modelDirty) {
        try {
          await this.$confirm('刷新会丢弃未保存修改，是否继续？', '刷新配置')
        } catch (_) {
          return
        }
      }
      this.load()
    },
    async load() {
      this.loading = true
      try {
        const [model, prompt, versions] = await Promise.all([getModel(), getPrompt(), getPromptVersions()])
        this.model = {
          apiUrl: '',
          modelName: '',
          contextBudget: 16000,
          outputBudget: 3000,
          ...model,
          apiKey: ''
        }
        this.prompt = prompt;
        this.versions = versions
        this.savedPrompt = JSON.stringify({
          name: prompt.name,
          content: prompt.content
        });
        this.savedModel = JSON.stringify(this.model);
        this.error = ''
      } catch (error) {
        this.error = errorMessage(error)
      } finally {
        this.loading = false
      }
    },
    saveConnection() {
      this.$refs.modelForm.validate(async valid => {
        if (!valid) return
        this.savingModel = true
        try {
          const model = await saveModel(this.model);
          this.model = {
            ...model,
            apiKey: ''
          };
          this.savedModel = JSON.stringify(this.model);
          this.$message.success('模型连接已保存')
        } catch (error) {
          this.$message.error(errorMessage(error))
        } finally {
          this.savingModel = false
        }
      })
    },
    async publish() {
      if (!this.validRules || !this.prompt.name.trim()) {
        this.$message.warning('请填写名称和完整编号规则');
        return
      }
      try {
        await this.$confirm(`将发布 ${this.rules.length} 个检查项，新审核使用新版本，历史审核保留原规则。`, '发布合规规则', {
          confirmButtonText: '确认发布',
          type: 'warning'
        })
      } catch (_) {
        return
      }
      this.publishing = true
      try {
        this.prompt = await publishPrompt({
          name: this.prompt.name.trim(),
          content: this.prompt.content.trim()
        });
        this.savedPrompt = JSON.stringify({
          name: this.prompt.name,
          content: this.prompt.content
        });
        this.versions = await getPromptVersions();
        this.$message.success(`已发布 v${this.prompt.id}`)
      } catch (error) {
        this.$message.error(errorMessage(error))
      } finally {
        this.publishing = false
      }
    }
  }
}
</script>
<style lang="scss" src="./config.scss" />
