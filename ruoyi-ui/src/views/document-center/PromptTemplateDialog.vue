<template>
<el-dialog
  title="默认审核提示词模板"
  :visible="visible"
  width="680px"
  append-to-body
  :close-on-click-modal="!saving"
  :close-on-press-escape="!saving"
  :show-close="!saving"
  @update:visible="value => $emit('update:visible', value)"
>
  <p class="dc-template-hint">
    这是所有文档共用的默认模板。新上传的文档会自动带上它，审核工作台里点「填入默认模板」也会用这份内容。
    留空表示没有默认模板。
  </p>
  <el-input
    v-model="content"
    type="textarea"
    :rows="14"
    resize="vertical"
    maxlength="40000"
    :disabled="!loaded || saving"
    placeholder="写清楚审核规则，例如：是否包含时间窗口与责任人、是否包含回退方案、是否存在明文凭据……什么情况判不通过，什么情况需人工复核。"
  />
  <div slot="footer" class="dialog-footer">
    <span class="dc-template-count">{{ content.length }} / 40000</span>
    <el-button :disabled="saving" @click="$emit('update:visible', false)">取消</el-button>
    <el-button
      type="primary"
      :loading="saving"
      :disabled="!loaded"
      @click="save"
    >保存</el-button>
  </div>
</el-dialog>
</template>

<script>
import { errorMessage, getDefaultPrompt, saveDefaultPrompt } from '@/api/document-center'

export default {
  name: 'PromptTemplateDialog',
  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      content: '',
      loaded: false,
      saving: false
    }
  },
  created() {
    this.load()
  },
  methods: {
    async load() {
      try {
        const data = await getDefaultPrompt()
        this.content = data.content || ''
        this.loaded = true
      } catch (error) {
        this.$modal.msgError('读取默认模板失败：' + errorMessage(error))
      }
    },
    async save() {
      this.saving = true
      try {
        await saveDefaultPrompt(this.content)
        this.$modal.msgSuccess('默认模板已保存')
        this.$emit('update:visible', false)
      } catch (error) {
        this.$modal.msgError('保存默认模板失败：' + errorMessage(error))
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.dc-template-hint {
  margin: 0 0 12px;
  color: #8a94a6;
  font-size: 12px;
  line-height: 1.8;
}

.dc-template-count {
  float: left;
  color: #8a94a6;
  font-size: 12px;
  line-height: 32px;
}
</style>
